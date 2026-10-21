"use client";

import { use, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowLeft,
  CheckCircle2,
  Circle,
  Loader2,
  MapPin,
  PackageCheck,
  RotateCcw,
  Undo2,
  User,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ErrorState, Panel, PanelHeader, StatusBadge } from "@/components/admin/bits";
import { PaymentPanel } from "./_components/PaymentPanel";
import { useAdminQuery } from "@/components/admin/use-admin-query";
import {
  ORDER_TRANSITIONS,
  adminApi,
  formatCents,
  formatDateTime,
  statusLabel,
} from "@/lib/services/admin";

export default function AdminOrderDetailPage({
  params,
}: {
  params: Promise<{ orderNumber: string }>;
}) {
  const { orderNumber } = use(params);
  const detail = useAdminQuery(() => adminApi.order(orderNumber), [orderNumber]);
  const order = detail.data;

  const [targetStatus, setTargetStatus] = useState("");
  const [carrier, setCarrier] = useState("");
  const [trackingNo, setTrackingNo] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [refundOpen, setRefundOpen] = useState(false);
  const [refundAmount, setRefundAmount] = useState("");
  const [refundBusy, setRefundBusy] = useState(false);

  if (detail.loading) {
    return <p className="py-10 text-center text-sm text-clay">Loading order…</p>;
  }
  if (detail.error || !order) {
    return <ErrorState message={detail.error ?? "Order not found"} onRetry={detail.reload} />;
  }

  const baseNext = ORDER_TRANSITIONS[order.status] ?? [];
  // COD orders are confirmed without an online payment, so they may move
  // straight from Pending Payment to Processing (the API enforces this too).
  const nextStatuses =
    order.paymentMethod === "cod" &&
    order.status === "PENDING_PAYMENT" &&
    !baseNext.includes("PROCESSING")
      ? ["PROCESSING", ...baseNext]
      : baseNext;
  const effectiveTarget = targetStatus || nextStatuses[0] || "";

  const applyTransition = async () => {
    if (!effectiveTarget) return;
    if (effectiveTarget === "SHIPPED" && (!carrier.trim() || !trackingNo.trim())) {
      toast.error("Carrier and tracking number are required to mark as shipped");
      return;
    }
    setBusy(true);
    try {
      await adminApi.transitionOrder(orderNumber, {
        status: effectiveTarget,
        ...(effectiveTarget === "SHIPPED"
          ? { carrier: carrier.trim(), trackingNo: trackingNo.trim() }
          : {}),
        ...(note.trim() ? { note: note.trim() } : {}),
      });
      toast.success(`Order moved to ${statusLabel(effectiveTarget)}`);
      setTargetStatus("");
      setNote("");
      detail.reload();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Transition failed");
    } finally {
      setBusy(false);
    }
  };

  const completeReturn = async () => {
    setBusy(true);
    try {
      await adminApi.completeReturn(orderNumber);
      toast.success("Return completed — order is now Returned and can be refunded");
      detail.reload();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not complete return");
    } finally {
      setBusy(false);
    }
  };

  const doRefund = async () => {
    setRefundBusy(true);
    try {
      const cents = refundAmount ? Math.round(parseFloat(refundAmount) * 100) : undefined;
      await adminApi.refundOrder(orderNumber, cents);
      toast.success("Refund initiated");
      setRefundOpen(false);
      detail.reload();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Refund failed");
    } finally {
      setRefundBusy(false);
    }
  };

  const totals = order.totals;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <Link
          href="/admin/orders"
          className="flex items-center gap-1.5 text-sm font-medium text-clay transition-colors hover:text-ink dark:hover:text-zinc-100"
        >
          <ArrowLeft className="size-4" /> Orders
        </Link>
        <span className="text-clay">/</span>
        <h2 className="font-display text-xl font-semibold text-ink dark:text-zinc-50">
          {order.orderNumber}
        </h2>
        <StatusBadge status={order.status} />
        {order.paymentStatus ? (
          <StatusBadge status={order.paymentStatus} kind="payment" />
        ) : null}
        <span className="text-sm text-clay dark:text-zinc-500">
          {formatDateTime(order.createdAt)}
        </span>
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <div className="space-y-4 xl:col-span-2">
          {/* Items */}
          <Panel>
            <PanelHeader title="Items" sub={`${order.items.reduce((s, i) => s + i.qty, 0)} units`} />
            <ul className="divide-y divide-ink/5 px-5 pb-4 dark:divide-white/5">
              {order.items.map((item) => (
                <li key={`${item.variantId}-${item.productSlug}`} className="flex items-center gap-4 py-3.5">
                  <span className="relative block size-14 shrink-0 overflow-hidden rounded-lg bg-linen dark:bg-white/6">
                    {item.image ? (
                      <Image src={item.image} alt="" fill sizes="56px" className="object-cover" />
                    ) : null}
                  </span>
                  <span className="min-w-0 flex-1">
                    <Link
                      href={`/admin/products/${item.productSlug}`}
                      className="block truncate font-semibold text-ink hover:text-bronze-deep dark:text-zinc-100"
                    >
                      {item.name}
                    </Link>
                    <span className="block text-xs text-clay dark:text-zinc-500">
                      Size {item.size} · {item.colorName} · Qty {item.qty}
                    </span>
                  </span>
                  <span className="text-right">
                    <span className="block font-semibold text-ink dark:text-zinc-100">
                      {formatCents(item.lineTotalCents ?? item.priceCents * item.qty)}
                    </span>
                    <span className="block text-xs text-clay dark:text-zinc-500">
                      {formatCents(item.priceCents)} each
                    </span>
                  </span>
                </li>
              ))}
            </ul>
            <dl className="space-y-1.5 border-t border-ink/8 px-5 py-4 text-sm dark:border-white/8">
              <div className="flex justify-between">
                <dt className="text-clay dark:text-zinc-500">Subtotal</dt>
                <dd>{formatCents(totals.subtotalCents)}</dd>
              </div>
              {totals.discountCents > 0 ? (
                <div className="flex justify-between text-emerald-800 dark:text-emerald-300">
                  <dt>Discount {order.promoCode ? `(${order.promoCode})` : ""}</dt>
                  <dd>−{formatCents(totals.discountCents)}</dd>
                </div>
              ) : null}
              <div className="flex justify-between">
                <dt className="text-clay dark:text-zinc-500">Shipping</dt>
                <dd>{totals.shippingCents === 0 ? "Complimentary" : formatCents(totals.shippingCents)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-clay dark:text-zinc-500">Tax</dt>
                <dd>{formatCents(totals.taxCents)}</dd>
              </div>
              <div className="flex justify-between border-t border-ink/8 pt-2.5 text-base font-bold dark:border-white/8">
                <dt>Total</dt>
                <dd>{formatCents(totals.totalCents)}</dd>
              </div>
            </dl>
          </Panel>

          {/* Timeline */}
          <Panel>
            <PanelHeader title="Timeline" sub="Every status change, newest first" />
            <ol className="px-5 pb-5">
              {[...order.statusHistory].reverse().map((entry, i) => (
                <li key={`${entry.at}-${i}`} className="relative flex gap-3.5 pb-5 last:pb-0">
                  {i < order.statusHistory.length - 1 ? (
                    <span className="absolute top-5 left-[7px] h-[calc(100%-16px)] w-px bg-ink/10 dark:bg-white/10" />
                  ) : null}
                  {i === 0 ? (
                    <CheckCircle2 className="relative z-10 size-4 shrink-0 text-bronze" />
                  ) : (
                    <Circle className="relative z-10 size-4 shrink-0 text-clay" />
                  )}
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-ink dark:text-zinc-100">
                      {statusLabel(entry.status)}
                    </p>
                    <p className="text-xs text-clay dark:text-zinc-500">
                      {formatDateTime(entry.at)}
                      {entry.note ? ` — ${entry.note}` : ""}
                    </p>
                  </div>
                </li>
              ))}
              {order.statusHistory.length === 0 ? (
                <li className="text-sm text-clay">No history recorded yet.</li>
              ) : null}
            </ol>
          </Panel>
        </div>

        <div className="space-y-4">
          {/* Fulfilment actions */}
          <PaymentPanel order={order} onChanged={detail.reload} />

          <Panel className="p-5">
            <h3 className="flex items-center gap-2 text-[11px] font-bold tracking-[0.16em] text-clay uppercase dark:text-zinc-500">
              <PackageCheck className="size-4" /> Fulfilment
            </h3>
            {nextStatuses.length > 0 ? (
              <div className="mt-3.5 space-y-3">
                <div className="space-y-1.5">
                  <Label className="text-[13px] font-semibold">Move to</Label>
                  <Select
                    value={effectiveTarget || undefined}
                    onValueChange={(v) => setTargetStatus(v ?? "")}
                  >
                    <SelectTrigger className="h-10 w-full rounded-lg bg-white dark:bg-zinc-900">
                      <SelectValue placeholder="Choose next status" />
                    </SelectTrigger>
                    <SelectContent>
                      {nextStatuses.map((s) => (
                        <SelectItem key={s} value={s}>
                          {statusLabel(s)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                {effectiveTarget === "SHIPPED" ? (
                  <>
                    <div className="space-y-1.5">
                      <Label className="text-[13px] font-semibold">Carrier</Label>
                      <Input
                        value={carrier}
                        onChange={(e) => setCarrier(e.target.value)}
                        placeholder="DHL, TCS, Leopards…"
                        className="h-10 rounded-lg bg-white dark:bg-zinc-900"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-[13px] font-semibold">Tracking number</Label>
                      <Input
                        value={trackingNo}
                        onChange={(e) => setTrackingNo(e.target.value)}
                        placeholder="e.g. 1234567890"
                        className="h-10 rounded-lg bg-white dark:bg-zinc-900"
                      />
                    </div>
                  </>
                ) : null}
                <div className="space-y-1.5">
                  <Label className="text-[13px] font-semibold">Note (optional)</Label>
                  <Input
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="Internal note for the timeline"
                    className="h-10 rounded-lg bg-white dark:bg-zinc-900"
                  />
                </div>
                <Button
                  onClick={applyTransition}
                  disabled={busy || !effectiveTarget}
                  className="h-10 w-full rounded-lg bg-ink text-ivory hover:bg-bronze-deep dark:bg-zinc-100 dark:text-zinc-900"
                >
                  {busy ? <Loader2 className="size-4 animate-spin" /> : null}
                  Apply transition
                </Button>
              </div>
            ) : (
              <p className="mt-3 text-sm text-clay dark:text-zinc-500">
                This order is in a terminal state ({statusLabel(order.status)}) — no further
                transitions are available.
              </p>
            )}

            {order.status === "RETURN_REQUESTED" ? (
              <Button
                onClick={completeReturn}
                disabled={busy}
                variant="outline"
                className="mt-3 h-10 w-full rounded-lg border-orange-600/40 text-orange-800 hover:bg-orange-500/8 dark:text-orange-300"
              >
                <RotateCcw className="size-4" /> Complete return
              </Button>
            ) : null}
            {order.status === "RETURNED" ? (
              <Button
                onClick={() => setRefundOpen(true)}
                className="mt-3 h-10 w-full rounded-lg bg-oxblood text-ivory hover:bg-oxblood/90"
              >
                <Undo2 className="size-4" /> Issue refund
              </Button>
            ) : null}
            {order.carrier || order.trackingNo ? (
              <p className="mt-3 border-t border-ink/8 pt-3 text-[13px] text-clay dark:border-white/8 dark:text-zinc-500">
                Shipped via <strong className="text-ink dark:text-zinc-200">{order.carrier ?? "—"}</strong>
                {order.trackingNo ? (
                  <>
                    {" "}· Tracking <strong className="text-ink dark:text-zinc-200">{order.trackingNo}</strong>
                  </>
                ) : null}
              </p>
            ) : null}
          </Panel>

          {/* Customer + address */}
          <Panel className="p-5">
            <h3 className="flex items-center gap-2 text-[11px] font-bold tracking-[0.16em] text-clay uppercase dark:text-zinc-500">
              <User className="size-4" /> Customer
            </h3>
            <p className="mt-3 text-sm font-semibold text-ink dark:text-zinc-100">
              {order.address.fullName}
            </p>
            <p className="text-sm text-clay dark:text-zinc-500">{order.email}</p>
            <p className="text-sm text-clay dark:text-zinc-500">{order.address.phone}</p>

            <h3 className="mt-5 flex items-center gap-2 text-[11px] font-bold tracking-[0.16em] text-clay uppercase dark:text-zinc-500">
              <MapPin className="size-4" /> Delivery address
            </h3>
            <address className="mt-2.5 text-sm leading-relaxed text-ink not-italic dark:text-zinc-200">
              {order.address.line1}
              {order.address.line2 ? <>, {order.address.line2}</> : null}
              <br />
              {order.address.city}, {order.address.state} {order.address.zip}
              <br />
              {order.address.country}
            </address>
          </Panel>
        </div>
      </div>

      {/* Refund dialog */}
      <Dialog open={refundOpen} onOpenChange={setRefundOpen}>
        <DialogContent className="max-w-md rounded-2xl dark:bg-zinc-900">
          <DialogHeader>
            <DialogTitle className="font-display text-xl">Issue refund</DialogTitle>
            <DialogDescription>
              Refunds the payment for {order.orderNumber} ({formatCents(totals.totalCents)}).
              Leave the amount empty to refund the full refundable balance.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-1.5">
            <Label className="text-[13px] font-semibold">Amount (USD, optional)</Label>
            <Input
              value={refundAmount}
              onChange={(e) => setRefundAmount(e.target.value)}
              inputMode="decimal"
              placeholder={(totals.totalCents / 100).toFixed(2)}
              className="h-10 rounded-lg bg-white dark:bg-zinc-900"
            />
          </div>
          <DialogFooter>
            <Button variant="outline" className="rounded-lg" onClick={() => setRefundOpen(false)} disabled={refundBusy}>
              Cancel
            </Button>
            <Button
              onClick={doRefund}
              disabled={refundBusy}
              className="rounded-lg bg-oxblood text-ivory hover:bg-oxblood/90"
            >
              {refundBusy ? <Loader2 className="size-4 animate-spin" /> : null}
              Refund order
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
