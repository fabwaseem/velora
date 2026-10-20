import type { OrderStatus } from "@/lib/data/types";
import { cn } from "@/lib/utils";

const STYLES: Record<OrderStatus, string> = {
  placed: "bg-sand text-ink",
  packed: "bg-bronze-soft text-ink",
  shipped: "bg-bronze text-ivory",
  "out-for-delivery": "bg-bronze-deep text-ivory",
  delivered: "bg-ink text-ivory",
  cancelled: "bg-oxblood text-ivory",
};

const LABELS: Record<OrderStatus, string> = {
  placed: "Placed",
  packed: "Packed",
  shipped: "Shipped",
  "out-for-delivery": "Out for delivery",
  delivered: "Delivered",
  cancelled: "Cancelled",
};

export function StatusPill({
  status,
  className,
}: {
  status: OrderStatus;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center px-2.5 py-1 text-[11px] font-semibold tracking-[0.14em] uppercase",
        STYLES[status],
        className,
      )}
    >
      {LABELS[status]}
    </span>
  );
}
