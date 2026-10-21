"use client";

import { useEffect, useState } from "react";

import { ProductCard } from "@/components/product/ProductCard";
import type { Product } from "@/lib/data/types";
import {
  fetchProductBySlug,
  fetchProducts,
  fetchRelatedProducts,
} from "@/lib/services/catalog";
import { useStore } from "@/lib/store/use-store";

/**
 * "Pairs well with your bag" — cart upsells from real catalogue data:
 * related products of the first bag item, topped up with cross-category
 * complements, ranked by units sold. Anything already in the bag or
 * saved for later is excluded (re-checked at render time, so a piece
 * disappears as soon as it is added). Renders nothing for an empty bag
 * or when the catalogue offers no candidates.
 */
export function CartUpsells() {
  const cart = useStore((s) => s.cart);
  const savedForLater = useStore((s) => s.savedForLater);
  const [candidates, setCandidates] = useState<Product[]>([]);

  const firstSlug = cart[0]?.slug;

  useEffect(() => {
    if (!firstSlug) {
      setCandidates([]);
      return;
    }
    let alive = true;
    void (async () => {
      try {
        const anchor = await fetchProductBySlug(firstSlug);
        const bagSlugs = new Set(cart.map((l) => l.slug));
        const related = anchor
          ? await fetchRelatedProducts(anchor, 8).catch(() => [])
          : [];
        const all = await fetchProducts().catch(() => [] as Product[]);
        const complements = anchor
          ? all.filter((p) => p.category !== anchor.category)
          : all;
        const seen = new Set<string>(bagSlugs);
        const pool: Product[] = [];
        for (const p of [...related, ...complements]) {
          if (seen.has(p.slug)) continue;
          seen.add(p.slug);
          pool.push(p);
        }
        pool.sort((a, b) => b.soldCount - a.soldCount);
        if (alive) setCandidates(pool.slice(0, 4));
      } catch {
        if (alive) setCandidates([]);
      }
    })();
    return () => {
      alive = false;
    };
    // Refetch only when the anchor item changes; bag/saved exclusions are
    // applied again at render time below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [firstSlug]);

  if (cart.length === 0) return null;

  const excluded = new Set<string>([
    ...cart.map((l) => l.slug),
    ...savedForLater.map((l) => l.slug),
  ]);
  const visible = candidates.filter((p) => !excluded.has(p.slug)).slice(0, 4);
  if (visible.length === 0) return null;

  return (
    <section aria-label="Pairs well with your bag" className="mt-16">
      <p className="kicker text-bronze-deep">Complete the look</p>
      <h2 className="mt-2 font-display text-3xl text-ink">
        Pairs well with your bag
      </h2>
      <div className="mt-8 grid grid-cols-2 gap-4 sm:gap-5 lg:grid-cols-4">
        {visible.map((product) => (
          <ProductCard key={product.slug} product={product} />
        ))}
      </div>
    </section>
  );
}

export default CartUpsells;
