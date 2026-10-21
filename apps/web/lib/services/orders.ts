/**
 * Orders service (API mode only). In mock mode the account + tracking pages
 * read the zustand store's seed orders exactly as in Phase 1; in API mode
 * the store hydrates its `orders` from `fetchOrders()` after sign-in and
 * after checkout, so those same pages keep working unchanged.
 */

import type { Order } from "../data/types";
import { apiFetch } from "./api-client";
import { apiOrderToWeb, type ApiOrder } from "./api-mappers";

interface ApiOrderList {
  items: ApiOrder[];
  total: number;
  page: number;
  pageSize: number;
}

/** GET /orders for the signed-in user, newest first. */
export async function fetchOrders(): Promise<Order[]> {
  const res = await apiFetch<ApiOrderList>("/orders?page=1&pageSize=100");
  return (res.items ?? []).map(apiOrderToWeb);
}

/** GET /orders/:orderNumber for the signed-in user. */
export async function fetchOrder(orderNumber: string): Promise<Order> {
  const dto = await apiFetch<ApiOrder>(
    `/orders/${encodeURIComponent(orderNumber)}`,
  );
  return apiOrderToWeb(dto);
}

/** POST /orders/:orderNumber/cancel */
export async function cancelOrder(orderNumber: string): Promise<Order> {
  const dto = await apiFetch<ApiOrder>(
    `/orders/${encodeURIComponent(orderNumber)}/cancel`,
    { method: "POST" },
  );
  return apiOrderToWeb(dto);
}

/**
 * Public guest tracking lookup: GET /orders/track/:orderNumber?email=
 * (the API only answers when the email matches the order's email).
 */
export async function trackOrder(
  orderNumber: string,
  email: string,
): Promise<Order> {
  const dto = await apiFetch<ApiOrder>(
    `/orders/track/${encodeURIComponent(orderNumber)}?email=${encodeURIComponent(email)}`,
  );
  return apiOrderToWeb(dto);
}
