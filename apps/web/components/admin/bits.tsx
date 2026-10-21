"use client";

import type { ReactNode } from "react";
import { AlertTriangle, Inbox, Loader2, TrendingDown, TrendingUp } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { statusLabel } from "@/lib/services/admin";

/* ──────────────────────────────── Cards ───────────────────────────────── */

export function Panel({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      className={cn(
        "rounded-2xl border border-ink/8 bg-white shadow-[0_1px_2px_rgba(22,19,14,0.05)] dark:border-white/8 dark:bg-zinc-900 dark:shadow-none",
        className,
      )}
    >
      {children}
    </section>
  );
}

export function PanelHeader({
  title,
  sub,
  action,
}: {
  title: string;
  sub?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3 px-5 pt-5 pb-4">
      <div>
        <h2 className="font-display text-[17px] font-semibold text-ink dark:text-zinc-50">
          {title}
        </h2>
        {sub ? (
          <p className="mt-0.5 text-[13px] text-clay dark:text-zinc-500">{sub}</p>
        ) : null}
      </div>
      {action}
    </div>
  );
}

export function StatCard({
  label,
  value,
  sub,
  icon: Icon,
  deltaPct,
}: {
  label: string;
  value: string;
  sub?: string;
  icon: typeof TrendingUp;
  deltaPct?: number | null;
}) {
  return (
    <Panel className="p-5">
      <div className="flex items-start justify-between">
        <p className="text-[11px] font-bold tracking-[0.16em] text-clay uppercase dark:text-zinc-500">
          {label}
        </p>
        <span className="flex size-9 items-center justify-center rounded-lg bg-parchment text-bronze-deep dark:bg-white/6 dark:text-bronze-soft">
          <Icon className="size-[18px]" strokeWidth={1.9} />
        </span>
      </div>
      <p className="mt-2 font-display text-[30px] leading-none font-semibold text-ink dark:text-zinc-50">
        {value}
      </p>
      <div className="mt-2.5 flex items-center gap-2 text-[13px]">
        {typeof deltaPct === "number" ? (
          <span
            className={cn(
              "inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 text-[11px] font-bold",
              deltaPct >= 0
                ? "bg-emerald-700/10 text-emerald-800 dark:text-emerald-300"
                : "bg-oxblood/10 text-oxblood dark:text-red-300",
            )}
          >
            {deltaPct >= 0 ? (
              <TrendingUp className="size-3" />
            ) : (
              <TrendingDown className="size-3" />
            )}
            {deltaPct >= 0 ? "+" : ""}
            {deltaPct.toFixed(1)}%
          </span>
        ) : null}
        {sub ? <span className="text-clay dark:text-zinc-500">{sub}</span> : null}
      </div>
    </Panel>
  );
}

/* ──────────────────────────────── Badges ──────────────────────────────── */

const ORDER_TONES: Record<string, string> = {
  PENDING_PAYMENT: "bg-amber-600/12 text-amber-800 dark:text-amber-300",
  PAID: "bg-emerald-700/12 text-emerald-800 dark:text-emerald-300",
  PROCESSING: "bg-sky-700/12 text-sky-800 dark:text-sky-300",
  SHIPPED: "bg-indigo-600/12 text-indigo-800 dark:text-indigo-300",
  OUT_FOR_DELIVERY: "bg-indigo-600/12 text-indigo-800 dark:text-indigo-300",
  DELIVERED: "bg-emerald-700/12 text-emerald-800 dark:text-emerald-300",
  CANCELLED: "bg-ink/8 text-clay dark:bg-white/8 dark:text-zinc-400",
  RETURN_REQUESTED: "bg-orange-600/12 text-orange-800 dark:text-orange-300",
  RETURNED: "bg-orange-600/12 text-orange-800 dark:text-orange-300",
  REFUNDED: "bg-oxblood/12 text-oxblood dark:text-red-300",
};

const PAYMENT_TONES: Record<string, string> = {
  SUCCEEDED: "bg-emerald-700/12 text-emerald-800 dark:text-emerald-300",
  CAPTURED: "bg-emerald-700/12 text-emerald-800 dark:text-emerald-300",
  PENDING: "bg-amber-600/12 text-amber-800 dark:text-amber-300",
  REQUIRES_ACTION: "bg-amber-600/12 text-amber-800 dark:text-amber-300",
  FAILED: "bg-oxblood/12 text-oxblood dark:text-red-300",
  REFUNDED: "bg-oxblood/12 text-oxblood dark:text-red-300",
  PARTIALLY_REFUNDED: "bg-orange-600/12 text-orange-800 dark:text-orange-300",
  CANCELLED: "bg-ink/8 text-clay dark:bg-white/8 dark:text-zinc-400",
};

export function StatusBadge({
  status,
  kind = "order",
}: {
  status: string;
  kind?: "order" | "payment" | "plain";
}) {
  const tones =
    kind === "payment" ? PAYMENT_TONES : kind === "order" ? ORDER_TONES : {};
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold whitespace-nowrap",
        tones[status] ?? "bg-ink/8 text-ink dark:bg-white/8 dark:text-zinc-200",
      )}
    >
      <span className="size-1.5 rounded-full bg-current opacity-70" />
      {statusLabel(status)}
    </span>
  );
}

export function ReviewStatusBadge({ status }: { status?: string }) {
  const s = status ?? "PENDING";
  return (
    <span
      className={cn(
        "inline-flex rounded-full px-2.5 py-1 text-[11px] font-bold",
        s === "APPROVED" &&
          "bg-emerald-700/12 text-emerald-800 dark:text-emerald-300",
        s === "PENDING" && "bg-amber-600/12 text-amber-800 dark:text-amber-300",
        s === "REJECTED" && "bg-oxblood/12 text-oxblood dark:text-red-300",
      )}
    >
      {statusLabel(s)}
    </span>
  );
}

/* ─────────────────────────── States & dialogs ─────────────────────────── */

export function EmptyState({
  title,
  sub,
  action,
}: {
  title: string;
  sub?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
      <span className="flex size-12 items-center justify-center rounded-full bg-parchment text-clay dark:bg-white/6">
        <Inbox className="size-6" strokeWidth={1.6} />
      </span>
      <p className="mt-4 font-display text-lg font-semibold text-ink dark:text-zinc-100">
        {title}
      </p>
      {sub ? (
        <p className="mt-1 max-w-sm text-sm text-clay dark:text-zinc-500">{sub}</p>
      ) : null}
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}

export function ErrorState({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
      <span className="flex size-12 items-center justify-center rounded-full bg-oxblood/10 text-oxblood">
        <AlertTriangle className="size-6" strokeWidth={1.6} />
      </span>
      <p className="mt-4 font-display text-lg font-semibold text-ink dark:text-zinc-100">
        Something went wrong
      </p>
      <p className="mt-1 max-w-md text-sm text-clay dark:text-zinc-500">{message}</p>
      {onRetry ? (
        <Button onClick={onRetry} variant="outline" className="mt-4 rounded-lg">
          Try again
        </Button>
      ) : null}
    </div>
  );
}

export function TableSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <div className="space-y-2.5 px-5 py-5">
      {Array.from({ length: rows }).map((_, i) => (
        <Skeleton key={i} className="h-11 w-full dark:bg-white/6" />
      ))}
    </div>
  );
}

export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel = "Delete",
  busy,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: ReactNode;
  confirmLabel?: string;
  busy?: boolean;
  onConfirm: () => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md rounded-2xl dark:bg-zinc-900">
        <DialogHeader>
          <DialogTitle className="font-display text-xl">{title}</DialogTitle>
          <DialogDescription className="text-sm leading-relaxed">
            {description}
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button
            variant="outline"
            className="rounded-lg"
            onClick={() => onOpenChange(false)}
            disabled={busy}
          >
            Cancel
          </Button>
          <Button
            onClick={onConfirm}
            disabled={busy}
            className="rounded-lg bg-oxblood text-ivory hover:bg-oxblood/90"
          >
            {busy ? <Loader2 className="size-4 animate-spin" /> : null}
            {confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** Customer segmentation derived from lifetime aggregates. */
export function segmentOf(c: { totalSpentCents: number; ordersCount: number }): {
  label: string;
  tone: string;
} {
  if (c.totalSpentCents >= 100_000)
    return { label: "VIP", tone: "bg-bronze/15 text-bronze-deep dark:text-bronze-soft" };
  if (c.ordersCount >= 3)
    return {
      label: "Loyal",
      tone: "bg-emerald-700/10 text-emerald-800 dark:text-emerald-300",
    };
  if (c.ordersCount >= 1)
    return { label: "Repeat", tone: "bg-sky-700/10 text-sky-800 dark:text-sky-300" };
  return {
    label: "New",
    tone: "bg-ink/6 text-clay dark:bg-white/8 dark:text-zinc-400",
  };
}

export function RatingStars({ rating }: { rating: number }) {
  return (
    <span className="inline-flex items-center gap-0.5" aria-label={`${rating} out of 5`}>
      {Array.from({ length: 5 }).map((_, i) => (
        <svg
          key={i}
          viewBox="0 0 20 20"
          className={cn(
            "size-3.5",
            i < Math.round(rating) ? "fill-bronze text-bronze" : "fill-ink/15 text-ink/15 dark:fill-white/15",
          )}
        >
          <path d="M10 1.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L10 14.9l-5.2 2.7 1-5.8L1.5 7.7l5.9-.9L10 1.5z" />
        </svg>
      ))}
    </span>
  );
}

export { Badge };
