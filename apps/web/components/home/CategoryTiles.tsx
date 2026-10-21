import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { fetchCategories, fetchProducts } from "@/lib/services/catalog";
import { SectionHeading } from "./SectionHeading";

export async function CategoryTiles() {
  const [categories, products] = await Promise.all([
    fetchCategories(),
    fetchProducts(),
  ]);

  const counts = new Map<string, number>();
  for (const product of products) {
    counts.set(product.category, (counts.get(product.category) ?? 0) + 1);
  }

  return (
    <section className="lux-section bg-ivory">
      <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
        <SectionHeading
          index="01"
          kicker="Shop by Category"
          title="Four wardrobes, one language"
        />
        <div className="grid grid-cols-2 gap-4 sm:gap-5 lg:grid-cols-4">
          {categories.map((category) => (
            <Link
              key={category.slug}
              href={`/category/${category.slug}`}
              className="group relative block overflow-hidden bg-linen shadow-[0_18px_45px_-24px_rgba(12,10,7,0.4)] transition-shadow duration-500 hover:shadow-[0_35px_70px_-25px_rgba(12,10,7,0.5)] focus-visible:ring-2 focus-visible:ring-bronze focus-visible:outline-none"
              aria-label={`${category.name} — ${counts.get(category.slug) ?? 0} pieces`}
            >
              <div className="relative aspect-[3/4] w-full overflow-hidden">
                <Image
                  src={category.image}
                  alt={category.name}
                  fill
                  sizes="(min-width: 1024px) 25vw, 50vw"
                  className="object-cover transition-transform duration-[1200ms] ease-out group-hover:scale-110"
                />
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-gradient-to-t from-noir/90 via-noir/20 to-transparent"
                />
                <div className="absolute inset-x-0 bottom-0 flex items-end justify-between p-4 sm:p-5">
                  <div>
                    <h3 className="font-display text-2xl text-ivory sm:text-3xl">
                      {category.name}
                    </h3>
                    <p className="mt-1 text-xs font-bold tracking-[0.22em] text-champagne uppercase">
                      {counts.get(category.slug) ?? 0} pieces
                    </p>
                  </div>
                  <ArrowUpRight
                    className="size-10 shrink-0 border border-ivory/40 p-2.5 text-ivory transition-all duration-300 group-hover:border-gold group-hover:bg-gold group-hover:text-noir"
                    aria-hidden="true"
                  />
                </div>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
