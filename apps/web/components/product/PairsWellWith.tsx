import type { Product } from "@/lib/data/types";
import { fetchProducts } from "@/lib/services/catalog";

import { ProductCard } from "./ProductCard";

export interface PairsWellWithProps {
  /** The product being viewed. */
  product: Product;
  /** Slugs already shown elsewhere on the page (e.g. related products). */
  excludeSlugs?: string[];
}

/**
 * "Pairs well with" — complementary pieces from DIFFERENT categories
 * than the current product (footwear/accessories to complete an outfit),
 * ranked by units sold. Rendered in the same horizontal rail style as
 * RecentlyViewedRail. Renders nothing when the catalogue cannot offer at
 * least three genuinely cross-category pieces — never pads with
 * duplicates or same-category filler.
 */
export async function PairsWellWith({
  product,
  excludeSlugs = [],
}: PairsWellWithProps) {
  let all: Product[] = [];
  try {
    all = await fetchProducts();
  } catch {
    return null;
  }

  const excluded = new Set<string>([product.slug, ...excludeSlugs]);
  const pieces = all
    .filter(
      (candidate) =>
        candidate.category !== product.category &&
        !excluded.has(candidate.slug),
    )
    .sort((a, b) => b.soldCount - a.soldCount)
    .slice(0, 8);

  if (pieces.length < 3) return null;

  return (
    <section aria-label="Pairs well with" className="mt-20 sm:mt-24">
      <div className="mb-10">
        <p className="kicker text-clay">
          <span className="text-bronze">Pairs Well With</span>
        </p>
        <h2 className="mt-3 font-display text-3xl font-medium tracking-tight text-ink sm:text-4xl">
          Complete the look
        </h2>
      </div>
      <div className="-mx-4 overflow-x-auto px-4 pb-2 sm:mx-0 sm:px-0">
        <div className="flex gap-4 sm:gap-5">
          {pieces.map((piece) => (
            <div key={piece.slug} className="w-56 shrink-0 sm:w-64">
              <ProductCard product={piece} />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

export default PairsWellWith;
