import { fetchNewArrivals } from "@/lib/services/catalog";
import { ProductCard } from "@/components/product/ProductCard";
import { SectionHeading } from "./SectionHeading";

export async function NewArrivals() {
  const products = await fetchNewArrivals(4);

  return (
    <section className="lux-section bg-ivory">
      <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
        <SectionHeading
          index="04"
          kicker="New In"
          title="Just arrived at the atelier"
          href="/shop?sort=newest"
          linkLabel="Shop new in"
        />
        <div className="grid grid-cols-2 gap-x-4 gap-y-14 sm:gap-x-5 lg:grid-cols-4">
          {products.map((product) => (
            <ProductCard key={product.slug} product={product} />
          ))}
        </div>
      </div>
    </section>
  );
}
