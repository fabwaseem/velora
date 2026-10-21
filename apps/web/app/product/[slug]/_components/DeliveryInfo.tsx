"use client";

import { useEffect, useState } from "react";
import { Banknote, CreditCard, Landmark, Truck } from "lucide-react";
import { estimateDeliveryWindow } from "@/lib/delivery-estimate";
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

function estimateWindow(method: ApiShippingMethod): string | null {
  return estimateDeliveryWindow(method.etaText);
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
