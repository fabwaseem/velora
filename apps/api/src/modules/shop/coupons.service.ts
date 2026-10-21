import { BadRequestException, Injectable } from '@nestjs/common';
import type { Coupon, Prisma } from '../../generated/prisma/client.js';
import { PrismaService } from '../../infra/prisma/prisma.service.js';
import { discountFor } from '../pricing/pricing.service.js';

/**
 * Coupon validation — mirrors the Phase 1 frontend `validatePromo`
 * (apps/web/lib/services/checkout.ts) and the PROMO_CODES semantics
 * (WELCOME10: 10% off, no minimum; ATELIER15: 15% off orders ≥ $300),
 * with the backend error strings fixed by the Phase 2 spec:
 *
 *  - unknown or inactive code          → the frontend's exact string
 *    "That code doesn't look right — please check it and try again."
 *  - outside its startsAt/endsAt window, or maxUses reached
 *                                       → "This code has expired."
 *  - subtotal below the code's minimum → the frontend's exact string
 *    "The code X needs a subtotal of at least $Y. Add a little more to
 *    your bag to use it." ($Y via the frontend `formatPrice` rules)
 *  - per-user redemption limit reached → "You have already used this code."
 *    (deviation: the frontend has no per-user limit concept, so there is
 *    no frontend string to mirror for this case)
 *  - empty / zero subtotal             → "Add something to your bag first."
 */

export const COUPON_ERRORS = {
  notFound: "That code doesn't look right — please check it and try again.",
  expired: 'This code has expired.',
  alreadyUsed: 'You have already used this code.',
  emptyBag: 'Add something to your bag first.',
} as const;

/**
 * Format a cent amount the way the frontend `formatPrice` helper does:
 * `$` + thousands separators, no decimals for whole dollars, two
 * decimals otherwise (e.g. 4500 → "$45", 4550 → "$45.50").
 */
export function formatMoneyCents(cents: number): string {
  const dollars = Math.round(cents) / 100;
  const rounded = Math.round(dollars * 100) / 100;
  const hasCents = Math.abs(rounded % 1) > 0.0001;
  return hasCents
    ? `$${rounded.toLocaleString('en-US', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })}`
    : `$${Math.round(rounded).toLocaleString('en-US')}`;
}

export interface ValidatedCoupon {
  coupon: Coupon;
  discountCents: number;
}

@Injectable()
export class CouponsService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Validate a code (case-insensitive, trimmed — like the frontend)
   * against a subtotal. `userId` may be null for anonymous previews, in
   * which case the per-user limit cannot be checked and is skipped.
   */
  async validateCoupon(
    code: string,
    userId: string | null,
    subtotalCents: number,
  ): Promise<ValidatedCoupon> {
    const normalized = code.trim().toUpperCase();
    const coupon = await this.prisma.coupon.findUnique({
      where: { code: normalized },
    });
    return this.assertValid(this.prisma, coupon, userId, subtotalCents);
  }

  /**
   * Same checks as `validateCoupon`, but by coupon id and inside the
   * caller's transaction (checkout re-validates the attached coupon
   * against the final subtotal before placing the order).
   */
  async validateForCheckout(
    tx: Prisma.TransactionClient,
    couponId: string,
    userId: string,
    subtotalCents: number,
  ): Promise<ValidatedCoupon> {
    const coupon = await tx.coupon.findUnique({ where: { id: couponId } });
    return this.assertValid(tx, coupon, userId, subtotalCents);
  }

  /**
   * Record a redemption and bump the coupon's usedCount. Called by the
   * checkout worker inside its order transaction.
   */
  async recordRedemption(
    tx: Prisma.TransactionClient,
    couponId: string,
    userId: string,
    orderId: string,
  ): Promise<void> {
    await tx.couponRedemption.create({
      data: { couponId, userId, orderId },
    });
    await tx.coupon.update({
      where: { id: couponId },
      data: { usedCount: { increment: 1 } },
    });
  }

  /**
   * Undo `recordRedemption` for an order (cancel / refund path):
   * deletes the redemption row and decrements usedCount. No-op when the
   * order has no redemption.
   */
  async rollbackRedemption(
    tx: Prisma.TransactionClient,
    orderId: string,
  ): Promise<void> {
    const redemption = await tx.couponRedemption.findUnique({
      where: { orderId },
    });
    if (!redemption) return;
    await tx.couponRedemption.delete({ where: { orderId } });
    await tx.coupon.update({
      where: { id: redemption.couponId },
      data: { usedCount: { decrement: 1 } },
    });
  }

  private async assertValid(
    client: Prisma.TransactionClient | PrismaService,
    coupon: Coupon | null,
    userId: string | null,
    subtotalCents: number,
  ): Promise<ValidatedCoupon> {
    if (!coupon || !coupon.active) {
      throw new BadRequestException(COUPON_ERRORS.notFound);
    }
    if (subtotalCents <= 0) {
      throw new BadRequestException(COUPON_ERRORS.emptyBag);
    }
    const now = new Date();
    if (
      (coupon.startsAt !== null && now < coupon.startsAt) ||
      (coupon.endsAt !== null && now > coupon.endsAt) ||
      (coupon.maxUses !== null && coupon.usedCount >= coupon.maxUses)
    ) {
      throw new BadRequestException(COUPON_ERRORS.expired);
    }
    if (subtotalCents < coupon.minSubtotalCents) {
      throw new BadRequestException(
        `The code ${coupon.code} needs a subtotal of at least ${formatMoneyCents(coupon.minSubtotalCents)}. Add a little more to your bag to use it.`,
      );
    }
    if (coupon.perUserLimit !== null && userId !== null) {
      const usedByUser = await client.couponRedemption.count({
        where: { couponId: coupon.id, userId },
      });
      if (usedByUser >= coupon.perUserLimit) {
        throw new BadRequestException(COUPON_ERRORS.alreadyUsed);
      }
    }
    return {
      coupon,
      discountCents: discountFor(subtotalCents, coupon.percentOff),
    };
  }
}
