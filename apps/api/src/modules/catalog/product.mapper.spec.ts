import {
  computeInStock,
  computeOnSale,
  mapProductDetail,
  mapProductListItem,
  type ProductWithRelations,
} from './product.mapper.js';

function fakeProduct(
  overrides: Partial<ProductWithRelations> = {},
): ProductWithRelations {
  return {
    id: 'p1',
    slug: 'sculpted-wool-coat',
    name: 'Sculpted Wool Coat',
    brandLine: 'Atelier Line',
    description: 'A coat.',
    details: ['Wool'],
    fabric: '80% wool',
    priceCents: 89000,
    compareAtPriceCents: 109000,
    ratingAvg: 4.9,
    ratingCount: 312,
    soldCount: 1840,
    badges: ['bestseller'],
    isNew: false,
    createdAt: new Date('2026-08-20T00:00:00.000Z'),
    category: { id: 'c1', slug: 'women', name: 'Women' },
    images: [
      { id: 'i2', src: 'b.jpg', alt: 'B', sortOrder: 2 },
      { id: 'i0', src: 'a.jpg', alt: 'A', sortOrder: 0 },
      { id: 'i1', src: 'c.jpg', alt: 'C', sortOrder: 1 },
    ],
    variants: [
      { id: 'v1', size: 'M', colorName: 'Camel', colorHex: '#C19A6B', sku: 'SKU1', priceCents: null, stock: 0 },
      { id: 'v2', size: 'S', colorName: 'Camel', colorHex: '#C19A6B', sku: 'SKU2', priceCents: 89000, stock: 3 },
      { id: 'v3', size: 'M', colorName: 'Black', colorHex: '#111111', sku: 'SKU3', priceCents: 91000, stock: 0 },
      { id: 'v4', size: 'L', colorName: 'Black', colorHex: '#111111', sku: 'SKU4', priceCents: 91000, stock: 0 },
    ],
    collections: [
      { collection: { id: 'col1', slug: 'autumn-edit', name: 'Autumn Edit' } },
      { collection: { id: 'col2', slug: 'modern-tailoring', name: 'Modern Tailoring' } },
    ],
    attributes: [
      { attributeValue: { value: 'Italy', attribute: { name: 'Origin' } } },
    ],
    ...overrides,
  };
}

describe('mapProductListItem', () => {
  it('dedupes colors in first-seen order with their hex', () => {
    const dto = mapProductListItem(fakeProduct());
    expect(dto.colors).toEqual([
      { name: 'Camel', hex: '#C19A6B' },
      { name: 'Black', hex: '#111111' },
    ]);
  });

  it('dedupes sizes in first-seen order', () => {
    const dto = mapProductListItem(fakeProduct());
    expect(dto.sizes).toEqual(['M', 'S', 'L']);
  });

  it('sorts images by sortOrder and maps src to url', () => {
    const dto = mapProductListItem(fakeProduct());
    expect(dto.images.map((i) => i.url)).toEqual(['a.jpg', 'c.jpg', 'b.jpg']);
  });

  it('maps money, rating, category and collection slugs', () => {
    const dto = mapProductListItem(fakeProduct());
    expect(dto.priceCents).toBe(89000);
    expect(dto.compareAtPriceCents).toBe(109000);
    expect(dto.ratingAvg).toBe(4.9);
    expect(dto.ratingCount).toBe(312);
    expect(dto.categorySlug).toBe('women');
    expect(dto.collectionSlugs).toEqual(['autumn-edit', 'modern-tailoring']);
    expect(dto.createdAt).toBe('2026-08-20T00:00:00.000Z');
  });

  it('omits compareAtPriceCents when null', () => {
    const dto = mapProductListItem(fakeProduct({ compareAtPriceCents: null }));
    expect(dto.compareAtPriceCents).toBeUndefined();
  });

  it('inStock is true when any variant has stock > 0', () => {
    expect(mapProductListItem(fakeProduct()).inStock).toBe(true);
  });

  it('inStock is false when every variant is out of stock', () => {
    const p = fakeProduct();
    p.variants = p.variants!.map((v) => ({ ...v, stock: 0 }));
    expect(mapProductListItem(p).inStock).toBe(false);
    expect(computeInStock(p.variants)).toBe(false);
  });

  it('inStock is false with no variants', () => {
    expect(mapProductListItem(fakeProduct({ variants: [] })).inStock).toBe(false);
  });
});

describe('computeOnSale', () => {
  it('is true only when compareAt exceeds price', () => {
    expect(computeOnSale({ priceCents: 100, compareAtPriceCents: 150 })).toBe(true);
    expect(computeOnSale({ priceCents: 100, compareAtPriceCents: 100 })).toBe(false);
    expect(computeOnSale({ priceCents: 100, compareAtPriceCents: null })).toBe(false);
    expect(computeOnSale({ priceCents: 100 })).toBe(false);
  });
});

describe('mapProductDetail', () => {
  it('includes description, attributes and variants with price fallback', () => {
    const dto = mapProductDetail(fakeProduct());
    expect(dto.description).toBe('A coat.');
    expect(dto.attributes).toEqual([{ name: 'Origin', value: 'Italy' }]);
    expect(dto.variants).toHaveLength(4);
    // v1 has null variant price -> falls back to the product price.
    expect(dto.variants[0].priceCents).toBe(89000);
    expect(dto.variants[2].priceCents).toBe(91000);
    expect(dto.variants[0].inStock).toBe(false);
    expect(dto.variants[1].inStock).toBe(true);
  });
});
