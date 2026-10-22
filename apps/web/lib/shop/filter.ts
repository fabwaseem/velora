import type { BadgeKind, CategorySlug, Product } from "../data/types";

export type SortKey = "featured" | "price-asc" | "price-desc" | "rating" | "newest";

export interface ShopFilters {
  q: string;
  categories: CategorySlug[];
  collections: string[];
  colors: string[];
  sizes: string[];
  brands: string[];
  minPrice: number;
  maxPrice: number;
  minRating: number;
  inStockOnly: boolean;
  onSaleOnly: boolean;
  sort: SortKey;
}

export const PRICE_CEIL = 1000;
export const PRICE_FLOOR = 0;

export const DEFAULT_FILTERS: ShopFilters = {
  q: "",
  categories: [],
  collections: [],
  colors: [],
  sizes: [],
  brands: [],
  minPrice: PRICE_FLOOR,
  maxPrice: PRICE_CEIL,
  minRating: 0,
  inStockOnly: false,
  onSaleOnly: false,
  sort: "featured",
};

const CATEGORY_SLUGS: CategorySlug[] = ["women", "men", "accessories", "footwear"];
const SORT_KEYS: SortKey[] = ["featured", "price-asc", "price-desc", "rating", "newest"];

/**
 * The subset of Product that applyFilters reads. The mobile filter sheet
 * receives projections of the catalogue in this shape so it can count a
 * draft filter set locally — instantly, with no extra fetch — using the
 * exact same logic as the page itself.
 */
export interface FilterIndexEntry {
  name: string;
  brandLine: string;
  category: CategorySlug;
  collectionSlugs: string[];
  colors: { name: string }[];
  sizes: string[];
  price: number;
  compareAtPrice?: number;
  rating: number;
  inStock: boolean;
  badges: BadgeKind[];
  soldCount: number;
  createdAt: string;
}

export function toFilterIndex(products: readonly Product[]): FilterIndexEntry[] {
  return products.map((p) => ({
    name: p.name,
    brandLine: p.brandLine,
    category: p.category,
    collectionSlugs: p.collectionSlugs,
    colors: p.colors.map((c) => ({ name: c.name })),
    sizes: p.sizes,
    price: p.price,
    compareAtPrice: p.compareAtPrice,
    rating: p.rating,
    inStock: p.inStock,
    badges: p.badges,
    soldCount: p.soldCount,
    createdAt: p.createdAt,
  }));
}

/** Number of active filter groups (drives the Filters button badge). */
export function countActiveFilters(f: ShopFilters): number {
  let n = 0;
  if (f.categories.length > 0) n += 1;
  if (f.collections.length > 0) n += 1;
  if (f.colors.length > 0) n += 1;
  if (f.sizes.length > 0) n += 1;
  if (f.brands.length > 0) n += 1;
  if (f.minPrice > PRICE_FLOOR || f.maxPrice < PRICE_CEIL) n += 1;
  if (f.minRating > 0) n += 1;
  if (f.inStockOnly) n += 1;
  if (f.onSaleOnly) n += 1;
  return n;
}

export function applyFilters<T extends FilterIndexEntry>(
  products: readonly T[],
  f: ShopFilters,
): T[] {
  const q = f.q.trim().toLowerCase();
  const out = products.filter((p) => {
    if (q) {
      const hay = `${p.name} ${p.brandLine} ${p.category}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    if (f.categories.length > 0 && !f.categories.includes(p.category)) return false;
    if (f.collections.length > 0 && !p.collectionSlugs.some((s) => f.collections.includes(s))) return false;
    if (f.colors.length > 0 && !p.colors.some((c) => f.colors.includes(c.name))) return false;
    if (f.sizes.length > 0 && !p.sizes.some((s) => f.sizes.includes(s))) return false;
    if (f.brands.length > 0 && !f.brands.includes(p.brandLine)) return false;
    if (p.price < f.minPrice || p.price > f.maxPrice) return false;
    if (f.minRating > 0 && p.rating < f.minRating) return false;
    if (f.inStockOnly && !p.inStock) return false;
    if (f.onSaleOnly && !(p.compareAtPrice !== undefined && p.compareAtPrice > p.price)) return false;
    return true;
  });

  switch (f.sort) {
    case "price-asc":
      out.sort((a, b) => a.price - b.price);
      break;
    case "price-desc":
      out.sort((a, b) => b.price - a.price);
      break;
    case "rating":
      out.sort((a, b) => b.rating - a.rating);
      break;
    case "newest":
      out.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      break;
    case "featured":
    default:
      out.sort((a, b) => {
        const ab = a.badges.includes("bestseller") ? 1 : 0;
        const bb = b.badges.includes("bestseller") ? 1 : 0;
        if (bb !== ab) return bb - ab;
        return b.soldCount - a.soldCount;
      });
      break;
  }
  return out;
}

function first(sp: Record<string, string | string[] | undefined>, key: string): string | undefined {
  const v = sp[key];
  return Array.isArray(v) ? v[0] : v;
}

function list(sp: Record<string, string | string[] | undefined>, key: string): string[] {
  const raw = first(sp, key);
  if (!raw) return [];
  return raw.split(",").map((s) => s.trim()).filter((s) => s.length > 0);
}

export function parseFilters(
  sp: Record<string, string | string[] | undefined>,
  base?: Partial<ShopFilters>,
): ShopFilters {
  const filters: ShopFilters = { ...DEFAULT_FILTERS, ...base };

  const q = first(sp, "q");
  if (q !== undefined) filters.q = q;

  if (sp.cat !== undefined) {
    filters.categories = list(sp, "cat").filter((s): s is CategorySlug =>
      CATEGORY_SLUGS.includes(s as CategorySlug),
    );
  }
  if (sp.col !== undefined) filters.collections = list(sp, "col");
  if (sp.color !== undefined) filters.colors = list(sp, "color");
  if (sp.size !== undefined) filters.sizes = list(sp, "size");
  if (sp.brand !== undefined) filters.brands = list(sp, "brand");

  // Legacy `price` still sets the ceiling; the newer `max` wins when both
  // are present, and `min` sets the floor.
  const price = first(sp, "price");
  if (price !== undefined) {
    const n = Number.parseFloat(price);
    if (!Number.isNaN(n)) filters.maxPrice = Math.min(PRICE_CEIL, Math.max(0, n));
  }
  const max = first(sp, "max");
  if (max !== undefined) {
    const n = Number.parseFloat(max);
    if (!Number.isNaN(n)) filters.maxPrice = Math.min(PRICE_CEIL, Math.max(0, n));
  }
  const min = first(sp, "min");
  if (min !== undefined) {
    const n = Number.parseFloat(min);
    if (!Number.isNaN(n)) filters.minPrice = Math.min(PRICE_CEIL, Math.max(0, n));
  }
  if (filters.minPrice > filters.maxPrice) filters.minPrice = filters.maxPrice;

  const rating = first(sp, "rating");
  if (rating !== undefined) {
    const n = Number.parseFloat(rating);
    if (!Number.isNaN(n)) filters.minRating = Math.min(5, Math.max(0, n));
  }

  if (sp.stock !== undefined) filters.inStockOnly = first(sp, "stock") === "1";
  if (sp.sale !== undefined) filters.onSaleOnly = first(sp, "sale") === "1";

  const sort = first(sp, "sort");
  if (sort !== undefined && SORT_KEYS.includes(sort as SortKey)) {
    filters.sort = sort as SortKey;
  }

  return filters;
}
