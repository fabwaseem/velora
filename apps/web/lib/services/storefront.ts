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

export interface ContentPageData {
  id: string;
  slug: string;
  title: string;
  body: string;
  seoTitle?: string | null;
  seoDescription?: string | null;
  published: boolean;
  updatedAt: string;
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

export async function fetchContentPage(
  slug: string,
): Promise<ContentPageData | null> {
  return getJson<ContentPageData>(`/storefront/pages/${slug}`);
}

export async function fetchHomeSections(): Promise<HomeSectionData[]> {
  const data = await getJson<HomeSectionData[]>("/storefront/home-sections");
  return Array.isArray(data) ? data : [];
}

export async function fetchPaymentMethods(): Promise<PaymentMethodOption[]> {
  const data = await getJson<{ methods: PaymentMethodOption[] }>(
    "/checkout/payment-methods",
    0,
  );
  return data?.methods ?? [];
}
