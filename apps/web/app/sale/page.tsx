import type { Metadata } from "next";
import { ProductCard } from "@/components/product/ProductCard";
import { PROMO_CODES } from "@/lib/data/content";
import { fetchSaleProducts } from "@/lib/services/catalog";
import { CopyCodeButton } from "./_components/CopyCodeButton";

/** Sale stock/prices come from the live catalogue — refresh every minute. */
export const revalidate = 60;

export const metadata: Metadata = {
  title: "The Atelier Event — Sale",
  description:
    "The VELORA Atelier Event: up to 40% off icons and end-of-season pieces from the permanent collection. Limited time, prices as marked.",
};

export default async function SalePage() {
  const products = await fetchSaleProducts();

  return (
    <div>
      <section className="bg-ink text-ivory">
        <div className="mx-auto w-full max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
          <p className="kicker text-bronze-soft">Limited time</p>
          <h1 className="mt-4 font-display text-5xl sm:text-6xl">
            The Atelier Event
          </h1>
          <p className="mt-4 max-w-xl text-lg text-ivory/75">
            Up to 40% off icons and end-of-season pieces. When they are gone,
            they return to the archive — we do not restock the event.
          </p>
        </div>
      </section>

      <section className="mx-auto w-full max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <h2 className="font-display text-2xl text-ink">Event codes</h2>
        <p className="mt-2 text-sm text-clay">
          Stack a code on top of marked-down prices — codes apply at the bag.
        </p>
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {PROMO_CODES.map((promo) => (
            <article
              key={promo.code}
              className="flex flex-col justify-between bg-ink p-6 text-ivory"
            >
              <div>
                <p className="font-display text-3xl tracking-wide">{promo.code}</p>
                <p className="mt-2 text-sm text-ivory/75">{promo.description}</p>
                {promo.percentOff ? (
                  <p className="mt-3 text-sm font-semibold text-bronze-soft">
                    {promo.percentOff}% off your order
                  </p>
                ) : null}
              </div>
              <div className="mt-6">
                <CopyCodeButton code={promo.code} />
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="mx-auto w-full max-w-7xl px-4 pb-16 sm:px-6 lg:px-8">
        <div className="flex items-end justify-between gap-4">
          <h2 className="font-display text-2xl text-ink">
            In the event ({products.length})
          </h2>
        </div>
        {products.length === 0 ? (
          <p className="mt-8 border border-ink/10 bg-cream px-6 py-10 text-center text-clay">
            The event pieces have sold through. The permanent collection is
            always open — visit the shop for pieces that never go on sale.
          </p>
        ) : (
          <div className="mt-8 grid grid-cols-2 gap-5 lg:grid-cols-4">
            {products.map((product) => (
              <ProductCard key={product.slug} product={product} />
            ))}
          </div>
        )}
        <p className="mt-8 text-sm text-clay">
          Prices as marked. Codes apply at the bag. Sale pieces can be returned
          within 60 days, as always.
        </p>
      </section>
    </div>
  );
}
