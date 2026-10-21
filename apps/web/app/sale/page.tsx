import type { Metadata } from "next";
import { ProductCard } from "@/components/product/ProductCard";
import { PROMO_CODES } from "@/lib/data/content";
import { fetchSaleProducts } from "@/lib/services/catalog";
import { CopyCodeButton } from "./_components/CopyCodeButton";
import { PageHero } from "@/components/layout/PageHero";
import { SITE_IMAGES } from "@/lib/data/content";

export const metadata: Metadata = {
  title: "The Atelier Event — Sale",
  description:
    "The VELORA Atelier Event: up to 40% off icons and end-of-season pieces from the permanent collection. Limited time, prices as marked.",
};

export default async function SalePage() {
  const products = await fetchSaleProducts();

  return (
    <div>
      <PageHero
        kicker="Limited time — The Atelier Event"
        title={
          <>
            Up to <span className="text-gold-grad italic">40% off</span> icons
          </>
        }
        image={SITE_IMAGES.promoBand}
        watermark="Event"
        description="Icons and end-of-season pieces from the permanent collection. When they are gone, they return to the archive — we do not restock the event."
        meta={
          <>
            <span>{products.length} pieces in the event</span>
            <span aria-hidden="true" className="text-gold">◆</span>
            <span>Codes stack at the bag</span>
            <span aria-hidden="true" className="text-gold">◆</span>
            <span>60-day returns, as always</span>
          </>
        }
      />

      <section className="mx-auto w-full max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <h2 className="font-display text-2xl text-ink">Event codes</h2>
        <p className="mt-2 text-sm text-clay">
          Stack a code on top of marked-down prices — codes apply at the bag.
        </p>
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {PROMO_CODES.map((promo) => (
            <article
              key={promo.code}
              className="flex flex-col justify-between border border-gold/25 bg-noir p-6 text-ivory shadow-[0_20px_45px_-24px_rgba(12,10,7,0.5)]"
            >
              <div>
                <p className="text-gold-grad font-display text-3xl tracking-wide">{promo.code}</p>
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
