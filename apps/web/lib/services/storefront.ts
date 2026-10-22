/**
 * Storefront configuration + CMS client. These read the admin-managed,
 * database-backed settings/pages/sections from the API. Every function
 * returns null/[] when the API is not configured (mock mode) or the
 * request fails, and callers fall back to the built-in site content —
 * the storefront must never break because the CMS is unreachable.
 */
import { API_URL, apiMode } from "./api-client";

export interface PublicStoreSettings {
  storeName: string;
  domain: string;
  currency: string;
  contactEmail: string;
  contactPhone: string;
  address: string;
  taxRatePercent: number;
  freeShipThresholdCents: number;
  returnsWindowDays: number;
  announcementEnabled: boolean;
  announcements: string[];
  branding: { logoUrl?: string; faviconUrl?: string; tagline?: string };
  socialLinks: {
    instagram?: string;
    facebook?: string;
    twitter?: string;
    pinterest?: string;
    tiktok?: string;
    youtube?: string;
  };
  footerColumns: { title: string; links: { label: string; href: string }[] }[];
  seo: { title?: string; description?: string; ogImageUrl?: string };
}

export interface HomeSectionData {
  id: string;
  type: string;
  title?: string | null;
  config: Record<string, unknown>;
  sortOrder: number;
  enabled: boolean;
  updatedAt: string;
}

export interface PaymentMethodOption {
  kind: "card" | "bank" | "cod";
  label: string;
  description?: string;
  bank?: {
    bankName: string;
    accountTitle: string;
    accountNumber: string;
    iban: string;
    instructions: string;
    referenceHint: string;
    requireProof: boolean;
  };
  cod?: {
    feeCents: number;
    minOrderCents: number | null;
    maxOrderCents: number | null;
    note: string;
  };
}

async function getJson<T>(path: string, revalidate = 60): Promise<T | null> {
  if (!apiMode) return null;
  try {
    const res = await fetch(`${API_URL}/api/v1${path}`, {
      next: { revalidate },
      headers: { accept: "application/json" },
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

export function fetchStoreSettings(): Promise<PublicStoreSettings | null> {
  return getJson<PublicStoreSettings>("/storefront/settings");
}

export async function fetchHomeSections(): Promise<HomeSectionData[]> {
  const data = await getJson<HomeSectionData[]>("/storefront/home-sections");
  return Array.isArray(data) ? data : [];
}

export interface PublicShippingMethod {
  id: string;
  code: string;
  name: string;
  priceCents: number;
  etaText: string;
  zone?: string;
}

/**
 * Shipping methods for server-rendered pages (cached like the other
 * public storefront reads). Falls back to the same built-in methods the
 * checkout uses in mock mode when the API is unreachable, so policy
 * pages always show the methods the store actually offers.
 */
export async function fetchPublicShippingMethods(): Promise<
  PublicShippingMethod[]
> {
  const data = await getJson<PublicShippingMethod[]>(
    "/checkout/shipping-methods",
    60,
  );
  if (data && data.length > 0) return data;
  return [
    { id: "mock-standard", code: "standard", name: "Standard", priceCents: 1200, etaText: "5–7 working days" },
    { id: "mock-express", code: "express", name: "Express", priceCents: 2400, etaText: "2–3 working days" },
  ];
}

export async function fetchPaymentMethods(): Promise<PaymentMethodOption[]> {
  const data = await getJson<{ methods: PaymentMethodOption[] }>(
    "/checkout/payment-methods",
    0,
  );
  return data?.methods ?? [];
}
