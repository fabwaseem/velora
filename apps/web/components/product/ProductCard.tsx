"use client";

import type { MouseEvent } from "react";

import Image from "next/image";
import Link from "next/link";
import { Eye, Heart } from "lucide-react";
import { motion } from "motion/react";
import { toast } from "sonner";

import type { Product } from "@/lib/data/types";
import { useStore } from "@/lib/store/use-store";
import { cn } from "@/lib/utils";

import { BadgeChip } from "./BadgeChip";
import { Price } from "./Price";
import { RatingStars } from "./RatingStars";

export interface ProductCardProps {
  product: Product;
  priority?: boolean;
}

export function ProductCard({ product, priority = false }: ProductCardProps) {
  const wishlist = useStore((s) => s.wishlist);
  const toggleWishlist = useStore((s) => s.toggleWishlist);
  const addToCart = useStore((s) => s.addToCart);
  const setCartOpen = useStore((s) => s.setCartOpen);
  const setQuickViewSlug = useStore((s) => s.setQuickViewSlug);

  const wishlisted = wishlist.includes(product.slug);
  const discount =
    product.compareAtPrice !== undefined && product.compareAtPrice > product.price
      ? Math.round((1 - product.price / product.compareAtPrice) * 100)
      : 0;

  const handleWishlist = (event: MouseEvent<HTMLButtonElement>) => {
    event.preventDefault();
    event.stopPropagation();
    toggleWishlist(product.slug);
    if (wishlisted) {
      toast("Removed from wishlist");
    } else {
      toast.success("Added to wishlist");
    }
  };

  const handleQuickView = (event: MouseEvent<HTMLButtonElement>) => {
    event.preventDefault();
    event.stopPropagation();
    setQuickViewSlug(product.slug);
  };

  const handleAddToBag = (event: MouseEvent<HTMLButtonElement>) => {
    event.preventDefault();
    event.stopPropagation();
    if (!product.inStock) return;
    const defaultSize =
      product.sizes[Math.min(1, product.sizes.length - 1)] ?? product.sizes[0] ?? "One Size";
    const firstColor = product.colors[0]?.name ?? "Default";
    addToCart(product, defaultSize, firstColor, 1);
    toast.success("Added to bag", { description: product.name });
    setCartOpen(true);
  };

  return (
    <motion.article
      initial={{ opacity: 0, y: 18 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-40px" }}
      transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
      className="min-w-0"
    >
      <Link
        href={`/product/${product.slug}`}
        className="group block"
        aria-label={product.name}
      >
        <div className="relative aspect-[3/4] overflow-hidden bg-linen">
          {product.images[0] ? (
            <Image
              src={product.images[0].src}
              alt={product.images[0].alt || product.name}
              fill
              priority={priority}
              sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
              className={cn(
                "object-cover transition-transform duration-700 ease-out group-hover:scale-105",
                !product.inStock && "opacity-80 saturate-[0.65]",
              )}
            />
          ) : null}
          {product.images[1] ? (
            <Image
              src={product.images[1].src}
              alt={product.images[1].alt || ""}
              fill
              sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
              className={cn(
                "object-cover opacity-0 transition-all duration-700 ease-out group-hover:scale-105 group-hover:opacity-100",
                !product.inStock && "saturate-[0.65]",
              )}
            />
          ) : null}

          {/* Badges */}
          <div className="absolute top-3 left-3 z-10 flex flex-col items-start gap-1.5">
            {product.badges[0] ? <BadgeChip badge={product.badges[0]} /> : null}
            {discount > 0 ? (
              <span className="inline-block bg-oxblood px-2 py-1 text-[10px] font-semibold tracking-[0.18em] text-ivory uppercase">
                -{discount}%
              </span>
            ) : null}
          </div>

          {/* Wishlist — 44px hit area around the 36px visual circle;
              the button sits 4px further out so the circle itself
              stays exactly where it was (top-3 / right-3). */}
          <motion.button
            type="button"
            whileTap={{ scale: 0.8 }}
            onClick={handleWishlist}
            aria-label={
              wishlisted
                ? `Remove ${product.name} from wishlist`
                : `Add ${product.name} to wishlist`
            }
            aria-pressed={wishlisted}
            className="absolute top-2 right-2 z-10 flex size-11 items-center justify-center"
          >
            <span className="flex size-9 items-center justify-center rounded-full bg-cream/90 shadow-sm backdrop-blur transition-colors hover:bg-cream">
              <motion.span
                key={String(wishlisted)}
                initial={{ scale: 0.5 }}
                animate={{ scale: 1 }}
                transition={{ type: "spring", stiffness: 500, damping: 15 }}
                className="flex"
              >
                <Heart
                  size={17}
                  strokeWidth={1.8}
                  className={
                    wishlisted ? "fill-bronze text-bronze" : "fill-transparent text-ink"
                  }
                />
              </motion.span>
            </span>
          </motion.button>

          {/* Quick view — sits above the Add to Bag bar; always visible on
              touch layouts, revealed on hover/focus on large screens.
              Same 44px hit area / 36px visual circle treatment. */}
          <motion.button
            type="button"
            whileTap={{ scale: 0.85 }}
            onClick={handleQuickView}
            aria-label={`Quick view ${product.name}`}
            className="absolute right-2 bottom-15 z-10 flex size-11 items-center justify-center transition-all duration-300 focus-visible:opacity-100 lg:opacity-0 lg:group-hover:opacity-100"
          >
            <span className="flex size-9 items-center justify-center rounded-full bg-cream/90 text-ink shadow-sm backdrop-blur transition-colors hover:bg-cream hover:text-bronze-deep">
              <Eye size={17} strokeWidth={1.8} />
            </span>
          </motion.button>

          {/* Bottom overlay */}
          {product.inStock ? (
            <button
              type="button"
              onClick={handleAddToBag}
              aria-label={`Add ${product.name} to bag`}
              className="absolute inset-x-0 bottom-0 z-10 flex h-11 w-full translate-y-full items-center justify-center bg-ink/90 text-center text-xs font-semibold tracking-[0.2em] text-ivory uppercase backdrop-blur transition-all duration-300 group-hover:translate-y-0 hover:bg-bronze-deep focus-visible:translate-y-0"
            >
              Add to Bag
            </button>
          ) : (
            <span className="absolute inset-x-0 bottom-0 z-10 flex h-11 items-center justify-center bg-ink/70 text-center text-xs font-semibold tracking-[0.2em] text-ivory uppercase backdrop-blur">
              Sold Out
            </span>
          )}
        </div>

        <div className="space-y-1.5 pt-4">
          <p className="kicker text-clay">{product.brandLine}</p>
          <h3 className="font-display text-lg leading-snug text-ink decoration-bronze underline-offset-4 group-hover:underline">
            {product.name}
          </h3>
          <div className="flex items-center gap-2">
            <RatingStars rating={product.rating} size={13} />
            <span className="text-xs text-clay">({product.reviewCount})</span>
          </div>
          <Price
            price={product.price}
            compareAtPrice={product.compareAtPrice}
            size="sm"
          />
          {product.colors.length > 0 ? (
            <div
              className="flex items-center gap-1.5 pt-1"
              aria-label={`Available in ${product.colors.map((c) => c.name).join(", ")}`}
            >
              {product.colors.map((color) => (
                <span
                  key={color.name}
                  title={color.name}
                  aria-hidden="true"
                  className="size-3 rounded-full border border-ink/20"
                  style={{ backgroundColor: color.hex }}
                />
              ))}
            </div>
          ) : null}
        </div>
      </Link>
    </motion.article>
  );
}

export default ProductCard;
