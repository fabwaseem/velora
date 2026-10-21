"use client";

import { useEffect, useState } from "react";
import { Building2, CheckCircle2, CreditCard, ExternalLink, HandCoins, XCircle } from "lucide-react";
import { toast } from "sonner";
import type { OrderDto } from "@repo/contracts";

import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  ConfirmDialog,
  Panel,
  PanelHeader,
  StatusBadge,
} from "@/components/admin/bits";
import { adminApi, formatCents } from "@/lib/services/admin";

const METHOD_META = {
  card: { label: "Card", Icon: CreditCard },
  bank: { label: "Direct Bank Deposit", Icon: Building2 },
  cod: { label: "Cash on Delivery", Icon: HandCoins },
} as const;

export function PaymentPanel({
  order,
  onChanged,
}: {
  order: OrderDto;
  onChanged: () => void;
}) {
  const [approveOpen, setApproveOpen] = useState(false);
  const [rejectOpen, setRejectOpen] = useState(false);
  const [rejectNote, setRejectNote] = useState("");
  const [busy, setBusy] = useState(false);

  const method = (order.paymentMethod ?? "card") as keyof typeof METHOD_META;
  const meta = METHOD_META[method] ?? METHOD_META.card;
  const summary = order.paymentSummary;
  const paymentStatus = summary?.status ?? order.paymentStatus ?? "PENDING";
  const awaitingReview = method === "bank" && paymentStatus === "AWAITING_VERIFICATION";

  // When payment settings require a proof, approval stays locked until the
  // customer uploads one (the API enforces this too — the UI mirrors it so
  // the action never looks available when it would be rejected).
  const [requireProof, setRequireProof] = useState(false);
  useEffect(() => {
    if (!awaitingReview) return;
    let cancelled = false;
    adminApi
      .settings()
      .then((s) => {
        if (!cancelled) setRequireProof(s.payments.bank.requireProof);
      })
      .catch(() => {
        /* leave unlocked in the UI; the API remains the enforcer */
      });
    return () => {
      cancelled = true;
    };
  }, [awaitingReview]);
  const proofBlocked = awaitingReview && requireProof && !summary?.proofUploaded;

  async function approve() {
    setBusy(true);
    try {
      await adminApi.approvePayment(order.orderNumber);
      toast.success("Payment approved — order marked as paid.");
      onChanged();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Approval failed.");
    } finally {
      setBusy(false);
    }
  }

  async function reject() {
    if (!rejectNote.trim()) {
      toast.error("Add a note — the customer will see why it was rejected.");
      return;
    }
    setBusy(true);
    try {
      await adminApi.rejectPayment(order.orderNumber, rejectNote.trim());
      toast.success("Payment rejected — the customer can upload a new proof.");
      setRejectOpen(false);
      setRejectNote("");
      onChanged();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Rejection failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Panel>
      <PanelHeader
        title="Payment"
        sub={meta.label}
        action={<meta.Icon className="h-5 w-5 text-zinc-400" />}
      />
      <div className="grid gap-3 px-5 py-4 text-sm">
        <div className="flex items-center justify-between">
          <span className="text-zinc-500">Status</span>
          <StatusBadge status={paymentStatus} />
        </div>

        {method === "cod" ? (
          <>
            <div className="flex items-center justify-between">
              <span className="text-zinc-500">COD fee</span>
              <span className="font-medium">
                {formatCents(order.codFeeCents ?? 0)}
              </span>
            </div>
            <p className="rounded-lg bg-zinc-50 px-3 py-2 text-[13px] text-zinc-600 dark:bg-zinc-900 dark:text-zinc-400">
              {paymentStatus === "SUCCEEDED"
                ? "Cash was collected on delivery."
                : "Collect the order total in cash when the order is delivered. The payment settles automatically at delivery."}
            </p>
          </>
        ) : null}

        {method === "bank" ? (
          <>
            {summary?.reference ? (
              <div className="flex items-center justify-between">
                <span className="text-zinc-500">Customer reference</span>
                <span className="font-mono text-[13px]">{summary.reference}</span>
              </div>
            ) : null}
            <div className="flex items-center justify-between">
              <span className="text-zinc-500">Payment proof</span>
              {summary?.proofUploaded ? (
                <a
                  href={adminApi.paymentProofUrl(order.orderNumber)}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 font-medium text-zinc-900 underline-offset-2 hover:underline dark:text-white"
                >
                  View proof <ExternalLink className="h-3.5 w-3.5" />
                </a>
              ) : (
                <span className="text-zinc-400">Not uploaded yet</span>
              )}
            </div>
            {summary?.reviewNote ? (
              <p className="rounded-lg bg-amber-50 px-3 py-2 text-[13px] text-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
                Review note: {summary.reviewNote}
              </p>
            ) : null}
            {paymentStatus === "REJECTED" ? (
              <p className="text-[13px] text-zinc-500">
                This proof was rejected. The order stays unpaid — the customer
                can upload a corrected proof from their account page.
              </p>
            ) : null}
            {awaitingReview ? (
              <div className="grid gap-2 pt-1">
                <div className="flex gap-2">
                  <Button
                    className="h-9 flex-1 rounded-lg bg-emerald-700 text-white hover:bg-emerald-800"
                    disabled={busy || proofBlocked}
                    onClick={() => setApproveOpen(true)}
                  >
                    <CheckCircle2 className="mr-1.5 h-4 w-4" /> Approve payment
                  </Button>
                  <Button
                    variant="outline"
                    className="h-9 flex-1 rounded-lg text-red-600"
                    disabled={busy}
                    onClick={() => setRejectOpen(true)}
                  >
                    <XCircle className="mr-1.5 h-4 w-4" /> Reject
                  </Button>
                </div>
                {proofBlocked ? (
                  <p className="text-[13px] text-zinc-500">
                    Approval is locked until the customer uploads a payment
                    proof — proof upload is required in payment settings.
                  </p>
                ) : null}
              </div>
            ) : null}
          </>
        ) : null}

        {method === "card" ? (
          <p className="text-[13px] text-zinc-500">
            Paid through the card provider
            {summary?.provider ? ` (${summary.provider})` : ""}. Refunds are
            managed below in the order actions.
          </p>
        ) : null}
      </div>

      <ConfirmDialog
        open={approveOpen}
        onOpenChange={setApproveOpen}
        title="Approve this bank payment?"
        description={`This marks order ${order.orderNumber} as PAID and releases it for fulfilment. Only approve after you have seen the transfer in the bank account.`}
        confirmLabel="Approve & mark paid"
        onConfirm={async () => {
          await approve();
          setApproveOpen(false);
        }}
      />

      <Dialog open={rejectOpen} onOpenChange={setRejectOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Reject payment proof</DialogTitle>
          </DialogHeader>
          <div className="grid gap-3 py-2">
            <p className="text-sm text-zinc-500">
              The customer keeps their order and can upload a corrected proof.
              Your note is shown to them and emailed.
            </p>
            <Textarea
              rows={3}
              value={rejectNote}
              onChange={(e) => setRejectNote(e.target.value)}
              placeholder="e.g. The receipt shows a different amount than the order total."
              className="rounded-lg"
            />
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              className="rounded-lg"
              onClick={() => setRejectOpen(false)}
            >
              Cancel
            </Button>
            <Button
              className="rounded-lg bg-red-600 text-white hover:bg-red-700"
              disabled={busy}
              onClick={() => void reject()}
            >
              Reject payment
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Panel>
  );
}
