"use client";

import { Check } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";

import { formatPrice } from "@/lib/format";
import { useFreeShipping } from "@/lib/hooks/use-free-shipping";
import { cn } from "@/lib/utils";

/**
 * Animated free-shipping progress for the bag (drawer + cart page).
 * Threshold and discount basis come from useFreeShipping, which mirrors
 * the rule calcTotals prices shipping with — subtotal after promo
 * discount against the admin-configured threshold.
 */
export function FreeShippingProgress({
  className,
}: {
  className?: string;
}) {
  const { threshold, afterDiscount, remaining, progress, unlocked } =
    useFreeShipping();
  const reduceMotion = useReducedMotion();

  return (
    <div className={className}>
      {unlocked ? (
        <p className="flex items-center gap-2 text-sm font-semibold text-ink">
          <span className="flex size-5 items-center justify-center rounded-full bg-bronze-deep text-ivory">
            <Check size={12} strokeWidth={3} />
          </span>
          Free shipping unlocked
        </p>
      ) : (
        <p className="text-sm text-ink">
          You&rsquo;re{" "}
          <span className="font-semibold text-bronze-deep">
            {formatPrice(remaining)}
          </span>{" "}
          away from free shipping
        </p>
      )}
      <div
        className="mt-3 h-1.5 w-full bg-linen"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={threshold}
        aria-valuenow={Math.min(afterDiscount, threshold)}
        aria-label="Progress toward free shipping"
      >
        <motion.div
          className={cn("h-full", unlocked ? "bg-bronze-deep" : "bg-bronze")}
          initial={false}
          animate={{ width: `${progress}%` }}
          transition={
            reduceMotion
              ? { duration: 0 }
              : { duration: 0.7, ease: [0.22, 1, 0.36, 1] }
          }
        />
      </div>
    </div>
  );
}

export default FreeShippingProgress;
