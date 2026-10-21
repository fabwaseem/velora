"use client";

import Image from "next/image";
import { Bookmark, ShoppingBag, X } from "lucide-react";
import { toast } from "sonner";

import { formatPrice } from "@/lib/format";
import { useStore } from "@/lib/store/use-store";
import { cn } from "@/lib/utils";

/**
 * "Saved for later" — lines parked outside the bag. They are not part of
 * the cart, so they never appear in totals, badge counts, the server-cart
 * sync or checkout; moving one back to the bag is an explicit action.
 * Renders nothing when empty. `compact` tunes the sizing for the drawer.
 */
export function SavedForLaterList({
  compact = false,
  className,
}: {
  compact?: boolean;
  className?: string;
}) {
  const savedForLater = useStore((s) => s.savedForLater);
  const moveToBag = useStore((s) => s.moveToBag);
  const removeSaved = useStore((s) => s.removeSaved);

  if (savedForLater.length === 0) return null;

  return (
    <section aria-label="Saved for later" className={className}>
      <h3 className="flex items-center gap-2 text-xs font-semibold tracking-[0.18em] text-ink uppercase">
        <Bookmark className="size-4 text-bronze-deep" />
        Saved for later ({savedForLater.length})
      </h3>
      <ul className={cn("divide-y divide-ink/10", compact ? "mt-1" : "mt-2")}>
        {savedForLater.map((line) => (
          <li
            key={line.key}
            className={cn("flex gap-4", compact ? "py-3.5" : "py-4")}
          >
            <div
              className={cn(
                "relative shrink-0 overflow-hidden bg-linen",
                compact ? "h-[76px] w-16" : "h-[100px] w-20",
              )}
            >
              {line.image ? (
                <Image
                  src={line.image}
                  alt={line.name}
                  fill
                  sizes="80px"
                  className="object-cover"
                />
              ) : null}
            </div>
            <div className="flex min-w-0 flex-1 flex-col">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate font-display text-base leading-snug text-ink">
                    {line.name}
                  </p>
                  <p className="mt-0.5 text-[11px] font-semibold tracking-[0.18em] text-clay uppercase">
                    {line.brandLine}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => removeSaved(line.key)}
                  aria-label={`Remove saved ${line.name}`}
                  className="p-1 text-clay transition-colors hover:text-oxblood"
                >
                  <X size={15} strokeWidth={1.8} />
                </button>
              </div>
              <p className="mt-1 text-xs text-clay">
                Size {line.size} · {line.color} · Qty {line.qty}
              </p>
              <div className="mt-auto flex items-center justify-between pt-2">
                <button
                  type="button"
                  onClick={() => {
                    moveToBag(line.key);
                    toast.success(`${line.name} moved to your bag.`);
                  }}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold tracking-[0.08em] text-bronze-deep uppercase underline-offset-4 transition-colors hover:text-ink hover:underline"
                >
                  <ShoppingBag size={13} /> Move to bag
                </button>
                <p className="text-sm font-semibold text-ink">
                  {formatPrice(line.price * line.qty)}
                </p>
              </div>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

export default SavedForLaterList;
