import { z } from "zod";

import { SortKeySchema } from "./enums.js";

/**
 * Query-string helper: accepts either a real array (`?sizes=S&sizes=M`)
 * or a comma-separated string (`?sizes=S,M`) and always yields string[].
 */
export const csv = z.preprocess((val) => {
  if (typeof val === "string") {
    return val
      .split(",")
      .map((s) => s.trim())
      .filter((s) => s.length > 0);
  }
  return val;
}, z.array(z.string().min(1)));

/** Query-string boolean: accepts booleans plus "true"/"false"/"1"/"0". */
export const queryBoolean = z.preprocess((val) => {
  if (val === "true" || val === "1") return true;
  if (val === "false" || val === "0") return false;
  return val;
}, z.boolean());

const cents = z.number().int().nonnegative();

export const ColorSwatchSchema = z.object({
  name: z.string(),
  hex: z.string(),
});
export type ColorSwatch = z.infer<typeof ColorSwatchSchema>;

export const CategoryDtoSchema = z.object({
  id: z.string(),
  slug: z.string(),
  name: z.string(),
  description: z.string().optional(),
  image: z.string().optional(),
  productCount: z.number().int().nonnegative().optional(),
});
export type CategoryDto = z.infer<typeof CategoryDtoSchema>;

export const CollectionDtoSchema = z.object({
  id: z.string(),
  slug: z.string(),
  name: z.string(),
  description: z.string().optional(),
  image: z.string().optional(),
  productCount: z.number().int().nonnegative().optional(),
});
export type CollectionDto = z.infer<typeof CollectionDtoSchema>;

export const BrandDtoSchema = z.object({
  id: z.string(),
  slug: z.string(),
  name: z.string(),
  description: z.string().optional(),
  logo: z.string().optional(),
});
export type BrandDto = z.infer<typeof BrandDtoSchema>;

export const ProductImageDtoSchema = z.object({
  id: z.string().optional(),
  url: z.string(),
  alt: z.string().optional(),
  width: z.number().int().positive().optional(),
  height: z.number().int().positive().optional(),
  sortOrder: z.number().int().nonnegative().optional(),
});
export type ProductImageDto = z.infer<typeof ProductImageDtoSchema>;

export const ProductVariantDtoSchema = z.object({
  id: z.string(),
  size: z.string(),
  colorName: z.string(),
  colorHex: z.string(),
  sku: z.string(),
  priceCents: cents,
  compareAtPriceCents: cents.optional(),
  stock: z.number().int().nonnegative(),
  inStock: z.boolean(),
});
export type ProductVariantDto = z.infer<typeof ProductVariantDtoSchema>;

export const ProductListItemDtoSchema = z.object({
  id: z.string(),
  slug: z.string(),
  name: z.string(),
  brandLine: z.string(),
  priceCents: cents,
  compareAtPriceCents: cents.optional(),
  colors: z.array(ColorSwatchSchema),
  sizes: z.array(z.string()),
  categorySlug: z.string(),
  collectionSlugs: z.array(z.string()),
  ratingAvg: z.number().min(0).max(5),
  ratingCount: z.number().int().nonnegative(),
  soldCount: z.number().int().nonnegative(),
  badges: z.array(z.string()),
  inStock: z.boolean(),
  isNew: z.boolean(),
  /** ISO 8601 timestamp. */
  createdAt: z.string(),
  images: z.array(ProductImageDtoSchema),
});
export type ProductListItemDto = z.infer<typeof ProductListItemDtoSchema>;

export const ProductAttributeSchema = z.object({
  name: z.string(),
  value: z.string(),
});
export type ProductAttribute = z.infer<typeof ProductAttributeSchema>;

export const ProductDetailDtoSchema = ProductListItemDtoSchema.extend({
  description: z.string(),
  details: z.array(z.string()),
  fabric: z.string().optional(),
  attributes: z.array(ProductAttributeSchema),
  variants: z.array(ProductVariantDtoSchema),
});
export type ProductDetailDto = z.infer<typeof ProductDetailDtoSchema>;

export const PaginationDtoSchema = z.object({
  page: z.number().int().min(1),
  pageSize: z.number().int().min(1),
  total: z.number().int().nonnegative(),
  totalPages: z.number().int().nonnegative(),
});
export type PaginationDto = z.infer<typeof PaginationDtoSchema>;

export const ProductFacetsDtoSchema = z.object({
  colors: z.array(ColorSwatchSchema),
  sizes: z.array(z.string()),
});
export type ProductFacetsDto = z.infer<typeof ProductFacetsDtoSchema>;

export const ProductListResponseDtoSchema = z.object({
  items: z.array(ProductListItemDtoSchema),
  pagination: PaginationDtoSchema,
  facets: ProductFacetsDtoSchema.optional(),
});
export type ProductListResponseDto = z.infer<
  typeof ProductListResponseDtoSchema
>;

/** Query params for GET /products. Array fields accept CSV strings. */
export const ProductQuerySchema = z.object({
  q: z.string().trim().min(1).optional(),
  categories: csv.optional(),
  collections: csv.optional(),
  colors: csv.optional(),
  sizes: csv.optional(),
  maxPriceCents: z.coerce.number().int().nonnegative().optional(),
  inStockOnly: queryBoolean.optional(),
  onSaleOnly: queryBoolean.optional(),
  sort: SortKeySchema.default("featured"),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(24),
});
export type ProductQuery = z.infer<typeof ProductQuerySchema>;
