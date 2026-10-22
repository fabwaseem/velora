"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  Building2,
  CheckCircle2,
  Clock3,
  HandCoins,
  Loader2,
  UploadCloud,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import type { OrderDto } from "@repo/contracts";

import { Button } from "@/components/ui/button";
import { CopyValueButton } from "./CopyValueButton";
import { API_URL, apiFetch, apiMode } from "@/lib/services/api-client";
import { formatPrice } from "@/lib/format";
import type { PaymentMethodOption } from "@/lib/services/storefront";

/**
 * Post-checkout payment panel for bank-transfer and COD orders: shows the
 * transfer instructions / COD note, the live verification status, and the
 * payment-proof upload. Renders nothing for card orders. Data comes from
 * the customer's own order (owner-scoped API), so it is safe to mount on
 * both the confirmation and account order pages.
 */
export function PaymentInfoPanel({ orderNumber }: { orderNumber: string }) {
  const [order, setOrder] = useState<OrderDto | null>(null);
  const [bank, setBank] = useState<PaymentMethodOption["bank"] | null>(null);
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    if (!apiMode) return;
    // The order itself is the source of truth — the panel (and especially
    // the proof upload) must render even if the payment-methods lookup
    // fails or bank transfers were disabled after the order was placed.
    try {
      const dto = await apiFetch<OrderDto>(
        `/orders/${encodeURIComponent(orderNumber)}`,
      );
      setOrder(dto);
    } catch {
      return; /* panel is supplementary — the order page itself still works */
    }
    try {
      const methods = await apiFetch<{ methods: PaymentMethodOption[] }>(
        "/checkout/payment-methods",
      );
      setBank(methods.methods.find((m) => m.kind === "bank")?.bank ?? null);
    } catch {
      /* bank detail rows are an enhancement, not a requirement */
    }
  }, [orderNumber]);

  useEffect(() => {
    void load();
  }, [load]);

  if (!order || !order.paymentMethod || order.paymentMethod === "card") {
    return null;
  }

  const summary = order.paymentSummary;
  const status = summary?.status ?? order.paymentStatus ?? "PENDING";
  const awaitingUpload = order.status === "PENDING_PAYMENT" && status !== "SUCCEEDED";

  async function upload(file: File) {
    if (file.size > 5 * 1024 * 1024) {
      toast.error("That file is larger than 5 MB.");
      return;
    }
    setUploading(true);
    try {
      const form = new FormData();
      form.append("file", file);
      const res = await fetch(
        `${API_URL}/api/v1/orders/${encodeURIComponent(orderNumber)}/payment-proof`,
        { method: "POST", body: form, credentials: "include" },
      );
      const data: unknown = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(
          (data as { message?: string } | null)?.message ??
            "Upload failed — please try again.",
        );
      }
      toast.success("Proof uploaded — our team will verify it shortly.");
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Upload failed.");
    } finally {
      setUploading(false);
    }
  }

  if (order.paymentMethod === "cod") {
    return (
      <div className="mt-8 border border-ink/10 bg-cream p-6 text-left">
        <h3 className="flex items-center gap-2 font-display text-xl text-ink">
          <HandCoins className="size-5 text-bronze-deep" /> Cash on Delivery
        </h3>
        <p className="mt-2 text-sm leading-relaxed text-clay">
          {status === "SUCCEEDED"
            ? "Paid in cash on delivery — thank you."
            : `Please keep ${formatPrice(order.totals.totalCents / 100)} ready for the courier when your order arrives.`}
          {(order.codFeeCents ?? 0) > 0
            ? ` This includes a ${formatPrice((order.codFeeCents ?? 0) / 100)} COD fee.`
            : ""}
        </p>
      </div>
    );
  }

  // Bank transfer
  return (
    <div className="mt-8 border border-ink/10 bg-cream p-6 text-left">
      <h3 className="flex items-center gap-2 font-display text-xl text-ink">
        <Building2 className="size-5 text-bronze-deep" /> Direct Bank Deposit
      </h3>

      <div className="mt-3">
        {status === "SUCCEEDED" ? (
          <p className="flex items-start gap-2 border border-emerald-600/30 bg-emerald-50 px-3 py-2.5 text-sm text-emerald-900">
            <CheckCircle2 className="mt-0.5 size-4 shrink-0" />
            Payment verified — your order is being prepared.
          </p>
        ) : status === "REJECTED" ? (
          <p className="flex items-start gap-2 border border-red-600/30 bg-red-50 px-3 py-2.5 text-sm text-red-900">
            <XCircle className="mt-0.5 size-4 shrink-0" />
            <span>
              We could not verify your last proof.
              {summary?.reviewNote ? ` Note from our team: ${summary.reviewNote}` : ""}
              {" "}Please upload a corrected proof below.
            </span>
          </p>
        ) : summary?.proofUploaded ? (
          <p className="flex items-start gap-2 border border-bronze/40 bg-bronze-soft/20 px-3 py-2.5 text-sm text-ink">
            <Clock3 className="mt-0.5 size-4 shrink-0 text-bronze-deep" />
            Proof received — verification is in progress. We will email you as
            soon as it is approved.
          </p>
        ) : (
          <p className="flex items-start gap-2 border border-bronze/40 bg-bronze-soft/20 px-3 py-2.5 text-sm text-ink">
            <Clock3 className="mt-0.5 size-4 shrink-0 text-bronze-deep" />
            We are waiting for your transfer. Your order ships as soon as the
            payment is verified.
          </p>
        )}
      </div>

      {bank ? (
        <dl className="mt-4 grid gap-2 text-sm">
          <div className="flex justify-between gap-4">
            <dt className="text-clay">Bank</dt>
            <dd className="font-semibold">{bank.bankName}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-clay">Account title</dt>
            <dd className="font-semibold">{bank.accountTitle}</dd>
          </div>
          <div className="flex items-center justify-between gap-4">
            <dt className="shrink-0 text-clay">Account number</dt>
            <dd className="flex min-w-0 items-center">
              <span className="font-mono font-semibold break-all">
                {bank.accountNumber}
              </span>
              <CopyValueButton
                value={bank.accountNumber}
                label="Account number"
              />
            </dd>
          </div>
          {bank.iban ? (
            <div className="flex items-center justify-between gap-4">
              <dt className="shrink-0 text-clay">IBAN</dt>
              <dd className="flex min-w-0 items-center">
                <span className="font-mono font-semibold break-all">
                  {bank.iban}
                </span>
                <CopyValueButton value={bank.iban} label="IBAN" />
              </dd>
            </div>
          ) : null}
          <div className="flex justify-between gap-4">
            <dt className="text-clay">Amount</dt>
            <dd className="font-semibold">
              {formatPrice(order.totals.totalCents / 100)}
            </dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-clay">Reference</dt>
            <dd className="font-mono font-semibold">{order.orderNumber}</dd>
          </div>
        </dl>
      ) : null}
      {bank?.instructions ? (
        <p className="mt-3 text-sm leading-relaxed whitespace-pre-line text-clay">
          {bank.instructions}
        </p>
      ) : null}

      {awaitingUpload ? (
        <div className="mt-5 border-t border-ink/10 pt-4">
          <input
            ref={fileRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,application/pdf"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void upload(f);
              e.target.value = "";
            }}
          />
          <Button
            type="button"
            disabled={uploading}
            onClick={() => fileRef.current?.click()}
            className="h-11 rounded-none bg-ink px-6 text-sm font-semibold text-ivory hover:bg-ink-2"
          >
            {uploading ? (
              <Loader2 className="mr-2 size-4 animate-spin" />
            ) : (
              <UploadCloud className="mr-2 size-4" />
            )}
            {summary?.proofUploaded ? "Replace payment proof" : "Upload payment proof"}
          </Button>
          <p className="mt-2 text-xs text-clay">
            Screenshot or PDF of the transfer, up to 5 MB.
            {summary?.proofUploaded ? (
              <>
                {" "}
                <a
                  href={`${API_URL}/api/v1/orders/${encodeURIComponent(orderNumber)}/payment-proof`}
                  target="_blank"
                  rel="noreferrer"
                  className="font-medium text-ink underline underline-offset-2"
                >
                  View your uploaded proof
                </a>
              </>
            ) : null}
          </p>
        </div>
      ) : null}
    </div>
  );
}
