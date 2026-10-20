import { PROMO_CODES } from "../data/content";
import type { PromoCode } from "../data/types";
import { formatPrice } from "../format";

export const FREE_SHIPPING_THRESHOLD = 250;
export const TAX_RATE = 0.08;

const round2 = (n: number) => Math.round(n * 100) / 100;

export function validatePromo(
  code: string,
  subtotal: number,
): { ok: true; promo: PromoCode; discount: number } | { ok: false; message: string } {
  const normalized = code.trim().toUpperCase();
  const promo = PROMO_CODES.find((p) => p.code === normalized);
  if (!promo) {
    return { ok: false, message: "That code doesn't look right — please check it and try again." };
  }
  if (subtotal < promo.minSubtotal) {
    return {
      ok: false,
      message: `The code ${promo.code} needs a subtotal of at least ${formatPrice(promo.minSubtotal)}. Add a little more to your bag to use it.`,
    };
  }
  return { ok: true, promo, discount: round2((subtotal * promo.percentOff) / 100) };
}

export function shippingFor(amountAfterDiscount: number): number {
  return amountAfterDiscount >= FREE_SHIPPING_THRESHOLD ? 0 : 12;
}

export function calcTotals(
  subtotal: number,
  promo: PromoCode | null,
): { discount: number; shipping: number; tax: number; total: number } {
  const discount =
    promo && subtotal >= promo.minSubtotal ? round2((subtotal * promo.percentOff) / 100) : 0;
  const afterDiscount = round2(subtotal - discount);
  const shipping = subtotal === 0 ? 0 : shippingFor(afterDiscount);
  const tax = round2(afterDiscount * TAX_RATE);
  const total = round2(afterDiscount + shipping + tax);
  return { discount, shipping, tax, total };
}
