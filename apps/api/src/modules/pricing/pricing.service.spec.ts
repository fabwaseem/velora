import { describe, expect, it } from 'vitest';
import { discountFor, PricingService } from './pricing.service.js';

const pricing = new PricingService();

describe('PricingService.computeTotals — parity with the frontend', () => {
  it('(a) seed order VLR-2560: subtotal 44500 + ATELIER15', () => {
    const discountCents = discountFor(44500, 15);
    expect(discountCents).toBe(6675);
    expect(
      pricing.computeTotals({
        subtotalCents: 44500,
        discountCents,
        shippingMethodCode: 'standard',
      }),
    ).toEqual({
      subtotalCents: 44500,
      discountCents: 6675,
      shippingCents: 0,
      taxCents: 3026,
      totalCents: 40851,
    });
  });

  it('(b) subtotal 10000 + WELCOME10, standard shipping', () => {
    const discountCents = discountFor(10000, 10);
    expect(discountCents).toBe(1000);
    expect(
      pricing.computeTotals({
        subtotalCents: 10000,
        discountCents,
        shippingMethodCode: 'standard',
      }),
    ).toEqual({
      subtotalCents: 10000,
      discountCents: 1000,
      shippingCents: 1200,
      taxCents: 720,
      totalCents: 10920,
    });
  });

  it('(c) express: subtotal 10000, no coupon', () => {
    expect(
      pricing.computeTotals({
        subtotalCents: 10000,
        discountCents: 0,
        shippingMethodCode: 'express',
      }),
    ).toEqual({
      subtotalCents: 10000,
      discountCents: 0,
      shippingCents: 2400,
      taxCents: 800,
      totalCents: 13200,
    });
  });

  it('(d) free-shipping boundary at afterDiscount 25000', () => {
    // Exactly at the threshold → free.
    expect(
      pricing.computeTotals({
        subtotalCents: 25000,
        discountCents: 0,
        shippingMethodCode: 'standard',
      }).shippingCents,
    ).toBe(0);
    // One cent below → standard shipping applies.
    expect(
      pricing.computeTotals({
        subtotalCents: 24999,
        discountCents: 0,
        shippingMethodCode: 'standard',
      }).shippingCents,
    ).toBe(1200);
    // Discount can pull the after-discount amount back under the threshold.
    expect(
      pricing.computeTotals({
        subtotalCents: 26000,
        discountCents: 1001,
        shippingMethodCode: 'express',
      }).shippingCents,
    ).toBe(2400);
  });

  it('(e) subtotal 0 → everything 0', () => {
    expect(
      pricing.computeTotals({
        subtotalCents: 0,
        discountCents: 0,
        shippingMethodCode: 'express',
      }),
    ).toEqual({
      subtotalCents: 0,
      discountCents: 0,
      shippingCents: 0,
      taxCents: 0,
      totalCents: 0,
    });
  });

  it('defaults to standard shipping and no discount', () => {
    expect(pricing.computeTotals({ subtotalCents: 10000 })).toEqual({
      subtotalCents: 10000,
      discountCents: 0,
      shippingCents: 1200,
      taxCents: 800,
      totalCents: 12000,
    });
  });

  it('clamps a discount larger than the subtotal', () => {
    const totals = pricing.computeTotals({
      subtotalCents: 5000,
      discountCents: 99999,
      shippingMethodCode: 'standard',
    });
    expect(totals.discountCents).toBe(5000);
    expect(totals.taxCents).toBe(0);
    expect(totals.totalCents).toBe(1200);
  });
});
