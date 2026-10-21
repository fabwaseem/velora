/**
 * Mappers between the Phase 2 API DTOs (cents-based, `@repo/contracts`
 * shapes — mirrored structurally here so the web bundle never needs the
 * contracts source) and the web app's Phase 1 types (dollars-based, in
 * `lib/data/types.ts`).
 *
 * Only used in API mode; mock mode never touches this module's output.
 */

import { CATEGORIES } from "../data/categories";
import { COLLECTIONS } from "../data/collections";
import type {
  Address,
  BadgeKind,
  Category,
  CategorySlug,
  Collection,
  Order,
  OrderStatus,
  Product,
  Review,
} from "../data/types";
import type { CartLine } from "../store/use-store";

/* ------------------------------ API DTO shapes ----------------------------- */

export interface ApiColorSwatch {
  name: string;
  hex: string;
}

export interface ApiProductImage {
  url: string;
  alt?: string;
}

export interface ApiProductVariant {
  id: string;
  size: string;
  colorName: string;
  colorHex: string;
  sku: string;
  priceCents: number;
  compareAtPriceCents?: number;
  stock: number;
  inStock: boolean;
}

export interface ApiProductListItem {
  id: string;
  slug: string;
  name: string;
  brandLine: string;
  priceCents: number;
  compareAtPriceCents?: number;
  colors: ApiColorSwatch[];
  sizes: string[];
  categorySlug: string;
  collectionSlugs: string[];
  ratingAvg: number;
  ratingCount: number;
  soldCount: number;
  badges: string[];
  inStock: boolean;
  isNew: boolean;
  createdAt: string;
  images: ApiProductImage[];
}

export interface ApiProductDetail extends ApiProductListItem {
  description: string;
  details: string[];
  fabric?: string;
  variants: ApiProductVariant[];
}

export interface ApiCategory {
  id: string;
  slug: string;
  name: string;
  description?: string;
  image?: string;
  productCount?: number;
}

export interface ApiCollection {
  id: string;
  slug: string;
  name: string;
  description?: string;
  image?: string;
  productCount?: number;
}

export interface ApiListResponse<T> {
  items: T[];
  total?: number;
  pagination?: { page: number; pageSize: number; total: number; totalPages: number };
}

export interface ApiReview {
  id: string;
  productSlug: string;
  authorName: string;
  rating: number;
  title: string;
  body: string;
  verified?: boolean;
  helpfulCount?: number;
  createdAt: string;
}

export interface ApiAddress {
  id: string;
  label: string;
  fullName: string;
  line1: string;
  line2?: string;
  city: string;
  state: string;
  zip: string;
  country: string;
  phone: string;
  isDefault: boolean;
}

export interface ApiCartItem {
  id: string;
  variantId: string;
  productSlug: string;
  name: string;
  brandLine: string;
  image: string;
  size: string;
  colorName: string;
  priceCents: number;
  compareAtPriceCents?: number;
  qty: number;
}

export interface ApiCart {
  id: string;
  items: ApiCartItem[];
}

export type ApiOrderStatus =
  | "PENDING_PAYMENT"
  | "PAID"
  | "PROCESSING"
  | "SHIPPED"
  | "OUT_FOR_DELIVERY"
  | "DELIVERED"
  | "CANCELLED"
  | "RETURN_REQUESTED"
  | "RETURNED"
  | "REFUNDED";

export interface ApiOrderItem {
  productSlug: string;
  variantId: string;
  name: string;
  image: string;
  size: string;
  colorName: string;
  qty: number;
  priceCents: number;
}

export interface ApiOrder {
  id: string;
  orderNumber: string;
  email: string;
  status: ApiOrderStatus;
  items: ApiOrderItem[];
  totals: {
    subtotalCents: number;
    discountCents: number;
    shippingCents: number;
    taxCents: number;
    totalCents: number;
    couponCode?: string;
  };
  address: {
    fullName: string;
    line1: string;
    line2?: string;
    city: string;
    state: string;
    zip: string;
    country: string;
    phone: string;
  };
  promoCode?: string;
  carrier?: string;
  trackingNo?: string;
  createdAt: string;
}

/* --------------------------------- Helpers -------------------------------- */

const cents = (n: number): number => Math.round(n) / 100;

const BADGE_KINDS: BadgeKind[] = ["new", "bestseller", "limited", "back-in-stock"];

/* --------------------------------- Products -------------------------------- */

export function apiProductToWeb(dto: ApiProductListItem | ApiProductDetail): Product {
  const detail = dto as Partial<ApiProductDetail>;
  const product: Product = {
    // The web catalogue keys everything by slug; the API id is a cuid that
    // no Phase 1 component reads, so per the Phase 2 spec `id` mirrors slug.
    id: dto.slug,
    slug: dto.slug,
    name: dto.name,
    brandLine: dto.brandLine,
    price: cents(dto.priceCents),
    colors: dto.colors.map((c) => ({ name: c.name, hex: c.hex })),
    sizes: [...dto.sizes],
    category: dto.categorySlug as CategorySlug,
    collectionSlugs: [...dto.collectionSlugs],
    rating: dto.ratingAvg,
    reviewCount: dto.ratingCount,
    soldCount: dto.soldCount,
    badges: dto.badges.filter((b): b is BadgeKind =>
      BADGE_KINDS.includes(b as BadgeKind),
    ),
    inStock: dto.inStock,
    isNew: dto.isNew,
    createdAt: dto.createdAt,
    description: detail.description ?? "",
    details: detail.details ?? [],
    images: dto.images.map((img) => ({ src: img.url, alt: img.alt ?? dto.name })),
  };
  if (dto.compareAtPriceCents !== undefined) {
    product.compareAtPrice = cents(dto.compareAtPriceCents);
  }
  if (detail.fabric !== undefined) product.fabric = detail.fabric;
  if (detail.variants !== undefined) {
    product.variants = detail.variants.map((v) => ({
      size: v.size,
      colorName: v.colorName,
      stock: v.stock,
    }));
  }
  return product;
}

/* ---------------------------- Categories/collections ----------------------- */

/**
 * The API category/collection DTOs carry only name/description/image, while
 * the web types also need tagline/editorial/season. When the slug matches a
 * Phase 1 mock entry we borrow that editorial copy (the API seed uses the
 * same slugs); otherwise we fall back to the API description.
 */
export function apiCategoryToWeb(dto: ApiCategory): Category {
  const mock = CATEGORIES.find((c) => c.slug === dto.slug);
  return {
    slug: dto.slug as CategorySlug,
    name: dto.name,
    tagline: mock?.tagline ?? dto.description ?? "",
    description: dto.description ?? mock?.description ?? "",
    editorial: mock?.editorial ?? dto.description ?? "",
    image: dto.image ?? mock?.image ?? "",
  };
}

export function apiCollectionToWeb(dto: ApiCollection): Collection {
  const mock = COLLECTIONS.find((c) => c.slug === dto.slug);
  return {
    slug: dto.slug,
    name: dto.name,
    tagline: mock?.tagline ?? dto.description ?? "",
    description: dto.description ?? mock?.description ?? "",
    season: mock?.season ?? "",
    image: dto.image ?? mock?.image ?? "",
  };
}

/* --------------------------------- Reviews --------------------------------- */

export function apiReviewToWeb(dto: ApiReview): Review {
  return {
    id: dto.id,
    productSlug: dto.productSlug,
    author: dto.authorName,
    rating: dto.rating,
    date: dto.createdAt,
    title: dto.title,
    body: dto.body,
    helpful: dto.helpfulCount ?? 0,
    verified: dto.verified ?? false,
  };
}

/* --------------------------------- Addresses ------------------------------- */

export function apiAddressToWeb(dto: ApiAddress): Address {
  const address: Address = {
    id: dto.id,
    label: dto.label,
    fullName: dto.fullName,
    line1: dto.line1,
    city: dto.city,
    state: dto.state,
    zip: dto.zip,
    country: dto.country,
    phone: dto.phone,
  };
  if (dto.line2 !== undefined) address.line2 = dto.line2;
  if (dto.isDefault) address.isDefault = true;
  return address;
}

/** Web Address → API create/update payload (drops the local `id`). */
export function webAddressToApi(a: Address): Omit<ApiAddress, "id"> {
  const out: Omit<ApiAddress, "id"> = {
    label: a.label,
    fullName: a.fullName,
    line1: a.line1,
    city: a.city,
    state: a.state,
    zip: a.zip,
    country: a.country,
    phone: a.phone,
    isDefault: a.isDefault ?? false,
  };
  if (a.line2) out.line2 = a.line2;
  return out;
}

/* ----------------------------------- Cart ---------------------------------- */

export function apiCartItemToWebLine(dto: ApiCartItem): CartLine {
  const line: CartLine = {
    key: `${dto.productSlug}__${dto.size}__${dto.colorName}`,
    slug: dto.productSlug,
    name: dto.name,
    brandLine: dto.brandLine,
    image: dto.image,
    price: cents(dto.priceCents),
    size: dto.size,
    color: dto.colorName,
    qty: dto.qty,
  };
  if (dto.compareAtPriceCents !== undefined) {
    line.compareAtPrice = cents(dto.compareAtPriceCents);
  }
  return line;
}

export function apiCartToWebLines(dto: ApiCart): CartLine[] {
  return dto.items.map(apiCartItemToWebLine);
}

/* ---------------------------------- Orders --------------------------------- */

const ORDER_STATUS_MAP: Record<ApiOrderStatus, OrderStatus> = {
  PENDING_PAYMENT: "placed",
  PAID: "placed",
  PROCESSING: "packed",
  SHIPPED: "shipped",
  OUT_FOR_DELIVERY: "out-for-delivery",
  DELIVERED: "delivered",
  CANCELLED: "cancelled",
  // The web type has no return states; surface them as cancelled.
  RETURN_REQUESTED: "cancelled",
  RETURNED: "cancelled",
  REFUNDED: "cancelled",
};

export function apiOrderToWeb(dto: ApiOrder): Order {
  const order: Order = {
    // Phase 1 pages display and look orders up by their human number
    // ("VLR-2560"), so the web `id` is the API orderNumber.
    id: dto.orderNumber,
    email: dto.email,
    date: dto.createdAt,
    status: ORDER_STATUS_MAP[dto.status] ?? "placed",
    items: dto.items.map((item) => ({
      slug: item.productSlug,
      name: item.name,
      image: item.image,
      size: item.size,
      color: item.colorName,
      qty: item.qty,
      price: cents(item.priceCents),
    })),
    subtotal: cents(dto.totals.subtotalCents),
    discount: cents(dto.totals.discountCents),
    shipping: cents(dto.totals.shippingCents),
    tax: cents(dto.totals.taxCents),
    total: cents(dto.totals.totalCents),
    address: {
      id: `order-${dto.orderNumber}`,
      label: "Shipping address",
      fullName: dto.address.fullName,
      line1: dto.address.line1,
      ...(dto.address.line2 ? { line2: dto.address.line2 } : {}),
      city: dto.address.city,
      state: dto.address.state,
      zip: dto.address.zip,
      country: dto.address.country,
      phone: dto.address.phone,
    },
    carrier: dto.carrier ?? "",
    trackingNo: dto.trackingNo ?? "",
  };
  const promoCode = dto.promoCode ?? dto.totals.couponCode;
  if (promoCode) order.promoCode = promoCode;
  return order;
}
