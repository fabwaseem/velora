import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SearchX } from "lucide-react";
import {
  fetchCategory,
  fetchCollections,
  fetchProducts,
} from "@/lib/services/catalog";
import { fetchStoreSettings } from "@/lib/services/storefront";
import { JsonLd } from "@/components/seo/JsonLd";
import { breadcrumbJsonLd, siteBaseUrl } from "@/lib/seo";
import { applyFilters, parseFilters, toFilterIndex } from "@/lib/shop/filter";
import { formatPrice } from "@/lib/format";
import type { CategorySlug, Product } from "@/lib/data/types";
import { ProductCard } from "@/components/product/ProductCard";
import { FilterPanel, type FilterColour } from "@/components/shop/FilterPanel";
import { SortSelect } from "@/components/shop/SortSelect";
import { ActiveFilterChips } from "@/components/shop/ActiveFilterChips";
import { MobileFilterSheet } from "@/components/shop/MobileFilterSheet";
import { Button } from "@/components/ui/button";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";

type Params = Promise<{ slug: string }>;
type SearchParams = Promise<Record<string, string | string[] | undefined>>;

// Rendered per-request so catalogue edits in the admin console are
// reflected immediately (see product page note).
export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Params;
}): Promise<Metadata> {
  const { slug } = await params;
  const category = await fetchCategory(slug);
  if (!category) return { title: "Category not found" };
  return {
    title: category.name,
    description: category.description,
    alternates: { canonical: `/category/${category.slug}` },
    openGraph: {
      title: `${category.name} · VELORA`,
      description: category.description,
      images: [category.image],
    },
  };
}

function productColours(product: Product): FilterColour[] {
  return product.colors.map((colour) => ({ name: colour.name, hex: colour.hex }));
}

export default async function CategoryPage({
  params,
  searchParams,
}: {
  params: Params;
  searchParams: SearchParams;
}) {
  const { slug } = await params;
  const category = await fetchCategory(slug);
  if (!category) notFound();

  const sp = await searchParams;
  const filters = parseFilters(sp, {
    categories: [slug as CategorySlug],
  });

  const [allProducts, collections, settings] = await Promise.all([
    fetchProducts(),
    fetchCollections(),
    fetchStoreSettings(),
  ]);

  const categoryProducts = allProducts.filter(
    (product) => product.category === slug
  );
  const results = applyFilters(categoryProducts, filters);
  const minPrice =
    categoryProducts.length > 0
      ? Math.min(...categoryProducts.map((product) => product.price))
      : null;

  const collectionCounts: Record<string, number> = {};
  const brandCounts: Record<string, number> = {};
  for (const product of categoryProducts) {
    brandCounts[product.brandLine] = (brandCounts[product.brandLine] ?? 0) + 1;
    for (const collectionSlug of product.collectionSlugs) {
      collectionCounts[collectionSlug] =
        (collectionCounts[collectionSlug] ?? 0) + 1;
    }
  }

  const sizes = Array.from(
    new Set(categoryProducts.flatMap((product) => product.sizes ?? []))
  );
  const colourMap = new Map<string, FilterColour>();
  for (const product of categoryProducts) {
    for (const colour of productColours(product)) {
      if (!colourMap.has(colour.name)) colourMap.set(colour.name, colour);
    }
  }

  const labels: Record<string, string> = { [category.slug]: category.name };
  for (const collection of collections) labels[collection.slug] = collection.name;

  const panel = (idPrefix: string) => (
    <FilterPanel
      filters={filters}
      counts={{ categories: {}, collections: collectionCounts, brands: brandCounts }}
      lockCategory
      sizes={sizes}
      colors={Array.from(colourMap.values())}
      collectionLabels={labels}
      idPrefix={idPrefix}
    />
  );

  return (
    <div className="bg-ivory">
      <JsonLd
        data={breadcrumbJsonLd(siteBaseUrl(settings), [
          { name: "Home", path: "/" },
          { name: category.name, path: `/category/${category.slug}` },
        ])}
      />
      <header className="relative flex min-h-[46dvh] items-end overflow-hidden bg-ink">
        <Image
          src={category.image}
          alt=""
          fill
          priority
          sizes="100vw"
          className="object-cover opacity-70"
        />
        <div aria-hidden="true" className="absolute inset-0 bg-black/40" />
        <div className="relative mx-auto w-full max-w-7xl px-4 pt-28 pb-12 sm:px-6 lg:px-8">
          <Breadcrumb aria-label="Breadcrumb" className="text-ivory/75">
            <BreadcrumbList className="text-ivory/75">
              <BreadcrumbItem>
                <BreadcrumbLink
                  render={<Link href="/" />}
                  className="hover:text-ivory"
                >
                  Home
                </BreadcrumbLink>
              </BreadcrumbItem>
              <BreadcrumbSeparator className="text-ivory/50" />
              <BreadcrumbItem>
                <BreadcrumbPage className="text-ivory">
                  {category.name}
                </BreadcrumbPage>
              </BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>
          <h1 className="mt-5 font-display text-6xl font-medium tracking-tight text-ivory sm:text-7xl">
            {category.name}
          </h1>
          <p className="mt-3 font-display text-xl text-bronze-soft italic sm:text-2xl">
            {category.tagline}
          </p>
          <p className="mt-4 max-w-xl leading-relaxed text-ivory/85">
            {category.editorial}
          </p>
          <p className="mt-6 flex flex-wrap gap-x-6 gap-y-2 text-sm font-medium tracking-wide text-ivory/80 uppercase">
            <span>
              {categoryProducts.length}{" "}
              {categoryProducts.length === 1 ? "piece" : "pieces"}
            </span>
            {minPrice !== null ? (
              <span>From {formatPrice(minPrice)}</span>
            ) : null}
          </p>
        </div>
      </header>

      <div className="mx-auto w-full max-w-7xl px-4 py-10 sm:px-6 sm:py-12 lg:px-8">
        <div className="grid gap-10 lg:grid-cols-[260px_1fr]">
          <aside className="hidden lg:block">
            <div className="scrollbar-thin sticky top-28 max-h-[calc(100dvh-8.5rem)] overflow-y-auto overscroll-contain pr-3 pb-2">
              {panel("cat-desktop")}
            </div>
          </aside>

          <div>
            <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
              <MobileFilterSheet
                filters={filters}
                countIndex={toFilterIndex(categoryProducts)}
                counts={{
                  categories: {},
                  collections: collectionCounts,
                  brands: brandCounts,
                }}
                lockCategory
                sizes={sizes}
                colors={Array.from(colourMap.values())}
                collectionLabels={labels}
                idPrefix="cat-mobile"
              />
              <p className="text-sm text-clay" role="status">
                {results.length} {results.length === 1 ? "piece" : "pieces"}
              </p>
              <div className="hidden lg:block">
                <SortSelect sort={filters.sort} />
              </div>
            </div>

            <div className="mb-8">
              <ActiveFilterChips filters={filters} lockCategory labels={labels} />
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
                  Try widening the price range or removing a filter or two.
                </p>
                <Button
                  render={<Link href={`/category/${category.slug}`} />}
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
