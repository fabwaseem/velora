import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  fetchCategories,
  fetchProductBySlug,
  fetchRelatedProducts,
  fetchReviews,
} from "@/lib/services/catalog";
import { ProductCard } from "@/components/product/ProductCard";
import { PairsWellWith } from "@/components/product/PairsWellWith";
import { RecordRecentlyViewed } from "@/components/product/RecordRecentlyViewed";
import { RecentlyViewedRail } from "@/components/product/RecentlyViewedRail";
import {
  fetchPaymentMethods,
  fetchStoreSettings,
} from "@/lib/services/storefront";
import { JsonLd } from "@/components/seo/JsonLd";
import {
  breadcrumbJsonLd,
  productJsonLd,
  siteBaseUrl,
} from "@/lib/seo";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { Separator } from "@/components/ui/separator";
import { Gallery } from "./_components/Gallery";
import { BuyPanel } from "./_components/BuyPanel";
import { Reviews } from "./_components/Reviews";
import { StickyBar } from "./_components/StickyBar";

type Params = Promise<{ slug: string }>;

// Catalogue data must never go stale: admin edits/deletes hit the API
// cache immediately, so this page renders per-request (SSR) instead of
// being statically baked at build time.
export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Params;
}): Promise<Metadata> {
  const { slug } = await params;
  const product = await fetchProductBySlug(slug);
  if (!product) return { title: "Piece not found" };
  return {
    title: product.name,
    description: product.description,
    alternates: { canonical: `/product/${product.slug}` },
    openGraph: {
      title: `${product.name} · VELORA`,
      description: product.description,
      images: product.images[0] ? [product.images[0].src] : undefined,
    },
  };
}

export default async function ProductPage({ params }: { params: Params }) {
  const { slug } = await params;
  const product = await fetchProductBySlug(slug);
  if (!product) notFound();

  const [reviews, related, categories, settings, apiPayMethods] =
    await Promise.all([
      fetchReviews(slug),
      fetchRelatedProducts(product, 4),
      fetchCategories(),
      fetchStoreSettings(),
      fetchPaymentMethods(),
    ]);
  const category = categories.find((item) => item.slug === product.category);
  // Real payment methods from the public checkout endpoint; when the API
  // is unreachable (mock mode) fall back to the three methods checkout
  // offers there.
  const paymentMethods =
    apiPayMethods.length > 0
      ? apiPayMethods.map((method) => ({
          kind: method.kind,
          label: method.label,
        }))
      : [
          { kind: "card", label: "Card" },
          { kind: "bank", label: "Direct Bank Deposit" },
          { kind: "cod", label: "Cash on Delivery" },
        ];

  const base = siteBaseUrl(settings);
  const structuredData = [
    productJsonLd(product, {
      base,
      currency: settings?.currency || "USD",
      categoryName: category?.name,
    }),
    breadcrumbJsonLd(base, [
      { name: "Home", path: "/" },
      ...(category
        ? [{ name: category.name, path: `/category/${category.slug}` }]
        : []),
      { name: product.name, path: `/product/${product.slug}` },
    ]),
  ];

  return (
    <div className="bg-ivory">
      {structuredData.map((data, index) => (
        <JsonLd key={index} data={data} />
      ))}
      <div className="mx-auto w-full max-w-7xl px-4 pt-8 sm:px-6 lg:px-8">
        <Breadcrumb aria-label="Breadcrumb">
          <BreadcrumbList>
            <BreadcrumbItem>
              <BreadcrumbLink render={<Link href="/" />}>Home</BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            {category ? (
              <>
                <BreadcrumbItem>
                  <BreadcrumbLink
                    render={<Link href={`/category/${category.slug}`} />}
                  >
                    {category.name}
                  </BreadcrumbLink>
                </BreadcrumbItem>
                <BreadcrumbSeparator />
              </>
            ) : null}
            <BreadcrumbItem>
              <BreadcrumbPage>{product.name}</BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>

        <div className="mt-8 grid gap-10 lg:grid-cols-2 lg:gap-14">
          <Gallery product={product} />
          <BuyPanel
            product={product}
            categoryName={category?.name}
            previews={related.slice(0, 3)}
            paymentMethods={paymentMethods}
            storeSettings={
              settings
                ? {
                    freeShipThreshold: settings.freeShipThresholdCents / 100,
                    returnsWindowDays: settings.returnsWindowDays,
                  }
                : null
            }
          />
        </div>

        <Separator className="my-16 bg-ink/10 sm:my-20" />

        <Reviews product={product} initialReviews={reviews} />

        {related.length > 0 ? (
          <section aria-label="Related pieces" className="mt-20 sm:mt-24">
            <div className="mb-10">
              <p className="kicker text-clay">
                <span className="text-bronze">Complete the Wardrobe</span>
              </p>
              <h2 className="mt-3 font-display text-3xl font-medium tracking-tight text-ink sm:text-4xl">
                You may also consider
              </h2>
            </div>
            <div className="grid grid-cols-2 gap-x-4 gap-y-10 sm:gap-x-5 lg:grid-cols-4">
              {related.map((item) => (
                <ProductCard key={item.slug} product={item} />
              ))}
            </div>
          </section>
        ) : null}

        <PairsWellWith
          product={product}
          excludeSlugs={related.map((item) => item.slug)}
        />

        <RecordRecentlyViewed slug={product.slug} />
        <RecentlyViewedRail excludeSlug={product.slug} />

        <StickyBar product={product} />

        <div className="pb-20 sm:pb-24" />
      </div>
    </div>
  );
}
