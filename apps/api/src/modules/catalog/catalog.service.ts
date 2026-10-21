import { Injectable, NotFoundException } from '@nestjs/common';
import type {
  CategoryDto,
  CollectionDto,
  ProductDetailDto,
  ProductListItemDto,
} from '@repo/contracts';
import { PrismaService } from '../../infra/prisma/prisma.service.js';
import { CacheService } from '../../infra/redis/cache.service.js';
import {
  paginate,
  parseProductQuery,
  type ListResponse,
  type ParsedProductQuery,
} from './catalog-query.js';
import { sortProducts } from './catalog-sort.js';
import {
  computeOnSale,
  mapCategory,
  mapCollection,
  mapProductDetail,
  mapProductListItem,
  type ProductWithRelations,
} from './product.mapper.js';

const PRODUCT_INCLUDE = {
  images: { orderBy: { sortOrder: 'asc' as const } },
  variants: true,
  category: true,
  collections: { include: { collection: true } },
  attributes: {
    include: { attributeValue: { include: { attribute: true } } },
  },
} as const;

const CACHE_TTL_SECONDS = 300;

export interface FacetsResponse {
  categories: { slug: string; name: string; count: number }[];
  colors: { name: string; hex: string; count: number }[];
  sizes: { value: string; count: number }[];
  priceRangeCents: { min: number; max: number };
  collections: { slug: string; name: string; count: number }[];
}

interface ProductRow {
  raw: ProductWithRelations;
  dto: ProductListItemDto;
}

@Injectable()
export class CatalogService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cache: CacheService,
  ) {}

  /** Drops every cached catalog key. Exported for the admin worker. */
  async invalidateCatalog(): Promise<void> {
    await this.cache.delByPrefix('catalog:');
  }

  // ─── Products ────────────────────────────────────────────────────────────

  async listProducts(rawQuery: unknown): Promise<ListResponse<ProductListItemDto>> {
    const query = parseProductQuery(rawQuery);
    const rows = await this.loadRows();
    return paginate(this.applyQuery(rows, query), query.page, query.limit);
  }

  async searchProducts(rawQuery: unknown): Promise<ListResponse<ProductListItemDto>> {
    return this.listProducts(rawQuery);
  }

  async listSaleProducts(rawQuery: unknown): Promise<ListResponse<ProductListItemDto>> {
    const query = parseProductQuery(rawQuery);
    const rows = await this.loadRows();
    const sale = rows.filter((r) => computeOnSale(r.raw));
    return paginate(
      this.sortDtos(sale, query),
      query.page,
      query.limit,
    );
  }

  async getProductBySlug(slug: string): Promise<ProductDetailDto> {
    const cacheKey = `catalog:product:${slug}`;
    const cached = await this.cache.getJson<ProductDetailDto>(cacheKey);
    if (cached) return cached;
    const product = await this.prisma.product.findUnique({
      where: { slug },
      include: PRODUCT_INCLUDE,
    });
    if (!product || !product.active) {
      throw new NotFoundException(`Product '${slug}' not found`);
    }
    const dto = mapProductDetail(product as unknown as ProductWithRelations);
    await this.cache.setJson(cacheKey, dto, CACHE_TTL_SECONDS);
    return dto;
  }

  async getRelatedProducts(slug: string): Promise<ProductListItemDto[]> {
    const product = await this.prisma.product.findUnique({
      where: { slug },
      include: PRODUCT_INCLUDE,
    });
    if (!product || !product.active) {
      throw new NotFoundException(`Product '${slug}' not found`);
    }
    const rows = await this.loadRows();
    const self = rows.find((r) => r.raw.slug === slug);
    const collectionSlugs = new Set(self?.dto.collectionSlugs ?? []);
    const others = rows.filter((r) => r.raw.slug !== slug);
    const sameCategory = others
      .filter((r) => r.dto.categorySlug === product.category.slug)
      .sort((a, b) => b.dto.soldCount - a.dto.soldCount);
    const seen = new Set<string>([slug, ...sameCategory.map((r) => r.raw.slug)]);
    const sameCollection = others
      .filter(
        (r) =>
          !seen.has(r.raw.slug) &&
          r.dto.collectionSlugs.some((s) => collectionSlugs.has(s)),
      )
      .sort((a, b) => b.dto.soldCount - a.dto.soldCount);
    return [...sameCategory, ...sameCollection]
      .slice(0, 8)
      .map((r) => r.dto);
  }

  async listBestsellers(limit = 8): Promise<ProductListItemDto[]> {
    const rows = await this.loadRows();
    const flagged = rows
      .filter((r) => r.dto.badges.includes('bestseller'))
      .sort((a, b) => b.dto.soldCount - a.dto.soldCount);
    const rest = rows
      .filter((r) => !r.dto.badges.includes('bestseller'))
      .sort((a, b) => b.dto.soldCount - a.dto.soldCount);
    return [...flagged, ...rest].slice(0, limit).map((r) => r.dto);
  }

  async listNewArrivals(limit = 8): Promise<ProductListItemDto[]> {
    const rows = await this.loadRows();
    const byNewest = (a: ProductRow, b: ProductRow) =>
      new Date(b.dto.createdAt).getTime() - new Date(a.dto.createdAt).getTime();
    const fresh = rows.filter((r) => r.dto.isNew).sort(byNewest);
    const rest = rows.filter((r) => !r.dto.isNew).sort(byNewest);
    return [...fresh, ...rest].slice(0, limit).map((r) => r.dto);
  }

  // ─── Categories / collections ────────────────────────────────────────────

  async listCategories(): Promise<CategoryDto[]> {
    const cacheKey = 'catalog:categories';
    const cached = await this.cache.getJson<CategoryDto[]>(cacheKey);
    if (cached) return cached;
    const categories = await this.prisma.category.findMany({
      orderBy: { sortOrder: 'asc' },
    });
    const counts = await this.activeCountsByCategory();
    const dtos = categories.map((c) =>
      mapCategory({ ...c, productCount: counts.get(c.id) ?? 0 }),
    );
    await this.cache.setJson(cacheKey, dtos, CACHE_TTL_SECONDS);
    return dtos;
  }

  async getCategoryWithProducts(
    slug: string,
    rawQuery: unknown,
  ): Promise<{ category: CategoryDto } & ListResponse<ProductListItemDto>> {
    const category = await this.prisma.category.findUnique({ where: { slug } });
    if (!category) {
      throw new NotFoundException(`Category '${slug}' not found`);
    }
    const query = parseProductQuery(rawQuery);
    const rows = (await this.loadRows()).filter(
      (r) => r.dto.categorySlug === slug,
    );
    const counts = await this.activeCountsByCategory();
    const list = paginate(this.sortDtos(rows, query), query.page, query.limit);
    return {
      category: mapCategory({
        ...category,
        productCount: counts.get(category.id) ?? 0,
      }),
      ...list,
    };
  }

  async listCollections(): Promise<CollectionDto[]> {
    const collections = await this.prisma.collection.findMany({
      orderBy: { name: 'asc' },
    });
    const counts = await this.activeCountsByCollection();
    return collections.map((c) =>
      mapCollection({ ...c, productCount: counts.get(c.id) ?? 0 }),
    );
  }

  async getCollectionWithProducts(
    slug: string,
    rawQuery: unknown,
  ): Promise<{ collection: CollectionDto } & ListResponse<ProductListItemDto>> {
    const collection = await this.prisma.collection.findUnique({
      where: { slug },
    });
    if (!collection) {
      throw new NotFoundException(`Collection '${slug}' not found`);
    }
    const query = parseProductQuery(rawQuery);
    const rows = (await this.loadRows()).filter((r) =>
      r.dto.collectionSlugs.includes(slug),
    );
    const counts = await this.activeCountsByCollection();
    const list = paginate(this.sortDtos(rows, query), query.page, query.limit);
    return {
      collection: mapCollection({
        ...collection,
        productCount: counts.get(collection.id) ?? 0,
      }),
      ...list,
    };
  }

  // ─── Facets ──────────────────────────────────────────────────────────────

  async getFacets(): Promise<FacetsResponse> {
    const cacheKey = 'catalog:facets';
    const cached = await this.cache.getJson<FacetsResponse>(cacheKey);
    if (cached) return cached;
    const rows = await this.loadRows();

    const categoryMap = new Map<string, { slug: string; name: string; count: number }>();
    const colorMap = new Map<string, { name: string; hex: string; count: number }>();
    const sizeMap = new Map<string, number>();
    const collectionMap = new Map<string, { slug: string; name: string; count: number }>();
    let min = Number.POSITIVE_INFINITY;
    let max = 0;

    for (const { raw, dto } of rows) {
      const cat = categoryMap.get(dto.categorySlug) ?? {
        slug: dto.categorySlug,
        name: raw.category.name,
        count: 0,
      };
      cat.count += 1;
      categoryMap.set(dto.categorySlug, cat);

      for (const color of dto.colors) {
        const entry = colorMap.get(color.name) ?? { ...color, count: 0 };
        entry.count += 1;
        colorMap.set(color.name, entry);
      }
      for (const size of dto.sizes) {
        sizeMap.set(size, (sizeMap.get(size) ?? 0) + 1);
      }
      for (const entry of raw.collections ?? []) {
        const col = (entry as { collection?: { slug: string; name: string } })
          .collection;
        if (!col) continue;
        const agg = collectionMap.get(col.slug) ?? {
          slug: col.slug,
          name: col.name,
          count: 0,
        };
        agg.count += 1;
        collectionMap.set(col.slug, agg);
      }
      min = Math.min(min, dto.priceCents);
      max = Math.max(max, dto.priceCents);
    }

    const facets: FacetsResponse = {
      categories: [...categoryMap.values()],
      colors: [...colorMap.values()],
      sizes: [...sizeMap.entries()].map(([value, count]) => ({ value, count })),
      priceRangeCents: {
        min: rows.length ? min : 0,
        max: rows.length ? max : 0,
      },
      collections: [...collectionMap.values()],
    };
    await this.cache.setJson(cacheKey, facets, CACHE_TTL_SECONDS);
    return facets;
  }

  // ─── Internals ───────────────────────────────────────────────────────────

  private async loadRows(): Promise<ProductRow[]> {
    const products = await this.prisma.product.findMany({
      where: { active: true },
      include: PRODUCT_INCLUDE,
    });
    return products.map((p) => {
      const raw = p as unknown as ProductWithRelations;
      return { raw, dto: mapProductListItem(raw) };
    });
  }

  /**
   * Filter semantics mirror apps/web applyFilters exactly:
   * search = name + brandLine + category (name and slug) contains, ci;
   * colors/sizes match variant values; maxPriceCents caps priceCents;
   * inStock = any variant stock > 0; onSale = compareAt > price.
   */
  private applyQuery(rows: ProductRow[], query: ParsedProductQuery): ProductListItemDto[] {
    const q = query.q?.trim().toLowerCase() ?? '';
    const filtered = rows.filter(({ raw, dto }) => {
      if (q) {
        const hay =
          `${raw.name} ${raw.brandLine} ${raw.category.name} ${raw.category.slug}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (
        query.categories?.length &&
        !query.categories.includes(dto.categorySlug)
      )
        return false;
      if (
        query.collections?.length &&
        !dto.collectionSlugs.some((s) => query.collections!.includes(s))
      )
        return false;
      if (
        query.colors?.length &&
        !dto.colors.some((c) =>
          query.colors!.some(
            (wanted) => wanted.toLowerCase() === c.name.toLowerCase(),
          ),
        )
      )
        return false;
      if (
        query.sizes?.length &&
        !dto.sizes.some((s) => query.sizes!.includes(s))
      )
        return false;
      if (query.maxPriceCents != null && dto.priceCents > query.maxPriceCents)
        return false;
      if (query.inStockOnly && !dto.inStock) return false;
      if (query.onSaleOnly && !computeOnSale(raw)) return false;
      return true;
    });
    return this.sortDtos(filtered, query);
  }

  private sortDtos(
    rows: ProductRow[],
    query: ParsedProductQuery,
  ): ProductListItemDto[] {
    return sortProducts(
      rows.map((r) => r.dto),
      query.sort,
    );
  }

  private async activeCountsByCategory(): Promise<Map<string, number>> {
    const groups = await this.prisma.product.groupBy({
      by: ['categoryId'],
      where: { active: true },
      _count: { _all: true },
    });
    return new Map(groups.map((g) => [g.categoryId, g._count._all]));
  }

  private async activeCountsByCollection(): Promise<Map<string, number>> {
    const groups = await this.prisma.productCollection.groupBy({
      by: ['collectionId'],
      where: { product: { active: true } },
      _count: { _all: true },
    });
    return new Map(groups.map((g) => [g.collectionId, g._count._all]));
  }
}
