"use client";

import Link from "next/link";
import { ArrowRight, Heart, ShoppingBag } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ProductCard } from "@/components/product/ProductCard";
import {
  defaultColor,
  defaultSize,
} from "@/app/wishlist/_components/WishlistClient";
import { productBySlug } from "@/lib/data/products";
import type { Product } from "@/lib/data/types";
import { useMounted } from "@/lib/hooks/use-mounted";
import { useStore } from "@/lib/store/use-store";

export default function AccountWishlistPage() {
  const mounted = useMounted();
  const wishlist = useStore((s) => s.wishlist);
  const addToCart = useStore((s) => s.addToCart);

  if (!mounted) {
    return (
      <div>
        <Skeleton className="h-10 w-48" />
        <div className="mt-8 grid grid-cols-2 gap-5 lg:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="aspect-[3/4] w-full" />
          ))}
        </div>
      </div>
    );
  }

  const products = wishlist
    .map((slug) => productBySlug(slug))
    .filter((p): p is Product => Boolean(p));

  function moveAllToBag() {
    for (const product of products) {
      addToCart(product, defaultSize(product), defaultColor(product), 1);
    }
    toast.success(
      `${products.length} ${products.length === 1 ? "piece" : "pieces"} added to your bag.`,
    );
  }

  return (
    <div>
      <p className="kicker text-bronze-deep">Your account</p>
      <div className="mt-2 flex flex-wrap items-end justify-between gap-4">
        <h1 className="font-display text-4xl text-ink">
          Wishlist ({products.length})
        </h1>
        {products.length > 0 && (
          <Button
            type="button"
            onClick={moveAllToBag}
            className="h-11 rounded-none bg-ink px-5 text-ivory hover:bg-ink-2"
          >
            <ShoppingBag className="size-4" /> Move all to bag
          </Button>
        )}
      </div>

      {products.length === 0 ? (
        <div className="mt-8 flex flex-col items-center border border-ink/10 bg-cream px-6 py-14 text-center">
          <Heart className="size-10 text-taupe" />
          <h2 className="mt-4 font-display text-2xl text-ink">Nothing saved yet</h2>
          <p className="mt-2 max-w-sm text-clay">
            Tap the heart on any piece and it will wait for you here.
          </p>
          <Link
            href="/shop"
            className="mt-6 inline-flex h-11 items-center gap-2 bg-ink px-6 text-sm font-semibold text-ivory transition-colors hover:bg-ink-2"
          >
            Discover the collection <ArrowRight className="size-4" />
          </Link>
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-2 gap-5 lg:grid-cols-3">
          {products.map((product) => (
            <ProductCard key={product.slug} product={product} />
          ))}
        </div>
      )}
    </div>
  );
}
