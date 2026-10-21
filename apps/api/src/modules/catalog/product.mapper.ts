import type {
  CategoryDto,
  CollectionDto,
  ProductDetailDto,
  ProductListItemDto,
  ProductVariantDto,
} from '@repo/contracts';

/**
 * Structural shapes of the Prisma rows the mappers consume. Kept structural
 * (rather than importing the generated payload types) so unit tests can pass
 * plain fake objects without a database.
 */
export interface ProductImageLike {
  id?: string;
  src: string;
  alt?: string | null;
  sortOrder?: number;
}

export interface ProductVariantLike {
  id: string;
  size: string;
  colorName: string;
  colorHex: string;
  sku: string;
  priceCents?: number | null;
  stock: number;
}

export interface CategoryLike {
  id: string;
  slug: string;
  name: string;
  description?: string | null;
  image?: string | null;
}

export interface CollectionLike {
  id: string;
  slug: string;
  name: string;
  description?: string | null;
  image?: string | null;
}

export interface ProductAttributeLike {
  attributeValue?: {
    value: string;
    attribute?: { name: string } | null;
  } | null;
}

export interface ProductWithRelations {
  id: string;
  slug: string;
  name: string;
  brandLine: string;
  description?: string;
  details?: string[];
  fabric?: string | null;
  priceCents: number;
  compareAtPriceCents?: number | null;
  ratingAvg: number;
  ratingCount: number;
  soldCount: number;
  badges: string[];
  isNew: boolean;
  active?: boolean;
  createdAt: Date | string;
  category: CategoryLike;
  images?: ProductImageLike[];
  variants?: ProductVariantLike[];
  collections?: Array<
    { collection?: CollectionLike | null } | CollectionLike
  >;
  attributes?: ProductAttributeLike[];
}

function toIso(value: Date | string): string {
  return value instanceof Date ? value.toISOString() : new Date(value).toISOString();
}

function collectionSlugOf(
  entry: { collection?: CollectionLike | null } | CollectionLike,
): string | null {
  const maybe = entry as { collection?: CollectionLike | null; slug?: string };
  if (maybe.collection?.slug) return maybe.collection.slug;
  if (typeof maybe.slug === 'string') return maybe.slug;
  return null;
}

/** Distinct variant colors ({ name, hex }) in first-seen order. */
export function extractColors(
  variants: ProductVariantLike[],
): { name: string; hex: string }[] {
  const seen = new Set<string>();
  const out: { name: string; hex: string }[] = [];
  for (const v of variants) {
    if (seen.has(v.colorName)) continue;
    seen.add(v.colorName);
    out.push({ name: v.colorName, hex: v.colorHex });
  }
  return out;
}

/** Distinct variant sizes in first-seen order. */
export function extractSizes(variants: ProductVariantLike[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const v of variants) {
    if (seen.has(v.size)) continue;
    seen.add(v.size);
    out.push(v.size);
  }
  return out;
}

/** A product is in stock when any variant has stock > 0. */
export function computeInStock(variants: ProductVariantLike[]): boolean {
  return variants.some((v) => v.stock > 0);
}

/** A product is on sale when compareAtPriceCents exceeds priceCents. */
export function computeOnSale(p: {
  priceCents: number;
  compareAtPriceCents?: number | null;
}): boolean {
  return (
    p.compareAtPriceCents != null && p.compareAtPriceCents > p.priceCents
  );
}

export function mapProductListItem(
  p: ProductWithRelations,
): ProductListItemDto {
  const variants = p.variants ?? [];
  const images = [...(p.images ?? [])]
    .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0))
    .map((img) => ({
      ...(img.id ? { id: img.id } : {}),
      url: img.src,
      ...(img.alt != null ? { alt: img.alt } : {}),
      ...(img.sortOrder != null ? { sortOrder: img.sortOrder } : {}),
    }));
  const collectionSlugs: string[] = [];
  for (const entry of p.collections ?? []) {
    const slug = collectionSlugOf(entry);
    if (slug && !collectionSlugs.includes(slug)) collectionSlugs.push(slug);
  }
  return {
    id: p.id,
    slug: p.slug,
    name: p.name,
    brandLine: p.brandLine,
    priceCents: p.priceCents,
    ...(p.compareAtPriceCents != null
      ? { compareAtPriceCents: p.compareAtPriceCents }
      : {}),
    colors: extractColors(variants),
    sizes: extractSizes(variants),
    categorySlug: p.category.slug,
    collectionSlugs,
    ratingAvg: p.ratingAvg,
    ratingCount: p.ratingCount,
    soldCount: p.soldCount,
    badges: [...p.badges],
    inStock: computeInStock(variants),
    isNew: p.isNew,
    createdAt: toIso(p.createdAt),
    images,
  };
}

export function mapProductVariant(
  v: ProductVariantLike,
  product: { priceCents: number; compareAtPriceCents?: number | null },
): ProductVariantDto {
  return {
    id: v.id,
    size: v.size,
    colorName: v.colorName,
    colorHex: v.colorHex,
    sku: v.sku,
    priceCents: v.priceCents ?? product.priceCents,
    ...(product.compareAtPriceCents != null
      ? { compareAtPriceCents: product.compareAtPriceCents }
      : {}),
    stock: v.stock,
    inStock: v.stock > 0,
  };
}

export function mapProductDetail(p: ProductWithRelations): ProductDetailDto {
  const base = mapProductListItem(p);
  const attributes = (p.attributes ?? [])
    .filter((a) => a.attributeValue?.attribute?.name)
    .map((a) => ({
      name: a.attributeValue!.attribute!.name,
      value: a.attributeValue!.value,
    }));
  return {
    ...base,
    description: p.description ?? '',
    details: [...(p.details ?? [])],
    ...(p.fabric != null ? { fabric: p.fabric } : {}),
    attributes,
    variants: (p.variants ?? []).map((v) => mapProductVariant(v, p)),
  };
}

/** Full product mapping (detail shape) — the primary `mapProduct` helper. */
export const mapProduct = mapProductDetail;

export function mapCategory(
  c: CategoryLike & { productCount?: number },
): CategoryDto {
  return {
    id: c.id,
    slug: c.slug,
    name: c.name,
    ...(c.description != null ? { description: c.description } : {}),
    ...(c.image != null ? { image: c.image } : {}),
    ...(c.productCount != null ? { productCount: c.productCount } : {}),
  };
}

export function mapCollection(
  c: CollectionLike & { productCount?: number },
): CollectionDto {
  return {
    id: c.id,
    slug: c.slug,
    name: c.name,
    ...(c.description != null ? { description: c.description } : {}),
    ...(c.image != null ? { image: c.image } : {}),
    ...(c.productCount != null ? { productCount: c.productCount } : {}),
  };
}
