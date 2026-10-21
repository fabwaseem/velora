import { Injectable, Optional } from '@nestjs/common';
import type { ShippingMethodCode } from '@repo/contracts';

import { PrismaService } from '../../infra/prisma/prisma.service.js';
import { SettingsService } from '../storefront/settings.service.js';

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

/** Pure totals math with explicit rules — the single source of truth used
 *  by both the DB-backed service below and unit tests. */
export function computeTotalsWithRules(input: {
  subtotalCents: number;
  discountCents?: number;
  shippingPriceCents: number;
  freeShipThresholdCents: number;
  taxRatePercent: number;
  codFeeCents?: number;
}): CheckoutTotals & { codFeeCents: number } {
  const subtotalCents = Math.max(0, Math.trunc(input.subtotalCents) || 0);
  const discountCents = Math.min(
    subtotalCents,
    Math.max(0, Math.trunc(input.discountCents ?? 0) || 0),
  );
  const afterDiscountCents = subtotalCents - discountCents;
  const codFeeCents = Math.max(0, Math.trunc(input.codFeeCents ?? 0) || 0);
  let shippingCents = 0;
  if (subtotalCents > 0 && afterDiscountCents < input.freeShipThresholdCents) {
    shippingCents = Math.max(0, Math.trunc(input.shippingPriceCents) || 0);
  }
  const taxCents = Math.round(
    afterDiscountCents * (input.taxRatePercent / 100),
  );
  return {
    subtotalCents,
    discountCents,
    shippingCents,
    taxCents,
    codFeeCents,
    totalCents: afterDiscountCents + shippingCents + taxCents + codFeeCents,
  };
}

/**
 * DB-backed pricing: shipping prices come from the ShippingMethod table
 * and the tax rate / free-shipping threshold from StoreSettings — all
 * admin-managed. Falls back to the historical constants when the settings
 * service is not wired (unit tests) or a method code is unknown.
 */
@Injectable()
export class PricingService {
  constructor(
    @Optional() private readonly prisma?: PrismaService,
    @Optional() private readonly settings?: SettingsService,
  ) {}

  /** Coupon discount for a subtotal at `percentOff`. */
  discountFor(subtotalCents: number, percentOff: number): number {
    return discountFor(subtotalCents, percentOff);
  }

  async computeTotals(
    input: ComputeTotalsInput & { codFeeCents?: number },
  ): Promise<CheckoutTotals & { codFeeCents: number }> {
    const code = input.shippingMethodCode ?? 'standard';
    let shippingPriceCents =
      code === 'express' ? EXPRESS_SHIPPING_CENTS : STANDARD_SHIPPING_CENTS;
    let freeShipThresholdCents = FREE_SHIPPING_THRESHOLD_CENTS;
    let taxRatePercent = TAX_RATE * 100;
    if (this.prisma && this.settings) {
      const [method, settings] = await Promise.all([
        this.prisma.shippingMethod.findUnique({ where: { code } }),
        this.settings.getSettings(),
      ]);
      if (method && method.active) shippingPriceCents = method.priceCents;
      freeShipThresholdCents = settings.freeShipThresholdCents;
      taxRatePercent = settings.taxRatePercent;
    }
    return computeTotalsWithRules({
      subtotalCents: input.subtotalCents,
      discountCents: input.discountCents,
      shippingPriceCents,
      freeShipThresholdCents,
      taxRatePercent,
      codFeeCents: input.codFeeCents,
    });
  }
}
