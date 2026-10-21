import { BadRequestException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import type { Coupon } from '../../generated/prisma/client.js';
import type { PrismaService } from '../../infra/prisma/prisma.service.js';
import {
  CouponsService,
  formatMoneyCents,
} from './coupons.service.js';

function couponRow(overrides: Partial<Coupon> = {}): Coupon {
  return {
    id: 'coupon-1',
    code: 'WELCOME10',
    description: '10% off your first order',
    percentOff: 10,
    minSubtotalCents: 0,
    startsAt: null,
    endsAt: null,
    maxUses: null,
    perUserLimit: null,
    usedCount: 0,
    active: true,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  } as Coupon;
}

function makeService(
  coupon: Coupon | null,
  redemptionCount = 0,
): CouponsService {
  const fake = {
    coupon: {
      findUnique: vi.fn(async () => coupon),
    },
    couponRedemption: {
      count: vi.fn(async () => redemptionCount),
    },
  };
  return new CouponsService(fake as unknown as PrismaService);
}

async function expectBadRequest(
  promise: Promise<unknown>,
  message: string,
): Promise<void> {
  try {
    await promise;
  } catch (err) {
    expect(err).toBeInstanceOf(BadRequestException);
    expect((err as BadRequestException).message).toBe(message);
    return;
  }
  throw new Error(`Expected BadRequestException("${message}") but call succeeded`);
}

describe('formatMoneyCents (frontend formatPrice parity)', () => {
  it('whole dollars have no decimals', () => {
    expect(formatMoneyCents(4500)).toBe('$45');
    expect(formatMoneyCents(20000)).toBe('$200');
  });
  it('fractional dollars keep two decimals', () => {
    expect(formatMoneyCents(4550)).toBe('$45.50');
  });
  it('thousands use commas', () => {
    expect(formatMoneyCents(100000)).toBe('$1,000');
  });
});

describe('CouponsService.validateCoupon', () => {
  it('unknown code → "This code doesn\'t exist."', async () => {
    const svc = makeService(null);
    await expectBadRequest(
      svc.validateCoupon('NOPE', 'user-1', 10000),
      "That code doesn't look right — please check it and try again.",
    );
  });

  it('inactive code → "This code doesn\'t exist."', async () => {
    const svc = makeService(couponRow({ active: false }));
    await expectBadRequest(
      svc.validateCoupon('WELCOME10', 'user-1', 10000),
      "That code doesn't look right — please check it and try again.",
    );
  });

  it('empty subtotal → "Add something to your bag first."', async () => {
    const svc = makeService(couponRow());
    await expectBadRequest(
      svc.validateCoupon('WELCOME10', 'user-1', 0),
      'Add something to your bag first.',
    );
  });

  it('past endsAt → "This code has expired."', async () => {
    const svc = makeService(
      couponRow({ endsAt: new Date(Date.now() - 60_000) }),
    );
    await expectBadRequest(
      svc.validateCoupon('WELCOME10', 'user-1', 10000),
      'This code has expired.',
    );
  });

  it('future startsAt → "This code has expired."', async () => {
    const svc = makeService(
      couponRow({ startsAt: new Date(Date.now() + 60_000) }),
    );
    await expectBadRequest(
      svc.validateCoupon('WELCOME10', 'user-1', 10000),
      'This code has expired.',
    );
  });

  it('maxUses reached → "This code has expired."', async () => {
    const svc = makeService(couponRow({ maxUses: 5, usedCount: 5 }));
    await expectBadRequest(
      svc.validateCoupon('WELCOME10', 'user-1', 10000),
      'This code has expired.',
    );
  });

  it('below minimum → frontend min-subtotal message (whole dollars)', async () => {
    const svc = makeService(
      couponRow({
        code: 'ATELIER15',
        percentOff: 15,
        minSubtotalCents: 30000,
      }),
    );
    await expectBadRequest(
      svc.validateCoupon('ATELIER15', 'user-1', 10000),
      'The code ATELIER15 needs a subtotal of at least $300. Add a little more to your bag to use it.',
    );
  });

  it('below minimum → fractional remaining keeps cents', async () => {
    const svc = makeService(
      couponRow({
        code: 'ATELIER15',
        percentOff: 15,
        minSubtotalCents: 30000,
      }),
    );
    await expectBadRequest(
      svc.validateCoupon('ATELIER15', 'user-1', 25550),
      'The code ATELIER15 needs a subtotal of at least $300. Add a little more to your bag to use it.',
    );
  });

  it('per-user limit reached → "You have already used this code."', async () => {
    const svc = makeService(couponRow({ perUserLimit: 1 }), 1);
    await expectBadRequest(
      svc.validateCoupon('WELCOME10', 'user-1', 10000),
      'You have already used this code.',
    );
  });

  it('valid WELCOME10: 10% discount, case-insensitive code', async () => {
    const svc = makeService(couponRow());
    const { coupon, discountCents } = await svc.validateCoupon(
      ' welcome10 ',
      'user-1',
      10000,
    );
    expect(coupon.code).toBe('WELCOME10');
    expect(discountCents).toBe(1000);
  });

  it('valid ATELIER15 at the VLR-2560 subtotal: 15% of 44500 = 6675', async () => {
    const svc = makeService(
      couponRow({
        code: 'ATELIER15',
        percentOff: 15,
        minSubtotalCents: 30000,
      }),
    );
    const { discountCents } = await svc.validateCoupon(
      'ATELIER15',
      'user-1',
      44500,
    );
    expect(discountCents).toBe(6675);
  });
});

describe('CouponsService redemption bookkeeping', () => {
  it('recordRedemption creates the row and increments usedCount', async () => {
    const svc = makeService(couponRow());
    const create = vi.fn(async () => ({}));
    const update = vi.fn(async () => ({}));
    const tx = {
      couponRedemption: { create },
      coupon: { update },
    };
    await svc.recordRedemption(
      tx as never,
      'coupon-1',
      'user-1',
      'order-1',
    );
    expect(create).toHaveBeenCalledWith({
      data: { couponId: 'coupon-1', userId: 'user-1', orderId: 'order-1' },
    });
    expect(update).toHaveBeenCalledWith({
      where: { id: 'coupon-1' },
      data: { usedCount: { increment: 1 } },
    });
  });

  it('rollbackRedemption deletes the row and decrements usedCount', async () => {
    const svc = makeService(couponRow());
    const del = vi.fn(async () => ({}));
    const update = vi.fn(async () => ({}));
    const tx = {
      couponRedemption: {
        findUnique: vi.fn(async () => ({
          id: 'red-1',
          couponId: 'coupon-1',
          userId: 'user-1',
          orderId: 'order-1',
        })),
        delete: del,
      },
      coupon: { update },
    };
    await svc.rollbackRedemption(tx as never, 'order-1');
    expect(del).toHaveBeenCalledWith({ where: { orderId: 'order-1' } });
    expect(update).toHaveBeenCalledWith({
      where: { id: 'coupon-1' },
      data: { usedCount: { decrement: 1 } },
    });
  });

  it('rollbackRedemption is a no-op when the order has no redemption', async () => {
    const svc = makeService(couponRow());
    const del = vi.fn(async () => ({}));
    const update = vi.fn(async () => ({}));
    const tx = {
      couponRedemption: {
        findUnique: vi.fn(async () => null),
        delete: del,
      },
      coupon: { update },
    };
    await svc.rollbackRedemption(tx as never, 'order-1');
    expect(del).not.toHaveBeenCalled();
    expect(update).not.toHaveBeenCalled();
  });
});
