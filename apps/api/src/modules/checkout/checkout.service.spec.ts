import { BadRequestException } from '@nestjs/common';

import { CheckoutService, computeTotalsFallback } from './checkout.service.js';
import type { AuthUser } from '../orders/orders.service.js';

const user: AuthUser = { id: 'user_1', email: 'buyer@example.com', role: 'CUSTOMER' };

function makeService(cart: unknown) {
  const prisma = {
    order: { findUnique: vi.fn(async () => null) },
    cart: { findUnique: vi.fn(async () => cart) },
    shippingMethod: {
      findMany: vi.fn(async () => []),
      findUnique: vi.fn(async ({ where }: { where: { code: string } }) =>
        where.code === 'standard' || where.code === 'express'
          ? {
              id: 'sm_1',
              code: where.code,
              name: 'Standard',
              priceCents: 1200,
              etaText: '3-5 business days',
              zone: 'Nationwide',
              active: true,
            }
          : null,
      ),
    },
    $transaction: vi.fn(async () => undefined),
  };
  const payments = {
    activeProvider: {
      name: 'mock',
      createIntent: vi.fn(async () => ({
        providerIntentId: 'mock_pi_x',
        status: 'requires_confirmation' as const,
      })),
    },
    processEvent: vi.fn(async () => ({ received: true as const })),
  };
  const service = new CheckoutService(
    prisma as never,
    payments as never,
    undefined,
    undefined,
    undefined,
  );
  return { service, prisma, payments };
}

const body = {
  shippingAddress: {
    fullName: 'Test Buyer',
    line1: '1 Main St',
    city: 'Lahore',
    state: 'Punjab',
    zip: '54000',
    country: 'PK',
    phone: '+920000000000',
  },
  shippingMethodCode: 'standard' as const,
  paymentMethodToken: 'tok_success',
};

describe('CheckoutService guards', () => {
  it("rejects a missing Idempotency-Key with the exact message", async () => {
    const { service } = makeService(null);
    await expect(service.checkout(user, undefined, body)).rejects.toMatchObject({
      response: { message: 'Idempotency-Key header is required' },
    });
    await expect(service.checkout(user, '  ', body)).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  it("rejects an empty bag with 'Your bag is empty.'", async () => {
    const { service } = makeService(null);
    await expect(service.checkout(user, 'key-1', body)).rejects.toMatchObject({
      response: { message: 'Your bag is empty.' },
    });

    const { service: service2 } = makeService({ id: 'cart_1', items: [], couponId: null });
    await expect(service2.checkout(user, 'key-2', body)).rejects.toMatchObject({
      response: { message: 'Your bag is empty.' },
    });
  });

  it('rejects an invalid shipping method and a missing payment token', async () => {
    const { service } = makeService(null);
    await expect(
      service.checkout(user, 'k', { ...body, shippingMethodCode: 'overnight' as never }),
    ).rejects.toBeInstanceOf(BadRequestException);
    await expect(
      service.checkout(user, 'k', { ...body, paymentMethodToken: '' }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});

describe('CheckoutService payment methods (settings-driven)', () => {
  const settingsWith = (payments: unknown) => ({
    getSettings: vi.fn(async () => ({
      currency: 'USD',
      freeShipThresholdCents: 25000,
      taxRatePercent: 8,
      payments,
    })),
  });
  const cartWithItem = {
    id: 'cart_1',
    couponId: null,
    coupon: null,
    items: [
      {
        id: 'ci_1',
        qty: 1,
        variantId: 'v_1',
        variant: {
          id: 'v_1',
          priceCents: null,
          size: 'M',
          colorName: 'Black',
          product: {
            id: 'p_1',
            slug: 'coat',
            name: 'Coat',
            priceCents: 5000,
            images: [],
          },
        },
      },
    ],
  };

  it('rejects bank transfer when the admin has it disabled', async () => {
    const { service } = makeService(null);
    (service as unknown as { settings: unknown }).settings = settingsWith({
      cardEnabled: true,
      bank: { enabled: false },
      cod: { enabled: true, feeCents: 0, eligibleZones: [] },
    });
    await expect(
      service.checkout(user, 'k', { ...body, paymentMethod: 'bank' }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('rejects COD below the configured minimum order value', async () => {
    const { service } = makeService(cartWithItem);
    (service as unknown as { settings: unknown }).settings = settingsWith({
      cardEnabled: true,
      bank: { enabled: false },
      cod: {
        enabled: true,
        feeCents: 0,
        minOrderCents: 10000,
        maxOrderCents: null,
        eligibleZones: [],
      },
    });
    await expect(
      service.checkout(user, 'k', { ...body, paymentMethod: 'cod' }),
    ).rejects.toMatchObject({
      response: {
        message: expect.stringContaining('Cash on Delivery is available'),
      },
    });
  });

  it('does not require a payment token for bank or COD orders', async () => {
    const { service } = makeService(null);
    (service as unknown as { settings: unknown }).settings = settingsWith({
      cardEnabled: true,
      bank: { enabled: true },
      cod: { enabled: true, feeCents: 0, eligibleZones: [] },
    });
    // Empty bag is reached only after the token guard — proving bank/COD
    // skip the card-token requirement.
    await expect(
      service.checkout(user, 'k', {
        ...body,
        paymentMethod: 'bank',
        paymentMethodToken: undefined,
      }),
    ).rejects.toMatchObject({ response: { message: 'Your bag is empty.' } });
  });
});

describe('computeTotalsFallback (documented pricing rules)', () => {
  it('charges standard shipping below the free-shipping threshold', () => {
    expect(
      computeTotalsFallback({ subtotalCents: 10_000, discountCents: 0, shippingMethodCode: 'standard' }),
    ).toEqual({
      subtotalCents: 10_000,
      discountCents: 0,
      shippingCents: 1200,
      taxCents: 800,
      codFeeCents: 0,
      totalCents: 12_000,
    });
  });

  it('ships free at/above 25000 after discount and charges express 2400 below it', () => {
    expect(
      computeTotalsFallback({ subtotalCents: 30_000, discountCents: 5_000, shippingMethodCode: 'express' })
        .shippingCents,
    ).toBe(0);
    expect(
      computeTotalsFallback({ subtotalCents: 10_000, discountCents: 0, shippingMethodCode: 'express' })
        .shippingCents,
    ).toBe(2400);
  });

  it('taxes 8% of the after-discount amount and zeroes shipping for a zero subtotal', () => {
    const totals = computeTotalsFallback({
      subtotalCents: 20_000,
      discountCents: 5_000,
      shippingMethodCode: 'standard',
    });
    expect(totals.taxCents).toBe(1200);
    expect(
      computeTotalsFallback({ subtotalCents: 0, discountCents: 0, shippingMethodCode: 'standard' }),
    ).toEqual({
      subtotalCents: 0,
      discountCents: 0,
      shippingCents: 0,
      taxCents: 0,
      codFeeCents: 0,
      totalCents: 0,
    });
  });
});
