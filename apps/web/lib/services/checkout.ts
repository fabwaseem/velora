import { PROMO_CODES } from "../data/content";
import type { Order, PromoCode } from "../data/types";
import { formatPrice } from "../format";
import type { CartLine } from "../store/use-store";
import { ApiError, apiFetch, apiMode } from "./api-client";
import { apiOrderToWeb, type ApiOrder } from "./api-mappers";
import { syncServerCart } from "./cart";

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

/* ============================ API-mode checkout ============================
 * Everything below only runs when NEXT_PUBLIC_API_URL is set. The mock
 * helpers above (validatePromo / shippingFor / calcTotals) are unchanged
 * and remain the totals engine for the cart + checkout UI in BOTH modes —
 * the API recomputes authoritative totals server-side at checkout.
 */

export interface ApiShippingMethod {
  id: string;
  code: string;
  name: string;
  priceCents: number;
  etaText: string;
  zone?: string;
}

/** GET /checkout/shipping-methods (API mode); mock methods otherwise. */
export async function fetchShippingMethods(): Promise<ApiShippingMethod[]> {
  if (apiMode) {
    return apiFetch<ApiShippingMethod[]>("/checkout/shipping-methods");
  }
  return [
    { id: "mock-standard", code: "standard", name: "Standard", priceCents: 1200, etaText: "5–7 working days" },
    { id: "mock-express", code: "express", name: "Express", priceCents: 2400, etaText: "2–3 working days" },
  ];
}

export interface ApiCheckoutInput {
  /** Local cart lines — mirrored to the server cart before checkout. */
  lines: CartLine[];
  promoCode?: string;
  shippingAddress: {
    fullName: string;
    line1: string;
    line2?: string;
    city: string;
    state: string;
    zip: string;
    country: string;
    phone: string;
  };
  shippingMethodCode: string;
  /** Raw card number as entered; converted to a `tok_<digits>` token. */
  cardNumber: string;
  /** Payment method chosen at checkout (default 'card'). */
  paymentMethod?: "card" | "bank" | "cod";
  /** Bank-transfer reference supplied by the customer. */
  paymentReference?: string;
  /** True when the store has a signed-in user (a session exists). */
  signedIn: boolean;
}

/**
 * Place an order against the API.
 *
 * Flow: require a session → mirror the local cart onto the server cart
 * (the API checks out the *server* cart and reads the coupon from it) →
 * POST /checkout with an Idempotency-Key and a `tok_<digits>` payment
 * token derived from the entered card number (the mock provider maps
 * 4242→success, 0002→decline, 9995→insufficient funds).
 *
 * The Idempotency-Key is generated once per call: a fresh attempt gets a
 * fresh key, while the checkout UI's disabled-while-placing button covers
 * double submits. On any error (including a 402 decline) this throws an
 * ApiError carrying the API's message and the caller's cart is untouched.
 */
export async function placeApiOrder(input: ApiCheckoutInput): Promise<Order> {
  if (!apiMode) {
    throw new ApiError(0, "API checkout is not available in mock mode.");
  }
  if (!input.signedIn) {
    throw new ApiError(401, "Please sign in to complete checkout.");
  }

  await syncServerCart(input.lines, input.promoCode);

  const method = input.paymentMethod ?? "card";
  const digits = input.cardNumber.replace(/\D/g, "");
  const dto = await apiFetch<ApiOrder>("/checkout", {
    method: "POST",
    headers: { "Idempotency-Key": crypto.randomUUID() },
    body: {
      shippingAddress: input.shippingAddress,
      shippingMethodCode: input.shippingMethodCode,
      paymentMethod: method,
      ...(method === "card"
        ? { paymentMethodToken: `tok_${digits}` }
        : {}),
      ...(method === "bank" && input.paymentReference?.trim()
        ? { paymentReference: input.paymentReference.trim() }
        : {}),
    },
  });
  return apiOrderToWeb(dto);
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
