import { Injectable } from '@nestjs/common';
import type { ShippingMethodCode } from '@repo/contracts';

/**
 * Pricing rules — integer cents everywhere, replicating the Phase 1
 * frontend (apps/web/lib/services/checkout.ts `calcTotals` /
 * `validatePromo` + apps/web/lib/data/content.ts PROMO_CODES) exactly:
 *
 *  - discount    = round(subtotalCents * percentOff / 100)
 *  - afterDiscount = subtotalCents - discountCents
 *  - tax         = round(afterDiscount * 0.08)
 *  - shipping    = 0 when subtotal is 0, 0 (free) when
 *                  afterDiscount >= 25000 ($250), otherwise the method
 *                  price: standard 1200 ($12) / express 2400 ($24)
 *  - total       = afterDiscount + shipping + tax
 *
 * Pure service: no database access.
 */

export const FREE_SHIPPING_THRESHOLD_CENTS = 25000;
export const TAX_RATE = 0.08;
export const STANDARD_SHIPPING_CENTS = 1200;
export const EXPRESS_SHIPPING_CENTS = 2400;

/** Same field shape as the contracts `CheckoutTotals` / CartTotalsDto. */
export interface CheckoutTotals {
  subtotalCents: number;
  discountCents: number;
  shippingCents: number;
  taxCents: number;
  totalCents: number;
}

export interface ComputeTotalsInput {
  subtotalCents: number;
  discountCents?: number;
  shippingMethodCode?: ShippingMethodCode;
}

/** Coupon discount for a subtotal at `percentOff` (frontend rounding). */
export function discountFor(subtotalCents: number, percentOff: number): number {
  if (subtotalCents <= 0 || percentOff <= 0) return 0;
  return Math.round((subtotalCents * percentOff) / 100);
}

/** Shipping for an after-discount amount (frontend `shippingFor`, in cents). */
export function shippingForCents(
  subtotalCents: number,
  afterDiscountCents: number,
  shippingMethodCode: ShippingMethodCode = 'standard',
): number {
  if (subtotalCents === 0) return 0;
  if (afterDiscountCents >= FREE_SHIPPING_THRESHOLD_CENTS) return 0;
  return shippingMethodCode === 'express'
    ? EXPRESS_SHIPPING_CENTS
    : STANDARD_SHIPPING_CENTS;
}

@Injectable()
export class PricingService {
  /** Coupon discount for a subtotal at `percentOff`. */
  discountFor(subtotalCents: number, percentOff: number): number {
    return discountFor(subtotalCents, percentOff);
  }

  computeTotals(input: ComputeTotalsInput): CheckoutTotals {
    const subtotalCents = Math.max(0, Math.trunc(input.subtotalCents) || 0);
    const discountCents = Math.min(
      subtotalCents,
      Math.max(0, Math.trunc(input.discountCents ?? 0) || 0),
    );
    const afterDiscountCents = subtotalCents - discountCents;
    const shippingCents = shippingForCents(
      subtotalCents,
      afterDiscountCents,
      input.shippingMethodCode ?? 'standard',
    );
    const taxCents = Math.round(afterDiscountCents * TAX_RATE);
    const totalCents = afterDiscountCents + shippingCents + taxCents;
    return {
      subtotalCents,
      discountCents,
      shippingCents,
      taxCents,
      totalCents,
    };
  }
}
