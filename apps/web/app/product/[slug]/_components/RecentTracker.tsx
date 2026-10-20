"use client";

import { useEffect } from "react";
import { PRODUCTS } from "@/lib/data/products";
import { useStore } from "@/lib/store/use-store";
import { useMounted } from "@/lib/hooks/use-mounted";
import { ProductCard } from "@/components/product/ProductCard";

export interface RecentTrackerProps {
  slug: string;
}

export function RecentTracker({ slug }: RecentTrackerProps) {
  const mounted = useMounted();
  const pushRecent = useStore((state) => state.pushRecent);
  const recent = useStore((state) => state.recent);

  useEffect(() => {
    pushRecent(slug);
  }, [slug, pushRecent]);

  if (!mounted) return null;

  const recentProducts = (recent ?? [])
    .filter((recentSlug) => recentSlug !== slug)
    .map((recentSlug) => PRODUCTS.find((product) => product.slug === recentSlug))
    .filter((product) => product !== undefined)
    .slice(0, 4);

  if (recentProducts.length === 0) return null;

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
      <div className="grid grid-cols-2 gap-x-4 gap-y-10 sm:gap-x-5 lg:grid-cols-4">
        {recentProducts.map((product) => (
          <ProductCard key={product.slug} product={product} />
        ))}
      </div>
    </section>
  );
}
