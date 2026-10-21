/**
 * Admin API client — thin typed wrappers over `apiFetch` for the Nest
 * `/admin/*` surface. Every endpoint is protected server-side by
 * RolesGuard (@Roles('ADMIN')); the UI gating in the admin shell is a
 * convenience only, never the authorization boundary.
 *
 * Money is cents end-to-end (API contract); format with `formatCents`.
 */

import type {
  BrandDto,
  CategoryDto,
  CollectionDto,
  CustomerDto,
  OrderDto,
  ProductDetailDto,
  ProductListItemDto,
  ProductVariantDto,
  PromotionDto,
  ReviewDto,
} from "@repo/contracts";
import { apiFetch, ApiError, API_URL } from "./api-client";

export { ApiError };

/** Multipart upload (media library). apiFetch is JSON-only, so uploads
 *  post FormData directly with the session cookie. */
export async function adminUpload<T>(path: string, formData: FormData): Promise<T> {
  const res = await fetch(`${API_URL}/api/v1${path}`, {
    method: "POST",
    body: formData,
    credentials: "include",
  });
  const data: unknown = await res.json().catch(() => null);
  if (!res.ok) {
    const message =
      (data as { message?: string } | null)?.message ??
      `Upload failed (${res.status})`;
    throw new ApiError(res.status, message);
  }
  return data as T;
}

/* ───────────────────────────── Shared shapes ──────────────────────────── */

export interface ListResponse<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface ListQuery {
  page?: number;
  limit?: number;
  q?: string;
  search?: string;
  /** Orders/reviews: a status enum. Products: active | inactive | all. */
  status?: string;
  email?: string;
  from?: string;
  to?: string;
  threshold?: number;
}

function qs(query: object): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query as Record<string, unknown>)) {
    if (value !== undefined && value !== null && value !== "") {
      params.set(key, String(value));
    }
  }
  const out = params.toString();
  return out ? `?${out}` : "";
}

/* ─────────────────────────────── Dashboard ────────────────────────────── */

export interface AdminStats {
  revenueCents: number;
  ordersCount: number;
  customersCount: number;
  productsCount: number;
  ordersByStatus: Record<string, number>;
  lowStockCount: number;
  ordersToday: number;
  ordersTotal: number;
  customersTotal: number;
  averageOrderValueCents: number;
  pendingReviewsCount: number;
}

export interface RevenuePoint {
  date: string;
  revenueCents: number;
  ordersCount: number;
}

export interface RevenueReport {
  days: number;
  totalRevenueCents: number;
  ordersCount: number;
  averageOrderValueCents: number;
  series: RevenuePoint[];
}

export interface TopProduct {
  productSlug: string;
  name: string;
  image?: string;
  revenueCents: number;
  unitsSold: number;
  ordersCount?: number;
}

export const adminApi = {
  stats: () => apiFetch<AdminStats>("/admin/stats"),
  revenue: (days: number) =>
    apiFetch<RevenueReport>(`/admin/reports/revenue${qs({ days })}`),
  topProducts: (limit = 8) =>
    apiFetch<TopProduct[]>(`/admin/reports/top-products${qs({ limit })}`),

  /* ── Products ─────────────────────────────────────────────────────── */
  products: (query: ListQuery = {}) =>
    apiFetch<ListResponse<ProductListItemDto & { active?: boolean }>>(
      `/admin/products${qs(query)}`,
    ),
  product: (idOrSlug: string) =>
    apiFetch<ProductDetailDto & { active?: boolean }>(
      `/admin/products/${encodeURIComponent(idOrSlug)}`,
    ),
  createProduct: (body: Record<string, unknown>) =>
    apiFetch<ProductDetailDto>("/admin/products", { method: "POST", body }),
  updateProduct: (id: string, body: Record<string, unknown>) =>
    apiFetch<ProductDetailDto>(`/admin/products/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body,
    }),
  /** Soft delete: deactivates (hidden from store + default admin list). */
  deleteProduct: (id: string) =>
    apiFetch<unknown>(`/admin/products/${encodeURIComponent(id)}`, {
      method: "DELETE",
    }),
  /** Permanent delete — API requires the product to be inactive first. */
  deleteProductPermanent: (id: string) =>
    apiFetch<unknown>(
      `/admin/products/${encodeURIComponent(id)}?permanent=true`,
      { method: "DELETE" },
    ),
  addProductImage: (productId: string, body: { url: string; alt?: string }) =>
    apiFetch<unknown>(`/admin/products/${encodeURIComponent(productId)}/images`, {
      method: "POST",
      body,
    }),
  deleteProductImage: (productId: string, imageId: string) =>
    apiFetch<unknown>(
      `/admin/products/${encodeURIComponent(productId)}/images/${encodeURIComponent(imageId)}`,
      { method: "DELETE" },
    ),
  addVariant: (productId: string, body: Record<string, unknown>) =>
    apiFetch<ProductVariantDto>(
      `/admin/products/${encodeURIComponent(productId)}/variants`,
      { method: "POST", body },
    ),
  updateVariant: (
    productId: string,
    variantId: string,
    body: Record<string, unknown>,
  ) =>
    apiFetch<ProductVariantDto>(
      `/admin/products/${encodeURIComponent(productId)}/variants/${encodeURIComponent(variantId)}`,
      { method: "PATCH", body },
    ),
  deleteVariant: (productId: string, variantId: string) =>
    apiFetch<unknown>(
      `/admin/products/${encodeURIComponent(productId)}/variants/${encodeURIComponent(variantId)}`,
      { method: "DELETE" },
    ),

  /* ── Catalog ──────────────────────────────────────────────────────── */
  categories: () => apiFetch<CategoryDto[]>("/admin/categories"),
  createCategory: (body: Record<string, unknown>) =>
    apiFetch<CategoryDto>("/admin/categories", { method: "POST", body }),
  updateCategory: (id: string, body: Record<string, unknown>) =>
    apiFetch<CategoryDto>(`/admin/categories/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body,
    }),
  deleteCategory: (id: string) =>
    apiFetch<unknown>(`/admin/categories/${encodeURIComponent(id)}`, {
      method: "DELETE",
    }),
  collections: () => apiFetch<CollectionDto[]>("/admin/collections"),
  createCollection: (body: Record<string, unknown>) =>
    apiFetch<CollectionDto>("/admin/collections", { method: "POST", body }),
  updateCollection: (id: string, body: Record<string, unknown>) =>
    apiFetch<CollectionDto>(`/admin/collections/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body,
    }),
  deleteCollection: (id: string) =>
    apiFetch<unknown>(`/admin/collections/${encodeURIComponent(id)}`, {
      method: "DELETE",
    }),
  brands: () => apiFetch<BrandDto[]>("/admin/brands"),
  createBrand: (body: Record<string, unknown>) =>
    apiFetch<BrandDto>("/admin/brands", { method: "POST", body }),
  updateBrand: (id: string, body: Record<string, unknown>) =>
    apiFetch<BrandDto>(`/admin/brands/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body,
    }),
  deleteBrand: (id: string) =>
    apiFetch<unknown>(`/admin/brands/${encodeURIComponent(id)}`, {
      method: "DELETE",
    }),

  /* ── Inventory ────────────────────────────────────────────────────── */
  lowStock: (threshold = 5) =>
    apiFetch<{
      threshold: number;
      total: number;
      items: LowStockItem[];
    }>(`/admin/inventory/low-stock${qs({ threshold })}`),
  adjustInventory: (body: { variantId: string; delta: number; reason: string }) =>
    apiFetch<unknown>("/admin/inventory/adjust", { method: "POST", body }),

  /* ── Orders ───────────────────────────────────────────────────────── */
  orders: (query: ListQuery = {}) =>
    apiFetch<ListResponse<OrderDto>>(`/admin/orders${qs(query)}`),
  order: (orderNumber: string) =>
    apiFetch<OrderDto>(`/admin/orders/${encodeURIComponent(orderNumber)}`),
  transitionOrder: (
    orderNumber: string,
    body: { status: string; carrier?: string; trackingNo?: string; note?: string },
  ) =>
    apiFetch<OrderDto>(
      `/admin/orders/${encodeURIComponent(orderNumber)}/transition`,
      { method: "POST", body },
    ),
  completeReturn: (orderNumber: string) =>
    apiFetch<OrderDto>(
      `/admin/orders/${encodeURIComponent(orderNumber)}/complete-return`,
      { method: "POST", body: {} },
    ),
  refundOrder: (orderNumber: string, amountCents?: number) =>
    apiFetch<OrderDto>(
      `/admin/orders/${encodeURIComponent(orderNumber)}/refund`,
      { method: "POST", body: amountCents ? { amountCents } : {} },
    ),
  approvePayment: (orderNumber: string, note?: string) =>
    apiFetch<OrderDto>(
      `/admin/orders/${encodeURIComponent(orderNumber)}/payment/approve`,
      { method: "POST", body: note ? { note } : {} },
    ),
  rejectPayment: (orderNumber: string, note: string) =>
    apiFetch<OrderDto>(
      `/admin/orders/${encodeURIComponent(orderNumber)}/payment/reject`,
      { method: "POST", body: { note } },
    ),
  paymentProofUrl: (orderNumber: string) =>
    `${API_URL}/api/v1/admin/orders/${encodeURIComponent(orderNumber)}/payment-proof`,

  /* ── Customers ────────────────────────────────────────────────────── */
  customers: (query: ListQuery = {}) =>
    apiFetch<ListResponse<CustomerDto & { disabled?: boolean }>>(
      `/admin/customers${qs(query)}`,
    ),
  customer: (id: string) =>
    apiFetch<CustomerDto & { disabled?: boolean }>(
      `/admin/customers/${encodeURIComponent(id)}`,
    ),
  setCustomerRole: (id: string, role: "CUSTOMER" | "ADMIN") =>
    apiFetch<CustomerDto>(`/admin/customers/${encodeURIComponent(id)}/role`, {
      method: "POST",
      body: { role },
    }),
  setCustomerDisabled: (id: string, disabled: boolean) =>
    apiFetch<CustomerDto & { disabled?: boolean }>(
      `/admin/customers/${encodeURIComponent(id)}/disable`,
      { method: "POST", body: { disabled } },
    ),

  /* ── Promotions ───────────────────────────────────────────────────── */
  promotions: (query: ListQuery = {}) =>
    apiFetch<ListResponse<PromotionDto>>(`/admin/promotions${qs(query)}`),
  createPromotion: (body: Record<string, unknown>) =>
    apiFetch<PromotionDto>("/admin/promotions", { method: "POST", body }),
  updatePromotion: (id: string, body: Record<string, unknown>) =>
    apiFetch<PromotionDto>(`/admin/promotions/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body,
    }),
  deletePromotion: (id: string) =>
    apiFetch<unknown>(`/admin/promotions/${encodeURIComponent(id)}`, {
      method: "DELETE",
    }),
  setPromotionActive: (id: string, active: boolean) =>
    apiFetch<PromotionDto>(`/admin/promotions/${encodeURIComponent(id)}/active`, {
      method: "POST",
      body: { active },
    }),

  /* ── Reviews & returns ────────────────────────────────────────────── */
  reviews: (query: ListQuery = {}) =>
    apiFetch<ListResponse<ReviewDto>>(`/admin/reviews${qs(query)}`),
  approveReview: (id: string) =>
    apiFetch<ReviewDto>(`/admin/reviews/${encodeURIComponent(id)}/approve`, {
      method: "POST",
      body: {},
    }),
  rejectReview: (id: string) =>
    apiFetch<ReviewDto>(`/admin/reviews/${encodeURIComponent(id)}/reject`, {
      method: "POST",
      body: {},
    }),
  returns: (query: ListQuery = {}) =>
    apiFetch<ListResponse<ReturnRequestDto>>(`/admin/returns${qs(query)}`),

  /* ── Audit ────────────────────────────────────────────────────────── */
  auditLog: (query: ListQuery & { entity?: string } = {}) =>
    apiFetch<ListResponse<AuditLogItem>>(`/admin/audit-log${qs(query)}`),

  /* ── Store settings ───────────────────────────────────────────────── */
  settings: () => apiFetch<StoreSettings>("/admin/settings"),
  updateSettings: (patch: Partial<StoreSettings>) =>
    apiFetch<StoreSettings>("/admin/settings", {
      method: "PUT",
      body: patch,
    }),

  /* ── Shipping methods ─────────────────────────────────────────────── */
  shippingMethods: () =>
    apiFetch<ShippingMethodAdmin[]>("/admin/shipping-methods"),
  createShippingMethod: (body: Omit<ShippingMethodAdmin, "id">) =>
    apiFetch<ShippingMethodAdmin>("/admin/shipping-methods", {
      method: "POST",
      body,
    }),
  updateShippingMethod: (
    id: string,
    body: Partial<Omit<ShippingMethodAdmin, "id">>,
  ) =>
    apiFetch<ShippingMethodAdmin>(
      `/admin/shipping-methods/${encodeURIComponent(id)}`,
      { method: "PATCH", body },
    ),
  deleteShippingMethod: (id: string) =>
    apiFetch<{ ok: boolean }>(
      `/admin/shipping-methods/${encodeURIComponent(id)}`,
      { method: "DELETE" },
    ),

  /* ── Storefront CMS ───────────────────────────────────────────────── */
  contentPages: () => apiFetch<ContentPage[]>("/admin/content-pages"),
  upsertContentPage: (body: {
    slug: string;
    title: string;
    body: string;
    seoTitle?: string | null;
    seoDescription?: string | null;
    published: boolean;
  }) =>
    apiFetch<ContentPage>("/admin/content-pages", {
      method: "PUT",
      body,
    }),
  deleteContentPage: (slug: string) =>
    apiFetch<{ ok: boolean }>(
      `/admin/content-pages/${encodeURIComponent(slug)}`,
      { method: "DELETE" },
    ),
  homeSections: () => apiFetch<HomeSection[]>("/admin/home-sections"),
  createHomeSection: (body: {
    type: string;
    title?: string | null;
    config?: Record<string, unknown>;
    enabled?: boolean;
  }) =>
    apiFetch<HomeSection>("/admin/home-sections", {
      method: "POST",
      body,
    }),
  updateHomeSection: (
    id: string,
    body: {
      type: string;
      title?: string | null;
      config?: Record<string, unknown>;
      enabled?: boolean;
    },
  ) =>
    apiFetch<HomeSection>(`/admin/home-sections/${encodeURIComponent(id)}`, {
      method: "PUT",
      body,
    }),
  reorderHomeSections: (ids: string[]) =>
    apiFetch<HomeSection[]>("/admin/home-sections/reorder", {
      method: "PUT",
      body: { ids },
    }),
  deleteHomeSection: (id: string) =>
    apiFetch<{ ok: boolean }>(`/admin/home-sections/${encodeURIComponent(id)}`, {
      method: "DELETE",
    }),
  media: () => apiFetch<MediaItem[]>("/admin/media"),
  deleteMedia: (id: string) =>
    apiFetch<{ ok: boolean }>(`/admin/media/${encodeURIComponent(id)}`, {
      method: "DELETE",
    }),
};

export interface LowStockItem {
  variantId: string;
  productId: string;
  productName: string;
  productSlug: string;
  size: string;
  colorName: string;
  sku: string;
  stock: number;
}

export interface ReturnRequestDto {
  id: string;
  orderId: string;
  orderNumber: string;
  orderStatus: string;
  orderTotalCents: number;
  userId: string;
  customerName: string;
  customerEmail: string;
  reason: string;
  status: string;
  items: unknown;
  refundCents: number | null;
  createdAt: string;
  updatedAt: string;
}

export interface AuditLogItem {
  id: string;
  actorId: string | null;
  actorEmail: string | null;
  action: string;
  entity: string;
  entityId: string | null;
  meta: Record<string, unknown> | null;
  ip: string | null;
  createdAt: string;
}

/* ────────────────────────────── Formatting ────────────────────────────── */

const usd = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});

/** API amounts are cents; render as dollars. */
export function formatCents(cents: number): string {
  return usd.format(cents / 100);
}

export function formatDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString("en-US", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export function timeAgo(iso: string): string {
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return iso;
  const mins = Math.max(1, Math.round((Date.now() - then) / 60000));
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  if (days < 30) return `${days}d ago`;
  return formatDateTime(iso);
}

/** Order status state machine — mirrors ORDER_TRANSITIONS in the API. */
/* ── Storefront management (settings / CMS / payments) ─────────────── */

export interface StoreSettings {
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
  footerColumns: {
    title: string;
    links: { label: string; href: string }[];
  }[];
  seo: { title?: string; description?: string; ogImageUrl?: string };
  payments: {
    cardEnabled: boolean;
    bank: {
      enabled: boolean;
      bankName: string;
      accountTitle: string;
      accountNumber: string;
      iban: string;
      instructions: string;
      referenceHint: string;
      requireProof: boolean;
    };
    cod: {
      enabled: boolean;
      feeCents: number;
      minOrderCents: number | null;
      maxOrderCents: number | null;
      eligibleZones: string[];
      note: string;
    };
  };
  email: {
    fromName: string;
    fromEmail: string;
    adminNotifyEmail: string;
    notifyOnOrder: boolean;
    orderConfirmationSubject: string;
    paymentApprovedSubject: string;
    paymentRejectedSubject: string;
  };
  updatedAt: string;
}

export interface ShippingMethodAdmin {
  id: string;
  code: string;
  name: string;
  priceCents: number;
  etaText: string;
  zone: string;
  active: boolean;
}

export interface ContentPage {
  id: string;
  slug: string;
  title: string;
  body: string;
  seoTitle?: string | null;
  seoDescription?: string | null;
  published: boolean;
  updatedAt: string;
}

export interface HomeSection {
  id: string;
  type: string;
  title?: string | null;
  config: Record<string, unknown>;
  sortOrder: number;
  enabled: boolean;
  updatedAt: string;
}

export interface MediaItem {
  id: string;
  url: string;
  name: string;
  mimeType: string;
  sizeBytes: number;
  createdAt: string;
}

export const ORDER_TRANSITIONS: Record<string, string[]> = {
  PENDING_PAYMENT: ["PAID", "CANCELLED"],
  PAID: ["PROCESSING", "CANCELLED"],
  PROCESSING: ["SHIPPED", "CANCELLED"],
  SHIPPED: ["OUT_FOR_DELIVERY", "RETURN_REQUESTED"],
  OUT_FOR_DELIVERY: ["DELIVERED", "RETURN_REQUESTED"],
  DELIVERED: ["RETURN_REQUESTED"],
  RETURN_REQUESTED: ["RETURNED", "DELIVERED"],
  RETURNED: ["REFUNDED"],
  CANCELLED: [],
  REFUNDED: [],
};

export function statusLabel(status: string): string {
  return status
    .toLowerCase()
    .split("_")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}
