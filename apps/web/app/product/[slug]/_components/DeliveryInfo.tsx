"use client";

import { useEffect, useState } from "react";
import { Banknote, CreditCard, Landmark, Truck } from "lucide-react";
import {
  fetchShippingMethods,
  type ApiShippingMethod,
} from "@/lib/services/checkout";

export interface PaymentMethodLabel {
  kind: string;
  label: string;
}

export interface DeliveryInfoProps {
  /** Real payment methods offered at checkout (labels from the API, or the
   *  checkout defaults when the API is unreachable). */
  paymentMethods: PaymentMethodLabel[];
}

const PAYMENT_ICONS: Record<string, typeof CreditCard> = {
  card: CreditCard,
  bank: Landmark,
  cod: Banknote,
};

const DAY_MS = 24 * 60 * 60 * 1000;
const dateFmt = new Intl.DateTimeFormat("en-GB", {
  weekday: "short",
  day: "numeric",
  month: "short",
});

/** Parse a day range out of a shipping method's ETA text ("3–5 business
 *  days", "5-7 working days", "2 days"). Returns null when the text holds
 *  no numbers — the caller then shows the text verbatim. */
function parseEtaDays(etaText: string): { min: number; max: number } | null {
  const range = etaText.match(/(\d+)\s*[–—-]\s*(\d+)/);
  if (range) {
    const min = Number(range[1]);
    const max = Number(range[2]);
    if (Number.isFinite(min) && Number.isFinite(max) && max >= min) {
      return { min, max };
    }
  }
  const single = etaText.match(/(\d+)/);
  if (single) {
    const days = Number(single[1]);
    if (Number.isFinite(days) && days > 0) return { min: days, max: days };
  }
  return null;
}

function estimateWindow(method: ApiShippingMethod): string | null {
  const days = parseEtaDays(method.etaText);
  if (!days) return null;
  const now = Date.now();
  const from = dateFmt.format(new Date(now + days.min * DAY_MS));
  const to = dateFmt.format(new Date(now + days.max * DAY_MS));
  return days.min === days.max ? to : `${from} – ${to}`;
}

/**
 * Delivery estimate + payment options for the buy panel. Delivery comes
 * from the store's real shipping methods (the same service checkout
 * uses): when the standard method's ETA text carries a day range we show
 * an estimated arrival window; otherwise the ETA text is shown verbatim.
 * Nothing is invented — no cutoff times, no fake methods.
 */
export function DeliveryInfo({ paymentMethods }: DeliveryInfoProps) {
  const [method, setMethod] = useState<ApiShippingMethod | null>(null);

  useEffect(() => {
    let alive = true;
    fetchShippingMethods()
      .then((methods) => {
        if (!alive || methods.length === 0) return;
        setMethod(
          methods.find((m) => m.code === "standard") ?? methods[0] ?? null,
        );
      })
      .catch(() => {
        /* keep the row hidden rather than guessing */
      });
    return () => {
      alive = false;
    };
  }, []);

  const window = method ? estimateWindow(method) : null;

  return (
    <div className="mt-7 space-y-3.5 border border-ink/10 bg-cream px-4 py-4">
      {method ? (
        <p className="flex items-start gap-3 text-sm">
          <Truck
            className="mt-0.5 size-4 shrink-0 text-bronze-deep"
            aria-hidden="true"
          />
          <span className="text-clay">
            {window ? (
              <>
                Order today, estimated delivery{" "}
                <span className="font-semibold text-ink">{window}</span>
                <span className="block text-xs">
                  {method.name} · {method.etaText}
                </span>
              </>
            ) : (
              <>
                <span className="font-semibold text-ink">{method.name}</span>{" "}
                delivery · {method.etaText}
              </>
            )}
          </span>
        </p>
      ) : null}
      {paymentMethods.length > 0 ? (
        <p className="flex items-start gap-3 text-sm">
          <CreditCard
            className="mt-0.5 size-4 shrink-0 text-bronze-deep"
            aria-hidden="true"
          />
          <span className="text-clay">
            Pay with{" "}
            {paymentMethods.map((methodOption, i) => {
              const Icon = PAYMENT_ICONS[methodOption.kind] ?? CreditCard;
              return (
                <span key={methodOption.kind} className="whitespace-nowrap">
                  {i > 0 ? <span aria-hidden="true"> · </span> : null}
                  <Icon
                    className="mr-1 inline size-3.5 text-bronze-deep"
                    aria-hidden="true"
                  />
                  <span className="font-medium text-ink">
                    {methodOption.label}
                  </span>
                </span>
              );
            })}
          </span>
        </p>
      ) : null}
    </div>
  );
}
