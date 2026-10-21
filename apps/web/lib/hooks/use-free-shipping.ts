"use client";

import { useEffect, useState } from "react";

import {
  FREE_SHIPPING_THRESHOLD,
  calcTotals,
} from "../services/checkout";
import { fetchStoreSettings } from "../services/storefront";
import { cartSubtotal, useStore } from "../store/use-store";

export interface FreeShippingProgress {
  /** Admin-configured threshold (settings freeShipThresholdCents), or the
   *  built-in constant when settings are unavailable (e.g. mock mode). */
  threshold: number;
  /** Cart subtotal after the promo discount — the same basis calcTotals
   *  uses to decide free shipping in shippingFor(). */
  afterDiscount: number;
  discount: number;
  remaining: number;
  /** 0–100, for the progress bar width. */
  progress: number;
  unlocked: boolean;
}

/**
 * Free-shipping progress for the bag, from the live cart + promo in the
 * store. The threshold comes from the admin-managed store settings
 * (freeShipThresholdCents) and falls back to FREE_SHIPPING_THRESHOLD —
 * the same constant calcTotals prices shipping against, so the bar and
 * the totals can never disagree in mock mode; in API mode the settings
 * value is the admin's own number (default 25000¢ = the constant).
 */
export function useFreeShipping(): FreeShippingProgress {
  const cart = useStore((s) => s.cart);
  const promo = useStore((s) => s.promo);
  const [settingsThreshold, setSettingsThreshold] = useState<number | null>(
    null,
  );

  useEffect(() => {
    let alive = true;
    fetchStoreSettings()
      .then((settings) => {
        if (!alive || !settings) return;
        if (settings.freeShipThresholdCents > 0) {
          setSettingsThreshold(settings.freeShipThresholdCents / 100);
        }
      })
      .catch(() => {
        /* fall back to the built-in threshold */
      });
    return () => {
      alive = false;
    };
  }, []);

  const threshold = settingsThreshold ?? FREE_SHIPPING_THRESHOLD;
  const subtotal = cartSubtotal(cart);
  const { discount } = calcTotals(subtotal, promo);
  const afterDiscount = Math.max(0, subtotal - discount);
  const remaining = Math.max(0, threshold - afterDiscount);
  const progress =
    threshold > 0 ? Math.min(100, (afterDiscount / threshold) * 100) : 100;

  return {
    threshold,
    afterDiscount,
    discount,
    remaining,
    progress,
    unlocked: cart.length > 0 && remaining <= 0,
  };
}
