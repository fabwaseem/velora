import { CATEGORIES } from "../data/categories";
import { COLLECTIONS } from "../data/collections";
import { PRODUCTS, productBySlug } from "../data/products";
import { REVIEWS } from "../data/reviews";
import type { Category, Collection, Product, Review } from "../data/types";
import {
  DEFAULT_FILTERS,
  PRICE_CEIL,
  applyFilters,
  type ShopFilters,
} from "../shop/filter";
import { ApiError, apiFetch, apiMode } from "./api-client";
import {
  apiCategoryToWeb,
  apiCollectionToWeb,
  apiProductToWeb,
  apiReviewToWeb,
  type ApiCategory,
  type ApiCollection,
  type ApiListResponse,
  type ApiProductDetail,
  type ApiProductListItem,
  type ApiReview,
} from "./api-mappers";

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const latency = () => 150 + Math.random() * 200;

/* ============================== API-mode helpers ============================ */

const PAGE_SIZE = 60;
const MAX_PAGES = 5;

/**
 * Page through a list endpoint (pageSize 60, capped at 5 pages) and return
 * every item. Pages in the web app expect the full catalogue in one array —
 * they filter/sort client-side exactly as in Phase 1 — so API mode must
 * hand them the complete set, not a single page.
 */
async function fetchAllPages<T>(
  path: string,
  params: URLSearchParams,
): Promise<T[]> {
  const items: T[] = [];
  for (let page = 1; page <= MAX_PAGES; page++) {
    const qs = new URLSearchParams(params);
    qs.set("page", String(page));
    qs.set("pageSize", String(PAGE_SIZE));
    const res = await apiFetch<ApiListResponse<T>>(`${path}?${qs.toString()}`);
    items.push(...(res.items ?? []));
    const totalPages = res.pagination?.totalPages ?? 1;
    if (page >= totalPages) break;
  }
  return items;
}

function productQueryParams(filters?: Partial<ShopFilters>): URLSearchParams {
  const params = new URLSearchParams();
  if (!filters) return params;
  if (filters.q) params.set("q", filters.q);
  if (filters.categories?.length) params.set("categories", filters.categories.join(","));
  if (filters.collections?.length) params.set("collections", filters.collections.join(","));
  if (filters.colors?.length) params.set("colors", filters.colors.join(","));
  if (filters.sizes?.length) params.set("sizes", filters.sizes.join(","));
  if (filters.maxPrice !== undefined && filters.maxPrice < PRICE_CEIL) {
    params.set("maxPriceCents", String(Math.round(filters.maxPrice * 100)));
  }
  if (filters.inStockOnly) params.set("inStockOnly", "true");
  if (filters.onSaleOnly) params.set("onSaleOnly", "true");
  if (filters.sort) params.set("sort", filters.sort);
  return params;
}

/* ================================ Products ================================ */

async function fetchProductsMock(): Promise<Product[]> {
  await wait(latency());
  return PRODUCTS;
}

export async function fetchProducts(filters?: Partial<ShopFilters>): Promise<Product[]> {
  if (apiMode) {
    const dtos = await fetchAllPages<ApiProductListItem>(
      "/catalog/products",
      productQueryParams(filters),
    );
    return dtos.map(apiProductToWeb);
  }
  return fetchProductsMock();
}

async function fetchProductBySlugMock(slug: string): Promise<Product | null> {
  await wait(latency());
  return productBySlug(slug) ?? null;
}

export async function fetchProductBySlug(slug: string): Promise<Product | null> {
  if (apiMode) {
    try {
      const dto = await apiFetch<ApiProductDetail>(
        `/catalog/products/${encodeURIComponent(slug)}`,
      );
      return apiProductToWeb(dto);
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) return null;
      throw err;
    }
  }
  return fetchProductBySlugMock(slug);
}

/* ================================ Categories =============================== */

async function fetchCategoriesMock(): Promise<Category[]> {
  await wait(latency());
  return CATEGORIES;
}

export async function fetchCategories(): Promise<Category[]> {
  if (apiMode) {
    const dtos = await apiFetch<ApiCategory[]>("/catalog/categories");
    return dtos.map(apiCategoryToWeb);
  }
  return fetchCategoriesMock();
}

async function fetchCategoryMock(slug: string): Promise<Category | null> {
  await wait(latency());
  return CATEGORIES.find((c) => c.slug === slug) ?? null;
}

export async function fetchCategory(slug: string): Promise<Category | null> {
  if (apiMode) {
    const categories = await fetchCategories();
    return categories.find((c) => c.slug === slug) ?? null;
  }
  return fetchCategoryMock(slug);
}

/* ================================ Collections ============================== */

async function fetchCollectionsMock(): Promise<Collection[]> {
  await wait(latency());
  return COLLECTIONS;
}

export async function fetchCollections(): Promise<Collection[]> {
  if (apiMode) {
    const dtos = await apiFetch<ApiCollection[]>("/catalog/collections");
    return dtos.map(apiCollectionToWeb);
  }
  return fetchCollectionsMock();
}

async function fetchCollectionMock(
  slug: string,
): Promise<{ collection: Collection; products: Product[] } | null> {
  await wait(latency());
  const collection = COLLECTIONS.find((c) => c.slug === slug);
  if (!collection) return null;
  return { collection, products: PRODUCTS.filter((p) => p.collectionSlugs.includes(slug)) };
}

export async function fetchCollection(
  slug: string,
): Promise<{ collection: Collection; products: Product[] } | null> {
  if (apiMode) {
    try {
      const params = new URLSearchParams();
      const dtos = await fetchAllPages<ApiProductListItem>(
        `/catalog/collections/${encodeURIComponent(slug)}`,
        params,
      );
      // The collection endpoint returns { collection, ...list }; fetch the
      // collection shell from the list endpoint to keep the shape simple.
      const collections = await fetchCollections();
      const collection = collections.find((c) => c.slug === slug);
      if (!collection) return null;
      return { collection, products: dtos.map(apiProductToWeb) };
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) return null;
      throw err;
    }
  }
  return fetchCollectionMock(slug);
}

/* ================================= Reviews ================================= */

async function fetchReviewsMock(slug: string): Promise<Review[]> {
  await wait(latency());
  return REVIEWS.filter((r) => r.productSlug === slug);
}

export async function fetchReviews(slug: string): Promise<Review[]> {
  if (apiMode) {
    try {
      const dtos = await fetchAllPages<ApiReview>(
        `/catalog/products/${encodeURIComponent(slug)}/reviews`,
        new URLSearchParams(),
      );
      return dtos.map(apiReviewToWeb);
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) return [];
      throw err;
    }
  }
  return fetchReviewsMock(slug);
}

/**
 * Submit a review. API mode: POST /reviews (requires a session; unverified
 * reviews land in moderation as PENDING). Mock mode: returns a locally
 * fabricated review after the usual simulated latency.
 */
export async function submitReview(
  productSlug: string,
  input: { rating: number; title: string; body: string },
): Promise<Review> {
  if (apiMode) {
    const dto = await apiFetch<ApiReview>("/reviews", {
      method: "POST",
      body: { productSlug, rating: input.rating, title: input.title, body: input.body },
    });
    return apiReviewToWeb(dto);
  }
  await wait(latency());
  return {
    id: `local-${Date.now()}`,
    productSlug,
    author: "You",
    rating: input.rating,
    date: new Date().toISOString(),
    title: input.title,
    body: input.body,
    helpful: 0,
    verified: false,
  };
}

/** POST /reviews/:id/helpful in API mode; a no-op resolve in mock mode. */
export async function markReviewHelpful(reviewId: string): Promise<void> {
  if (apiMode) {
    await apiFetch(`/reviews/${encodeURIComponent(reviewId)}/helpful`, {
      method: "POST",
    });
  }
}

/* ============================ Related / discovery ========================== */

async function fetchRelatedProductsMock(p: Product, count = 4): Promise<Product[]> {
  await wait(latency());
  const seen = new Set<string>([p.slug]);
  const out: Product[] = [];
  const sameCategory = PRODUCTS.filter((x) => x.category === p.category && x.slug !== p.slug);
  const sameCollection = PRODUCTS.filter(
    (x) => x.slug !== p.slug && x.collectionSlugs.some((s) => p.collectionSlugs.includes(s)),
  );
  for (const candidate of [...sameCategory, ...sameCollection]) {
    if (out.length >= count) break;
    if (seen.has(candidate.slug)) continue;
    seen.add(candidate.slug);
    out.push(candidate);
  }
  return out;
}

export async function fetchRelatedProducts(p: Product, count = 4): Promise<Product[]> {
  if (apiMode) {
    try {
      const dtos = await apiFetch<ApiProductListItem[]>(
        `/catalog/products/${encodeURIComponent(p.slug)}/related`,
      );
      return dtos.slice(0, count).map(apiProductToWeb);
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) return [];
      throw err;
    }
  }
  return fetchRelatedProductsMock(p, count);
}

async function searchProductsMock(q: string): Promise<Product[]> {
  await wait(latency());
  return applyFilters(PRODUCTS, { ...DEFAULT_FILTERS, q });
}

export async function searchProducts(q: string): Promise<Product[]> {
  if (apiMode) {
    const params = new URLSearchParams({ q });
    const dtos = await fetchAllPages<ApiProductListItem>("/catalog/search", params);
    return dtos.map(apiProductToWeb);
  }
  return searchProductsMock(q);
}

async function fetchBestsellersMock(count = 8): Promise<Product[]> {
  await wait(latency());
  return [...PRODUCTS].sort((a, b) => b.soldCount - a.soldCount).slice(0, count);
}

export async function fetchBestsellers(count = 8): Promise<Product[]> {
  if (apiMode) {
    const dtos = await apiFetch<ApiProductListItem[]>("/catalog/bestsellers");
    return dtos.slice(0, count).map(apiProductToWeb);
  }
  return fetchBestsellersMock(count);
}

async function fetchNewArrivalsMock(count = 8): Promise<Product[]> {
  await wait(latency());
  return [...PRODUCTS].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, count);
}

export async function fetchNewArrivals(count = 8): Promise<Product[]> {
  if (apiMode) {
    const dtos = await apiFetch<ApiProductListItem[]>("/catalog/new-arrivals");
    return dtos.slice(0, count).map(apiProductToWeb);
  }
  return fetchNewArrivalsMock(count);
}

async function fetchSaleProductsMock(): Promise<Product[]> {
  await wait(latency());
  return PRODUCTS.filter((p) => p.compareAtPrice !== undefined && p.compareAtPrice > p.price);
}

export async function fetchSaleProducts(): Promise<Product[]> {
  if (apiMode) {
    const dtos = await fetchAllPages<ApiProductListItem>(
      "/catalog/sale",
      new URLSearchParams(),
    );
    return dtos.map(apiProductToWeb);
  }
  return fetchSaleProductsMock();
}
