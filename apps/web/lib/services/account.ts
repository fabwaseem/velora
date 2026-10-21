/**
 * Account service (API mode only): profile, saved addresses, wishlist and
 * notifications against the Nest API. In mock mode none of these are called —
 * the zustand store serves Phase 1 seed data exactly as before.
 */

import type { Address, MockUser } from "../data/types";
import { apiFetch } from "./api-client";
import {
  apiAddressToWeb,
  webAddressToApi,
  type ApiAddress,
} from "./api-mappers";

export interface ApiUserProfile {
  id: string;
  name: string;
  email: string;
  role?: string;
  tier?: string;
  memberSince?: string;
  createdAt?: string;
}

/** GET /account/me → the web user shape used by the store + account pages. */
export async function fetchProfile(): Promise<MockUser & { id: string }> {
  const profile = await apiFetch<ApiUserProfile>("/account/me");
  return {
    id: profile.id,
    name: profile.name,
    email: profile.email,
    // Phase 1 displays the raw value; the API value is an ISO timestamp.
    memberSince: profile.memberSince ?? profile.createdAt ?? "",
    tier: profile.tier ?? "Member",
  };
}

/* -------------------------------- Addresses -------------------------------- */

export async function fetchAddresses(): Promise<Address[]> {
  const rows = await apiFetch<ApiAddress[]>("/account/addresses");
  return rows.map(apiAddressToWeb);
}

export async function createApiAddress(address: Address): Promise<Address> {
  const row = await apiFetch<ApiAddress>("/account/addresses", {
    method: "POST",
    body: webAddressToApi(address),
  });
  return apiAddressToWeb(row);
}

export async function updateApiAddress(address: Address): Promise<Address> {
  const row = await apiFetch<ApiAddress>(
    `/account/addresses/${encodeURIComponent(address.id)}`,
    { method: "PATCH", body: webAddressToApi(address) },
  );
  return apiAddressToWeb(row);
}

export async function deleteApiAddress(id: string): Promise<void> {
  await apiFetch(`/account/addresses/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
}

export async function setDefaultApiAddress(id: string): Promise<Address[]> {
  await apiFetch(`/account/addresses/${encodeURIComponent(id)}/default`, {
    method: "POST",
  });
  return fetchAddresses();
}

/* --------------------------------- Wishlist -------------------------------- */

export interface ApiWishlistResponse {
  productSlugs: string[];
}

export async function fetchWishlistSlugs(): Promise<string[]> {
  const res = await apiFetch<ApiWishlistResponse>("/wishlist");
  return res.productSlugs ?? [];
}

export async function addWishlistSlug(productSlug: string): Promise<string[]> {
  const res = await apiFetch<ApiWishlistResponse>("/wishlist", {
    method: "POST",
    body: { productSlug },
  });
  return res.productSlugs ?? [];
}

export async function removeWishlistSlug(productSlug: string): Promise<string[]> {
  const res = await apiFetch<ApiWishlistResponse>(
    `/wishlist/${encodeURIComponent(productSlug)}`,
    { method: "DELETE" },
  );
  return res.productSlugs ?? [];
}
