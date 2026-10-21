"use client";

import Link from "next/link";
import { ArrowRight, Heart, ShoppingBag } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ProductCard } from "@/components/product/ProductCard";
import { productBySlug } from "@/lib/data/products";
import type { Product } from "@/lib/data/types";
import { useMounted } from "@/lib/hooks/use-mounted";
import { useStore } from "@/lib/store/use-store";

export function defaultSize(product: Product): string {
  return product.sizes?.[0] ?? "One Size";
}

export function defaultColor(product: Product): string {
  const colors: unknown = product.colors;
  if (typeof colors === "string") return colors;
  if (Array.isArray(colors) && colors.length > 0) {
    const first: unknown = colors[0];
    if (typeof first === "string") return first;
    if (first && typeof first === "object" && "name" in first) {
      return String((first as { name: unknown }).name);
    }
  }
  return "As shown";
}

export function WishlistClient() {
  const mounted = useMounted();
  const wishlist = useStore((s) => s.wishlist);
  const addToCart = useStore((s) => s.addToCart);

  if (!mounted) {
    return (
      <div className="mx-auto w-full max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <Skeleton className="h-10 w-56" />
        <div className="mt-8 grid grid-cols-2 gap-5 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="aspect-[3/4] w-full" />
          ))}
        </div>
      </div>
    );
  }

  const products = wishlist
    .map((slug) => productBySlug(slug))
    .filter((p): p is Product => Boolean(p));

  if (products.length === 0) {
    return (
      <div className="mx-auto flex w-full max-w-7xl flex-col items-center px-4 py-24 text-center sm:px-6 lg:px-8">
        <span className="flex size-16 items-center justify-center rounded-full bg-parchment">
          <Heart className="size-7 text-clay" />
        </span>
        <h1 className="mt-6 font-display text-4xl text-ink">
          Nothing saved yet
        </h1>
        <p className="mt-3 max-w-md text-clay">
          Tap the heart on any piece to keep it here — a quiet shortlist for
          the things you are still deciding on.
        </p>
        <Link
          href="/shop"
          className="mt-8 inline-flex h-11 items-center gap-2 bg-ink px-6 text-sm font-semibold text-ivory transition-colors hover:bg-ink-2"
        >
          Discover the collection <ArrowRight className="size-4" />
        </Link>
      </div>
    );
  }

  function moveAllToBag() {
    for (const product of products) {
      addToCart(product, defaultSize(product), defaultColor(product), 1);
    }
    toast.success(
      `${products.length} ${products.length === 1 ? "piece" : "pieces"} added to your bag.`,
    );
  }

  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="kicker text-bronze-deep">Wishlist</p>
          <h1 className="mt-3 font-display text-5xl font-medium tracking-tight text-ink">
            Saved for later ({products.length})
          </h1>
        </div>
        <Button
          type="button"
          onClick={moveAllToBag}
          className="h-11 rounded-none bg-ink px-6 text-ivory hover:bg-ink-2"
        >
          <ShoppingBag className="size-4" /> Move all to bag
        </Button>
      </div>
      <div className="mt-10 grid grid-cols-2 gap-5 lg:grid-cols-4">
        {products.map((product) => (
          <ProductCard key={product.slug} product={product} />
        ))}
      </div>
    </div>
  );
}
