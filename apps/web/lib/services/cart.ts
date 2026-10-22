/**
 * Server cart service (API mode only).
 *
 * The Phase 1 store keeps the cart in zustand and that remains the UI's
 * source of truth in both modes. In API mode this module mirrors the local
 * cart to the Nest API at the two moments the server needs it: sign-in
 * (guest-cart merge + hydration) and checkout (the API places orders from
 * the *server* cart, and reads the applied coupon from it too).
 */

import type { CartLine } from "../store/use-store";
import { apiFetch } from "./api-client";
import { apiCartToWebLines, type ApiCart } from "./api-mappers";

/**
 * Read-only union of the server cart and the local cart, keyed by line
 * key: server lines win on fields, quantities take the max of the two
 * (equal when the local cart truly mirrors the server), and local-only
 * lines are kept. Used on passive session restore so a stale or empty
 * server cart can never silently wipe items the shopper just added
 * locally — the failure mode this replaces was a straight
 * `set({ cart: serverLines })` overwrite.
 */
export function unionCartLines(
  serverLines: CartLine[],
  localLines: CartLine[],
): CartLine[] {
  const byKey = new Map<string, CartLine>();
  for (const line of serverLines) byKey.set(line.key, line);
  for (const line of localLines) {
    const existing = byKey.get(line.key);
    if (existing) {
      if (line.qty > existing.qty) {
        byKey.set(line.key, { ...existing, qty: line.qty });
      }
    } else {
      byKey.set(line.key, line);
    }
  }
  return Array.from(byKey.values());
}

/** GET /cart → web cart lines. Requires a session. */
export async function fetchServerCart(): Promise<CartLine[]> {
  const cart = await apiFetch<ApiCart>("/cart");
  return apiCartToWebLines(cart);
}

/**
 * POST /cart/merge with the local (guest) lines, then return the merged
 * server cart as web lines. Used right after sign-in/sign-up.
 */
export async function mergeGuestCart(lines: CartLine[]): Promise<CartLine[]> {
  if (lines.length === 0) return fetchServerCart();
  const cart = await apiFetch<ApiCart>("/cart/merge", {
    method: "POST",
    body: {
      lines: lines.map((l) => ({
        productSlug: l.slug,
        size: l.size,
        colorName: l.color,
        qty: l.qty,
      })),
    },
  });
  return apiCartToWebLines(cart);
}

/**
 * Make the server cart exactly match the local cart: delete every server
 * line, re-merge the local lines, and (re)apply the promo code so the
 * checkout totals the API computes include the same discount the UI shows.
 * Called immediately before POST /checkout.
 */
export async function syncServerCart(
  lines: CartLine[],
  promoCode?: string,
): Promise<void> {
  const current = await apiFetch<ApiCart>("/cart");
  for (const item of current.items) {
    await apiFetch(`/cart/items/${encodeURIComponent(item.id)}`, {
      method: "DELETE",
    });
  }
  if (lines.length > 0) {
    await apiFetch<ApiCart>("/cart/merge", {
      method: "POST",
      body: {
        lines: lines.map((l) => ({
          productSlug: l.slug,
          size: l.size,
          colorName: l.color,
          qty: l.qty,
        })),
      },
    });
  }
  if (promoCode) {
    await apiFetch("/cart/coupon", {
      method: "POST",
      body: { code: promoCode },
    });
  }
}
