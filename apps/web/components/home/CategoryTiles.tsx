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
    <section className="bg-ivory py-20 sm:py-28">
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
              className="group relative block overflow-hidden bg-linen focus-visible:ring-2 focus-visible:ring-bronze focus-visible:outline-none"
              aria-label={`${category.name} — ${counts.get(category.slug) ?? 0} pieces`}
            >
              <div className="relative aspect-[3/4] w-full overflow-hidden">
                <Image
                  src={category.image}
                  alt={category.name}
                  fill
                  sizes="(min-width: 1024px) 25vw, 50vw"
                  className="object-cover transition-transform duration-700 ease-out group-hover:scale-105"
                />
                <div
                  aria-hidden="true"
                  className="absolute inset-x-0 bottom-0 h-2/5 bg-black/45 [mask-image:linear-gradient(to_top,black,transparent)]"
                />
                <div className="absolute inset-x-0 bottom-0 flex items-end justify-between p-4 sm:p-5">
                  <div>
                    <h3 className="font-display text-xl text-ivory sm:text-2xl">
                      {category.name}
                    </h3>
                    <p className="mt-1 text-xs font-medium tracking-[0.18em] text-ivory/80 uppercase">
                      {counts.get(category.slug) ?? 0} pieces
                    </p>
                  </div>
                  <ArrowUpRight
                    className="size-5 shrink-0 text-ivory transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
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
