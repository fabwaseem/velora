import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { fetchCollections } from "@/lib/services/catalog";
import type { Collection } from "@/lib/data/types";
import { SectionHeading } from "./SectionHeading";

function CollectionCard({
  collection,
  large = false,
}: {
  collection: Collection;
  large?: boolean;
}) {
  return (
    <Link
      href={`/collections/${collection.slug}`}
      className="group relative block overflow-hidden bg-linen focus-visible:ring-2 focus-visible:ring-bronze focus-visible:outline-none"
      aria-label={`Explore the ${collection.name} collection`}
    >
      <div
        className={`relative w-full overflow-hidden ${
          large ? "aspect-[16/10] lg:aspect-auto lg:h-full lg:min-h-[540px]" : "aspect-[16/10] lg:aspect-auto lg:h-full"
        }`}
      >
        <Image
          src={collection.image}
          alt={collection.name}
          fill
          sizes={large ? "(min-width: 1024px) 58vw, 100vw" : "(min-width: 1024px) 42vw, 100vw"}
          className="object-cover transition-transform duration-[1200ms] ease-out group-hover:scale-110"
        />
        <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-noir/90 via-noir/25 to-transparent" /><div aria-hidden="true" className="absolute inset-4 border border-ivory/20" />
        <div className="absolute inset-x-0 bottom-0 p-6 sm:p-8">
          <p className="kicker inline-flex border border-gold/50 bg-noir/40 px-3 py-1.5 text-champagne backdrop-blur-sm">{collection.season}</p>
          <h3
            className={`mt-2 font-display text-ivory ${
              large ? "text-4xl sm:text-5xl" : "text-3xl"
            }`}
          >
            {collection.name}
          </h3>
          <p className="mt-2 max-w-md text-sm leading-relaxed text-ivory/85">
            {collection.tagline}
          </p>
          <span className="mt-5 inline-flex h-10 items-center gap-2 bg-ivory px-5 text-[11px] font-bold tracking-[0.22em] text-ink uppercase transition-colors duration-300 group-hover:bg-gold group-hover:text-noir">
            Explore
            <ArrowRight
              className="size-4 transition-transform group-hover:translate-x-1"
              aria-hidden="true"
            />
          </span>
        </div>
      </div>
    </Link>
  );
}

export async function FeaturedCollections() {
  const collections = (await fetchCollections()).slice(0, 3);
  const first = collections[0];
  if (!first) return null;
  const rest = collections.slice(1);

  return (
    <section className="lux-section bg-cream">
      <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
        <SectionHeading
          index="02"
          kicker="Collections"
          title="Stories in cloth"
          href="/shop"
          linkLabel="Shop all pieces"
        />
        <div className="grid grid-cols-1 gap-4 sm:gap-5 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <CollectionCard collection={first} large />
          </div>
          <div className="grid grid-cols-1 gap-4 sm:gap-5 lg:col-span-5">
            {rest.map((collection) => (
              <CollectionCard key={collection.slug} collection={collection} />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
