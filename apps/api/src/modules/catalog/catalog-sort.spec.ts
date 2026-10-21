import { compareProducts, sortProducts, type SortableProduct } from './catalog-sort.js';
import { paginate, parseProductQuery } from './catalog-query.js';

function item(partial: Partial<SortableProduct> & { slug: string }): SortableProduct {
  return {
    priceCents: 1000,
    ratingAvg: 4,
    ratingCount: 10,
    soldCount: 0,
    badges: [],
    createdAt: '2026-01-01T00:00:00.000Z',
    ...partial,
  };
}

describe('sortProducts', () => {
  it('featured: bestseller badge first, then soldCount desc', () => {
    const items = [
      item({ slug: 'plain-popular', soldCount: 900 }),
      item({ slug: 'bestseller-low', badges: ['bestseller'], soldCount: 10 }),
      item({ slug: 'bestseller-high', badges: ['bestseller'], soldCount: 50 }),
      item({ slug: 'plain-mid', soldCount: 100 }),
    ];
    const sorted = sortProducts(items, 'featured');
    expect(sorted.map((i) => i.slug)).toEqual([
      'bestseller-high',
      'bestseller-low',
      'plain-popular',
      'plain-mid',
    ]);
  });

  it('price-asc and price-desc order by priceCents', () => {
    const items = [
      item({ slug: 'b', priceCents: 200 }),
      item({ slug: 'a', priceCents: 100 }),
      item({ slug: 'c', priceCents: 300 }),
    ];
    expect(sortProducts(items, 'price-asc').map((i) => i.slug)).toEqual(['a', 'b', 'c']);
    expect(sortProducts(items, 'price-desc').map((i) => i.slug)).toEqual(['c', 'b', 'a']);
    expect(compareProducts('price-asc', items[0], items[1])).toBeGreaterThan(0);
  });

  it('rating orders by ratingAvg desc', () => {
    const items = [
      item({ slug: 'low', ratingAvg: 3.5 }),
      item({ slug: 'high', ratingAvg: 4.9 }),
      item({ slug: 'mid', ratingAvg: 4.2 }),
    ];
    expect(sortProducts(items, 'rating').map((i) => i.slug)).toEqual(['high', 'mid', 'low']);
  });

  it('newest orders by createdAt desc', () => {
    const items = [
      item({ slug: 'old', createdAt: '2025-01-01T00:00:00.000Z' }),
      item({ slug: 'new', createdAt: '2026-09-01T00:00:00.000Z' }),
      item({ slug: 'mid', createdAt: '2026-03-01T00:00:00.000Z' }),
    ];
    expect(sortProducts(items, 'newest').map((i) => i.slug)).toEqual(['new', 'mid', 'old']);
  });

  it('does not mutate the input array', () => {
    const items = [item({ slug: 'b', priceCents: 2 }), item({ slug: 'a', priceCents: 1 })];
    sortProducts(items, 'price-asc');
    expect(items.map((i) => i.slug)).toEqual(['b', 'a']);
  });
});

describe('parseProductQuery', () => {
  it('applies defaults: page 1, limit 24, sort featured', () => {
    const q = parseProductQuery({});
    expect(q.page).toBe(1);
    expect(q.limit).toBe(24);
    expect(q.sort).toBe('featured');
  });

  it('accepts limit as alias of pageSize and caps at 60', () => {
    expect(parseProductQuery({ limit: '10' }).limit).toBe(10);
    expect(parseProductQuery({ limit: '500' }).limit).toBe(60);
    expect(parseProductQuery({ pageSize: '30' }).limit).toBe(30);
  });

  it('parses CSV filter params via the contracts schema', () => {
    const q = parseProductQuery({ categories: 'women,men', sizes: 'S,M', maxPriceCents: '5000' });
    expect(q.categories).toEqual(['women', 'men']);
    expect(q.sizes).toEqual(['S', 'M']);
    expect(q.maxPriceCents).toBe(5000);
  });

  it('rejects invalid sort with BadRequestException', () => {
    expect(() => parseProductQuery({ sort: 'bogus' })).toThrow();
  });
});

describe('paginate', () => {
  it('slices and reports totals in both shapes', () => {
    const res = paginate([1, 2, 3, 4, 5], 2, 2);
    expect(res.items).toEqual([3, 4]);
    expect(res.total).toBe(5);
    expect(res.page).toBe(2);
    expect(res.limit).toBe(2);
    expect(res.totalPages).toBe(3);
    expect(res.pagination).toEqual({ page: 2, pageSize: 2, total: 5, totalPages: 3 });
  });
});
