import { fetchBestsellers } from "@/lib/services/catalog";
import { ProductCard } from "@/components/product/ProductCard";
import { SectionHeading } from "./SectionHeading";

export async function Bestsellers() {
  const products = await fetchBestsellers(8);

  return (
    <section className="bg-ivory py-20 sm:py-28">
      <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
        <SectionHeading
          index="03"
          kicker="Bestsellers"
          title="Loved, worn, re-ordered"
          href="/shop"
          linkLabel="View all"
        />
        <div className="grid grid-cols-2 gap-x-4 gap-y-10 sm:gap-x-5 lg:grid-cols-4">
          {products.map((product, i) => (
            <ProductCard key={product.slug} product={product} priority={i < 4} />
          ))}
        </div>
      </div>
    </section>
  );
}
