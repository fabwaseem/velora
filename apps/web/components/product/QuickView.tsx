"use client";

import { useEffect, useState } from "react";

import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Minus, Plus, ShoppingBag, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { toast } from "sonner";

import { Skeleton } from "@/components/ui/skeleton";
import type { Product } from "@/lib/data/types";
import { fetchProductBySlug } from "@/lib/services/catalog";
import { useStore } from "@/lib/store/use-store";
import { cn } from "@/lib/utils";

import { Price } from "./Price";
import { RatingStars } from "./RatingStars";

function QuickViewBody({ slug, onClose }: { slug: string; onClose: () => void }) {
  const addToCart = useStore((s) => s.addToCart);
  const setCartOpen = useStore((s) => s.setCartOpen);

  const [product, setProduct] = useState<Product | null>(null);
  const [failed, setFailed] = useState(false);
  const [imageIndex, setImageIndex] = useState(0);
  const [selectedColor, setSelectedColor] = useState<string | null>(null);
  const [selectedSize, setSelectedSize] = useState<string | null>(null);
  const [qty, setQty] = useState(1);

  useEffect(() => {
    let alive = true;
    fetchProductBySlug(slug)
      .then((found) => {
        if (!alive) return;
        if (found) setProduct(found);
        else setFailed(true);
      })
      .catch(() => {
        if (alive) setFailed(true);
      });
    return () => {
      alive = false;
    };
  }, [slug]);

  if (failed) {
    return (
      <div className="min-h-0 flex-1 overflow-y-auto px-8 py-16 text-center">
        <p className="font-display text-2xl text-ink">This piece is no longer available</p>
        <p className="mx-auto mt-2 max-w-sm text-sm text-clay">
          It may have sold out or been retired from the catalogue. Browse the
          shop for something similar.
        </p>
        <button
          type="button"
          onClick={onClose}
          className="mt-6 bg-ink px-7 py-3 text-xs font-semibold tracking-[0.2em] text-ivory uppercase transition-colors hover:bg-bronze-deep"
        >
          Continue shopping
        </button>
      </div>
    );
  }

  if (!product) {
    return (
      <div
        className="grid min-h-0 w-full flex-1 overflow-y-auto sm:grid-cols-2"
        aria-label="Loading quick view"
      >
        <Skeleton className="aspect-[3/4] w-full rounded-none bg-linen" />
        <div className="space-y-4 p-6 sm:p-8">
          <Skeleton className="h-3 w-1/3 rounded-none bg-linen" />
          <Skeleton className="h-8 w-4/5 rounded-none bg-linen" />
          <Skeleton className="h-4 w-1/4 rounded-none bg-linen" />
          <Skeleton className="h-6 w-1/3 rounded-none bg-linen" />
          <Skeleton className="h-16 w-full rounded-none bg-linen" />
          <Skeleton className="h-12 w-full rounded-none bg-linen" />
        </div>
      </div>
    );
  }

  const color = selectedColor ?? product.colors[0]?.name ?? "Default";
  const size =
    selectedSize ??
    product.sizes[Math.min(1, product.sizes.length - 1)] ??
    product.sizes[0] ??
    "One Size";
  const activeImage = product.images[imageIndex] ?? product.images[0];

  const handleAddToBag = () => {
    if (!product.inStock) return;
    addToCart(product, size, color, qty);
    toast.success("Added to bag", { description: product.name });
    onClose();
    setCartOpen(true);
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col sm:grid sm:grid-cols-2 sm:overflow-y-auto">
      {/* Gallery — on phones the image is capped so the details (and the
          sticky buy footer) are reachable without a long scroll. */}
      <div className="shrink-0 bg-linen sm:shrink">
        <div className="relative w-full overflow-hidden max-sm:h-[38dvh] sm:aspect-[3/4]">
          {activeImage ? (
            <Image
              key={activeImage.src}
              src={activeImage.src}
              alt={activeImage.alt || product.name}
              fill
              sizes="(max-width: 640px) 100vw, 448px"
              className="object-cover"
            />
          ) : null}
        </div>
        {product.images.length > 1 ? (
          <div className="flex gap-2.5 p-3" role="tablist" aria-label="Product images">
            {product.images.map((image, i) => (
              <button
                key={image.src}
                type="button"
                role="tab"
                aria-selected={i === imageIndex}
                aria-label={`View image ${i + 1} of ${product.name}`}
                onClick={() => setImageIndex(i)}
                className={cn(
                  "relative aspect-[3/4] w-14 shrink-0 overflow-hidden bg-ivory transition",
                  i === imageIndex
                    ? "ring-2 ring-bronze ring-offset-2 ring-offset-linen"
                    : "opacity-70 hover:opacity-100",
                )}
              >
                <Image
                  src={image.src}
                  alt=""
                  fill
                  sizes="56px"
                  className="object-cover"
                />
              </button>
            ))}
          </div>
        ) : null}
      </div>

      {/* Details — scrolls internally on phones; on sm+ the whole panel
          scrolls as one, as before. */}
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto p-6 sm:overflow-visible sm:p-8">
        <p className="kicker text-clay">{product.brandLine}</p>
        <h2 className="mt-2 font-display text-3xl leading-tight font-medium text-ink">
          {product.name}
        </h2>
        <div className="mt-3 flex items-center gap-2">
          <RatingStars rating={product.rating} size={14} />
          <span className="text-xs text-clay">
            {product.rating.toFixed(1)} · {product.reviewCount}{" "}
            {product.reviewCount === 1 ? "review" : "reviews"}
          </span>
        </div>
        <div className="mt-4">
          <Price price={product.price} compareAtPrice={product.compareAtPrice} size="lg" />
        </div>
        <p className="mt-4 line-clamp-3 leading-relaxed text-clay">
          {product.description}
        </p>

        {product.colors.length > 0 ? (
          <fieldset className="mt-6">
            <legend className="text-sm font-semibold text-ink">
              Colour — <span className="font-normal text-clay">{color}</span>
            </legend>
            <div className="mt-3 flex flex-wrap gap-2.5">
              {product.colors.map((colour) => {
                const selected = colour.name === color;
                return (
                  <button
                    key={colour.name}
                    type="button"
                    aria-pressed={selected}
                    aria-label={`Select colour ${colour.name}`}
                    title={colour.name}
                    onClick={() => setSelectedColor(colour.name)}
                    className="group flex size-11 items-center justify-center rounded-full"
                  >
                    <span
                      aria-hidden="true"
                      className={cn(
                        "size-9 rounded-full border transition",
                        selected
                          ? "ring-2 ring-bronze ring-offset-2 ring-offset-ivory"
                          : "border-ink/20 group-hover:border-ink/50",
                      )}
                      style={{ backgroundColor: colour.hex }}
                    />
                  </button>
                );
              })}
            </div>
          </fieldset>
        ) : null}

        {product.sizes.length > 0 ? (
          <fieldset className="mt-6">
            <legend className="text-sm font-semibold text-ink">Size</legend>
            <div className="mt-3 flex flex-wrap gap-2">
              {product.sizes.map((option) => {
                const selected = option === size;
                return (
                  <button
                    key={option}
                    type="button"
                    aria-pressed={selected}
                    aria-label={`Select size ${option}`}
                    onClick={() => setSelectedSize(option)}
                    className={cn(
                      "inline-flex h-12 min-w-11 items-center justify-center border px-3 text-sm font-semibold transition-colors",
                      selected
                        ? "border-ink bg-ink text-ivory"
                        : "border-ink/20 bg-cream text-ink hover:border-ink",
                    )}
                  >
                    {option}
                  </button>
                );
              })}
            </div>
          </fieldset>
        ) : null}

        <p className="mt-6 flex items-center gap-2.5 text-sm" role="status">
          <span
            aria-hidden="true"
            className={cn(
              "size-2 rounded-full",
              product.inStock ? "bg-bronze" : "bg-oxblood",
            )}
          />
          {product.inStock ? (
            <span className="text-ink">In stock — ships within 24 hours</span>
          ) : (
            <span className="text-oxblood">Sold out</span>
          )}
        </p>

        {/* In-body buy row — sm+ only; on phones the sticky footer
            below carries price + Add to Bag. */}
        <div className="mt-5 flex items-stretch gap-3 max-sm:hidden">
          <div className="flex h-12 items-center border border-ink/20 bg-cream">
            <button
              type="button"
              aria-label="Decrease quantity"
              onClick={() => setQty((value) => Math.max(1, value - 1))}
              disabled={qty <= 1}
              className="flex h-full w-12 items-center justify-center text-ink transition hover:bg-linen disabled:opacity-40"
            >
              <Minus className="size-4" aria-hidden="true" />
            </button>
            <span
              className="w-7 text-center text-sm font-semibold"
              aria-label={`Quantity ${qty}`}
              role="status"
            >
              {qty}
            </span>
            <button
              type="button"
              aria-label="Increase quantity"
              onClick={() => setQty((value) => Math.min(9, value + 1))}
              disabled={qty >= 9}
              className="flex h-full w-12 items-center justify-center text-ink transition hover:bg-linen disabled:opacity-40"
            >
              <Plus className="size-4" aria-hidden="true" />
            </button>
          </div>
          <button
            type="button"
            onClick={handleAddToBag}
            disabled={!product.inStock}
            className="flex h-12 flex-1 items-center justify-center gap-2 bg-ink px-5 text-sm font-semibold text-ivory transition-all hover:bg-bronze-deep active:scale-[0.98] disabled:opacity-50"
          >
            <ShoppingBag className="size-4" aria-hidden="true" />
            {product.inStock ? "Add to Bag" : "Sold Out"}
          </button>
        </div>

        <Link
          href={`/product/${product.slug}`}
          onClick={onClose}
          className="mt-6 inline-flex items-center gap-2 text-xs font-semibold tracking-[0.18em] text-bronze-deep uppercase underline-offset-4 hover:underline"
        >
          View full details
          <ArrowRight size={14} />
        </Link>
      </div>

      {/* Mobile buy footer — always in reach while the details scroll.
          It fires the same handleAddToBag as the in-body button; since
          the quantity stepper lives in that (sm+) row, phones add the
          chosen size/colour at quantity 1 — the same contract as the
          product card's quick add. Hidden on sm+. */}
      <div className="flex shrink-0 items-center gap-3 border-t border-ink/10 bg-ivory px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:hidden">
        <Price
          price={product.price}
          compareAtPrice={product.compareAtPrice}
          size="sm"
        />
        <button
          type="button"
          onClick={handleAddToBag}
          disabled={!product.inStock}
          className="flex h-12 flex-1 items-center justify-center gap-2 bg-ink px-4 text-sm font-semibold text-ivory transition-all hover:bg-bronze-deep active:scale-[0.98] disabled:opacity-50"
        >
          <ShoppingBag className="size-4" aria-hidden="true" />
          {product.inStock ? "Add to Bag" : "Sold Out"}
        </button>
      </div>
    </div>
  );
}

export function QuickView() {
  const quickViewSlug = useStore((s) => s.quickViewSlug);
  const setQuickViewSlug = useStore((s) => s.setQuickViewSlug);
  const close = () => setQuickViewSlug(null);

  // Escape closes.
  useEffect(() => {
    if (!quickViewSlug) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setQuickViewSlug(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [quickViewSlug, setQuickViewSlug]);

  return (
    <AnimatePresence>
      {quickViewSlug ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Quick view"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="absolute inset-0 bg-ink/40 backdrop-blur-sm"
            onClick={close}
          />
          <motion.div
            initial={{ opacity: 0, y: 24, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 24, scale: 0.98 }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            className="relative flex max-h-[90dvh] w-full max-w-4xl flex-col overflow-hidden bg-ivory shadow-xl"
          >
            <button
              type="button"
              onClick={close}
              aria-label="Close quick view"
              autoFocus
              className="absolute top-2 right-2 z-10 flex size-11 items-center justify-center"
            >
              <span className="flex size-9 items-center justify-center rounded-full bg-cream/90 text-ink shadow-sm backdrop-blur transition-colors hover:bg-cream hover:text-bronze-deep">
                <X size={18} strokeWidth={1.8} />
              </span>
            </button>
            <QuickViewBody key={quickViewSlug} slug={quickViewSlug} onClose={close} />
          </motion.div>
        </div>
      ) : null}
    </AnimatePresence>
  );
}

export default QuickView;
