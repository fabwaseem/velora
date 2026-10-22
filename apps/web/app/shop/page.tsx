import type { Metadata } from "next";
import Link from "next/link";
import { SearchX } from "lucide-react";
import {
  fetchCategories,
  fetchCollections,
  fetchProducts,
} from "@/lib/services/catalog";
import { applyFilters, parseFilters, toFilterIndex } from "@/lib/shop/filter";
import type { Product } from "@/lib/data/types";
import { ProductCard } from "@/components/product/ProductCard";
import { FilterPanel, type FilterColour } from "@/components/shop/FilterPanel";
import { SortSelect } from "@/components/shop/SortSelect";
import { ActiveFilterChips } from "@/components/shop/ActiveFilterChips";
import { MobileFilterSheet } from "@/components/shop/MobileFilterSheet";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "Shop All",
  description:
    "The full VELORA catalogue — considered pieces for women, men, accessories and footwear, in natural fibres and timeless silhouettes.",
};

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function productColours(product: Product): FilterColour[] {
  return product.colors.map((colour) => ({ name: colour.name, hex: colour.hex }));
}

export default async function ShopPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const sp = await searchParams;
  const filters = parseFilters(sp);

  const [allProducts, categories, collections] = await Promise.all([
    fetchProducts(),
    fetchCategories(),
    fetchCollections(),
  ]);

  const results = applyFilters(allProducts, filters);

  const categoryCounts: Record<string, number> = {};
  const collectionCounts: Record<string, number> = {};
  const brandCounts: Record<string, number> = {};
  for (const product of allProducts) {
    categoryCounts[product.category] =
      (categoryCounts[product.category] ?? 0) + 1;
    brandCounts[product.brandLine] = (brandCounts[product.brandLine] ?? 0) + 1;
    for (const collectionSlug of product.collectionSlugs) {
      collectionCounts[collectionSlug] =
        (collectionCounts[collectionSlug] ?? 0) + 1;
    }
  }

  const sizes = Array.from(
    new Set(allProducts.flatMap((product) => product.sizes ?? []))
  );
  const colourMap = new Map<string, FilterColour>();
  for (const product of allProducts) {
    for (const colour of productColours(product)) {
      if (!colourMap.has(colour.name)) colourMap.set(colour.name, colour);
    }
  }

  const labels: Record<string, string> = {};
  for (const category of categories) labels[category.slug] = category.name;
  for (const collection of collections) labels[collection.slug] = collection.name;

  const panel = (idPrefix: string) => (
    <FilterPanel
      filters={filters}
      counts={{
        categories: categoryCounts,
        collections: collectionCounts,
        brands: brandCounts,
      }}
      sizes={sizes}
      colors={Array.from(colourMap.values())}
      categoryLabels={labels}
      collectionLabels={labels}
      idPrefix={idPrefix}
    />
  );

  return (
    <div className="bg-ivory">
      <header className="border-b border-ink/10 bg-parchment">
        <div className="mx-auto w-full max-w-7xl px-4 py-14 sm:px-6 sm:py-16 lg:px-8">
          <p className="kicker text-bronze-deep">The Catalogue</p>
          <div className="mt-3 flex flex-wrap items-end justify-between gap-4">
            <h1 className="font-display text-5xl font-medium tracking-tight text-ink sm:text-6xl">
              Shop All
            </h1>
            <p className="text-sm text-clay" role="status">
              {results.length} {results.length === 1 ? "piece" : "pieces"}
            </p>
          </div>
          <p className="mt-4 max-w-xl leading-relaxed text-clay">
            Every piece in the house — cut from natural fibres, finished by
            hand, and made to be kept.
          </p>
        </div>
      </header>

      <div className="mx-auto w-full max-w-7xl px-4 py-10 sm:px-6 sm:py-12 lg:px-8">
        <div className="grid gap-10 lg:grid-cols-[260px_1fr]">
          <aside className="hidden lg:block">
            <div className="scrollbar-thin sticky top-28 max-h-[calc(100dvh-8.5rem)] overflow-y-auto overscroll-contain pr-3 pb-2">
              {panel("desktop")}
            </div>
          </aside>

          <div>
            <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
              <MobileFilterSheet
                filters={filters}
                countIndex={toFilterIndex(allProducts)}
                counts={{
                  categories: categoryCounts,
                  collections: collectionCounts,
                  brands: brandCounts,
                }}
                sizes={sizes}
                colors={Array.from(colourMap.values())}
                categoryLabels={labels}
                collectionLabels={labels}
                idPrefix="mobile"
              />
              <p className="text-sm text-clay lg:hidden" role="status">
                {results.length} {results.length === 1 ? "piece" : "pieces"}
              </p>
              <div className="hidden lg:block">
                <SortSelect sort={filters.sort} />
              </div>
            </div>

            <div className="mb-8">
              <ActiveFilterChips filters={filters} labels={labels} />
            </div>

            {results.length > 0 ? (
              <div className="grid grid-cols-2 gap-x-4 gap-y-10 sm:gap-x-5 md:grid-cols-3">
                {results.map((product) => (
                  <ProductCard key={product.slug} product={product} />
                ))}
              </div>
            ) : (
              <div className="flex flex-col items-center border border-dashed border-ink/15 bg-cream px-6 py-20 text-center">
                <SearchX className="size-10 text-taupe" aria-hidden="true" />
                <h2 className="mt-5 font-display text-2xl text-ink">
                  No pieces match those filters
                </h2>
                <p className="mt-2 max-w-sm text-sm leading-relaxed text-clay">
                  Try widening the price range or removing a filter or two —
                  the right piece is in here somewhere.
                </p>
                <Button
                  render={<Link href="/shop" />}
                  className="mt-7 h-11 rounded-none bg-ink px-6 text-sm font-semibold text-ivory hover:bg-ink-2"
                >
                  Clear all filters
                </Button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
