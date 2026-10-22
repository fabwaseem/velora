"use client";

import { useEffect, useState } from "react";

import type { Product } from "@/lib/data/types";
import { useMounted } from "@/lib/hooks/use-mounted";
import { fetchProductBySlug } from "@/lib/services/catalog";
import { useStore } from "@/lib/store/use-store";

import { DragRail } from "./DragRail";
import { ProductCard } from "./ProductCard";

export interface RecentlyViewedRailProps {
  /** Slug to omit from the rail (e.g. the product currently being viewed). */
  excludeSlug?: string;
}

/**
 * Horizontal rail of the shopper's recently viewed pieces. Slugs come from
 * the persisted store; product data is loaded through the catalogue service
 * so it works in both API and mock modes. Renders nothing until at least
 * two pieces remain (after exclusion) and hides itself on load failure.
 */
export function RecentlyViewedRail({ excludeSlug }: RecentlyViewedRailProps) {
  const mounted = useMounted();
  const recentlyViewed = useStore((s) => s.recentlyViewed);
  const [products, setProducts] = useState<Product[]>([]);

  const slugs = recentlyViewed.filter((slug) => slug !== excludeSlug);
  const slugKey = slugs.join(",");

  useEffect(() => {
    if (!mounted || slugKey === "") return;
    let alive = true;
    Promise.all(
      slugKey.split(",").map((slug) =>
        fetchProductBySlug(slug).catch(() => null),
      ),
    )
      .then((found) => {
        if (!alive) return;
        setProducts(
          found.filter((product): product is Product => product !== null),
        );
      })
      .catch(() => {
        if (alive) setProducts([]);
      });
    return () => {
      alive = false;
    };
  }, [mounted, slugKey]);

  if (!mounted || products.length < 1) return null;

  return (
    <section aria-label="Recently viewed" className="mt-20 sm:mt-24">
      <div className="mb-10">
        <p className="kicker text-clay">
          <span className="text-bronze">Recently Viewed</span>
        </p>
        <h2 className="mt-3 font-display text-3xl font-medium tracking-tight text-ink sm:text-4xl">
          Pick up where you left off
        </h2>
      </div>
      <DragRail>
        {products.map((product) => (
          <div key={product.slug} className="w-56 shrink-0 sm:w-64">
            <ProductCard product={product} />
          </div>
        ))}
      </DragRail>
    </section>
  );
}

export default RecentlyViewedRail;
