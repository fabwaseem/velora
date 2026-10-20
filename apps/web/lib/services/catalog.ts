import { CATEGORIES } from "../data/categories";
import { COLLECTIONS } from "../data/collections";
import { PRODUCTS, productBySlug } from "../data/products";
import { REVIEWS } from "../data/reviews";
import type { Category, Collection, Product, Review } from "../data/types";
import { DEFAULT_FILTERS, applyFilters } from "../shop/filter";

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const latency = () => 150 + Math.random() * 200;

export async function fetchProducts(): Promise<Product[]> {
  await wait(latency());
  return PRODUCTS;
}

export async function fetchProductBySlug(slug: string): Promise<Product | null> {
  await wait(latency());
  return productBySlug(slug) ?? null;
}

export async function fetchCategories(): Promise<Category[]> {
  await wait(latency());
  return CATEGORIES;
}

export async function fetchCategory(slug: string): Promise<Category | null> {
  await wait(latency());
  return CATEGORIES.find((c) => c.slug === slug) ?? null;
}

export async function fetchCollections(): Promise<Collection[]> {
  await wait(latency());
  return COLLECTIONS;
}

export async function fetchCollection(
  slug: string,
): Promise<{ collection: Collection; products: Product[] } | null> {
  await wait(latency());
  const collection = COLLECTIONS.find((c) => c.slug === slug);
  if (!collection) return null;
  return { collection, products: PRODUCTS.filter((p) => p.collectionSlugs.includes(slug)) };
}

export async function fetchReviews(slug: string): Promise<Review[]> {
  await wait(latency());
  return REVIEWS.filter((r) => r.productSlug === slug);
}

export async function fetchRelatedProducts(p: Product, count = 4): Promise<Product[]> {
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

export async function searchProducts(q: string): Promise<Product[]> {
  await wait(latency());
  return applyFilters(PRODUCTS, { ...DEFAULT_FILTERS, q });
}

export async function fetchBestsellers(count = 8): Promise<Product[]> {
  await wait(latency());
  return [...PRODUCTS].sort((a, b) => b.soldCount - a.soldCount).slice(0, count);
}

export async function fetchNewArrivals(count = 8): Promise<Product[]> {
  await wait(latency());
  return [...PRODUCTS].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, count);
}

export async function fetchSaleProducts(): Promise<Product[]> {
  await wait(latency());
  return PRODUCTS.filter((p) => p.compareAtPrice !== undefined && p.compareAtPrice > p.price);
}
