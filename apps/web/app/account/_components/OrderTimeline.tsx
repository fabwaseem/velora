import {
  Check,
  ClipboardCheck,
  Home,
  MapPin,
  Package,
  Truck,
  XCircle,
} from "lucide-react";
import type { OrderStatus } from "@/lib/data/types";
import { cn } from "@/lib/utils";

const STEPS: { status: OrderStatus; label: string; Icon: typeof Package }[] = [
  { status: "placed", label: "Placed", Icon: ClipboardCheck },
  { status: "packed", label: "Packed", Icon: Package },
  { status: "shipped", label: "Shipped", Icon: Truck },
  { status: "out-for-delivery", label: "Out for delivery", Icon: MapPin },
  { status: "delivered", label: "Delivered", Icon: Home },
];

const ORDER: OrderStatus[] = [
  "placed",
  "packed",
  "shipped",
  "out-for-delivery",
  "delivered",
];

export function OrderTimeline({ status }: { status: OrderStatus }) {
  if (status === "cancelled") {
    return (
      <div className="flex items-start gap-3 border border-oxblood/30 bg-oxblood/5 px-4 py-3">
        <XCircle className="mt-0.5 size-5 shrink-0 text-oxblood" />
        <div>
          <p className="text-sm font-semibold text-oxblood">
            This order was cancelled
          </p>
          <p className="mt-0.5 text-sm text-clay">
            Any payment made for this order has been refunded in full. If you
            did not request this cancellation, please contact our support team.
          </p>
        </div>
      </div>
    );
  }

  const currentIndex = ORDER.indexOf(status);

  return (
    <ol className="flex flex-col gap-6 sm:flex-row sm:gap-0">
      {STEPS.map((step, i) => {
        const completed = i < currentIndex || status === "delivered";
        const current = i === currentIndex && status !== "delivered";
        const StepIcon = step.Icon;
        return (
          <li
            key={step.status}
            className="relative flex flex-1 items-start gap-3 sm:flex-col sm:items-center sm:gap-2 sm:text-center"
          >
            {i < STEPS.length - 1 && (
              <span
                aria-hidden
                className={cn(
                  "absolute top-5 left-5 hidden h-px w-full sm:block",
                  i < currentIndex || status === "delivered"
                    ? "bg-bronze"
                    : "bg-ink/10",
                )}
              />
            )}
            <span
              className={cn(
                "relative z-10 flex size-10 shrink-0 items-center justify-center rounded-full border",
                completed && "border-bronze bg-bronze text-ivory",
                current &&
                  "border-bronze bg-cream text-bronze-deep ring-4 ring-bronze/25 animate-pulse",
                !completed &&
                  !current &&
                  "border-ink/10 bg-parchment text-taupe",
              )}
            >
              {completed ? (
                <Check className="size-5" />
              ) : (
                <StepIcon className="size-5" />
              )}
            </span>
            <span
              className={cn(
                "pt-2 text-xs font-semibold tracking-[0.12em] uppercase sm:pt-0",
                completed || current ? "text-ink" : "text-taupe",
              )}
            >
              {step.label}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
