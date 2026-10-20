import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SearchX } from "lucide-react";
import { fetchCollection, fetchCollections } from "@/lib/services/catalog";
import type { Product } from "@/lib/data/types";
import { ProductCard } from "@/components/product/ProductCard";
import { Button } from "@/components/ui/button";

type Params = Promise<{ slug: string }>;

export async function generateStaticParams() {
  const collections = await fetchCollections();
  return collections.map((collection) => ({ slug: collection.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Params;
}): Promise<Metadata> {
  const { slug } = await params;
  const data = await fetchCollection(slug);
  if (!data) return { title: "Collection not found" };
  const { collection } = data;
  return {
    title: collection.name,
    description: collection.description ?? collection.tagline,
    openGraph: {
      title: `${collection.name} · VELORA`,
      description: collection.tagline,
      images: [collection.image],
    },
  };
}

function ProductGrid({ products }: { products: Product[] }) {
  return (
    <div className="grid grid-cols-2 gap-x-4 gap-y-10 sm:gap-x-5 lg:grid-cols-4">
      {products.map((product) => (
        <ProductCard key={product.slug} product={product} />
      ))}
    </div>
  );
}

export default async function CollectionPage({ params }: { params: Params }) {
  const { slug } = await params;
  const data = await fetchCollection(slug);
  if (!data) notFound();
  const { collection, products } = data;

  const lead = products.slice(0, 4);
  const rest = products.slice(4);
  const showStory = rest.length > 0;

  return (
    <div className="bg-ivory">
      <header className="mx-auto w-full max-w-7xl px-4 pt-16 sm:px-6 sm:pt-20 lg:px-8">
        <p className="kicker text-bronze-deep">{collection.season}</p>
        <h1 className="mt-4 font-display text-5xl font-medium tracking-tight text-ink sm:text-7xl">
          {collection.name}
        </h1>
        <p className="mt-5 font-display text-2xl leading-snug text-clay italic sm:text-3xl">
          {collection.tagline}
        </p>
        {collection.description ? (
          <p className="mt-5 max-w-2xl leading-relaxed text-clay">
            {collection.description}
          </p>
        ) : null}
        <p className="mt-6 text-sm font-medium tracking-wide text-clay uppercase">
          {products.length} {products.length === 1 ? "piece" : "pieces"}
        </p>
      </header>

      <div className="mx-auto w-full max-w-7xl px-4 pt-10 sm:px-6 lg:px-8">
        <div className="relative aspect-[16/8] w-full overflow-hidden bg-linen sm:aspect-[21/9]">
          <Image
            src={collection.image}
            alt={collection.name}
            fill
            priority
            sizes="100vw"
            className="object-cover"
          />
        </div>
      </div>

      <div className="mx-auto w-full max-w-7xl px-4 py-14 sm:px-6 sm:py-16 lg:px-8">
        {products.length === 0 ? (
          <div className="flex flex-col items-center border border-dashed border-ink/15 bg-cream px-6 py-20 text-center">
            <SearchX className="size-10 text-taupe" aria-hidden="true" />
            <h2 className="mt-5 font-display text-2xl text-ink">
              This collection is still being made
            </h2>
            <p className="mt-2 max-w-sm text-sm leading-relaxed text-clay">
              The atelier has not released any pieces from this collection yet.
              Browse the full catalogue in the meantime.
            </p>
            <Button
              render={<Link href="/shop" />}
              className="mt-7 h-11 rounded-none bg-ink px-6 text-sm font-semibold text-ivory hover:bg-ink-2"
            >
              Shop all pieces
            </Button>
          </div>
        ) : (
          <>
            <ProductGrid products={showStory ? lead : products} />
            {showStory ? (
              <>
                <figure className="my-16 bg-parchment px-6 py-12 text-center sm:px-12 sm:py-16">
                  <p className="kicker text-bronze-deep">
                    From the atelier journal
                  </p>
                  <blockquote className="mx-auto mt-5 max-w-3xl font-display text-2xl leading-snug text-ink italic sm:text-4xl">
                    “{collection.tagline} — every piece in {collection.name}{" "}
                    begins as cloth on the atelier table, and nothing leaves
                    until it earns its place in a wardrobe for life.”
                  </blockquote>
                  <figcaption className="mt-6 text-xs font-medium tracking-[0.2em] text-clay uppercase">
                    The VELORA Atelier · {collection.season}
                  </figcaption>
                </figure>
                <ProductGrid products={rest} />
              </>
            ) : null}
          </>
        )}
      </div>
    </div>
  );
}
