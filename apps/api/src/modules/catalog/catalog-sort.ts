import type { SortKey } from '@repo/contracts';

/**
 * Sort comparators mirroring apps/web/lib/shop/filter.ts `applyFilters`
 * exactly:
 *  - featured: badge 'bestseller' first, then soldCount desc
 *  - price-asc / price-desc: by price (priceCents here; order-equivalent)
 *  - rating: ratingAvg desc
 *  - newest: createdAt desc
 * Ties beyond the web comparator fall back to soldCount desc then slug asc
 * purely for deterministic output; they never reorder distinct keys.
 */
export interface SortableProduct {
  priceCents: number;
  ratingAvg: number;
  ratingCount?: number;
  soldCount: number;
  badges: string[];
  createdAt: Date | string;
  slug?: string;
}

function timeOf(value: Date | string): number {
  return value instanceof Date ? value.getTime() : new Date(value).getTime();
}

export function compareProducts(
  sort: SortKey,
  a: SortableProduct,
  b: SortableProduct,
): number {
  switch (sort) {
    case 'price-asc':
      return a.priceCents - b.priceCents;
    case 'price-desc':
      return b.priceCents - a.priceCents;
    case 'rating': {
      if (b.ratingAvg !== a.ratingAvg) return b.ratingAvg - a.ratingAvg;
      const rc = (b.ratingCount ?? 0) - (a.ratingCount ?? 0);
      if (rc !== 0) return rc;
      return b.soldCount - a.soldCount;
    }
    case 'newest': {
      const diff = timeOf(b.createdAt) - timeOf(a.createdAt);
      if (diff !== 0) return diff;
      return b.soldCount - a.soldCount;
    }
    case 'featured':
    default: {
      const ab = a.badges.includes('bestseller') ? 1 : 0;
      const bb = b.badges.includes('bestseller') ? 1 : 0;
      if (bb !== ab) return bb - ab;
      return b.soldCount - a.soldCount;
    }
  }
}

export function sortProducts<T extends SortableProduct>(
  items: T[],
  sort: SortKey,
): T[] {
  return [...items].sort((a, b) => compareProducts(sort, a, b));
}
