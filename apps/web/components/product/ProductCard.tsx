"use client";

import type { MouseEvent } from "react";

import Image from "next/image";
import Link from "next/link";
import { Heart } from "lucide-react";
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
        <div className="relative aspect-[3/4] overflow-hidden border border-ink/10 bg-linen shadow-[0_16px_40px_-24px_rgba(12,10,7,0.35)] transition-shadow duration-500 group-hover:shadow-[0_32px_60px_-24px_rgba(12,10,7,0.45)]">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-3 z-10 border border-ivory/0 transition-all duration-500 group-hover:border-ivory/50"
          />
          {product.images[0] ? (
            <Image
              src={product.images[0].src}
              alt={product.images[0].alt || product.name}
              fill
              priority={priority}
              sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
              className={cn(
                "object-cover transition-transform duration-[1100ms] ease-out group-hover:scale-110",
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
                "object-cover opacity-0 transition-all duration-[1100ms] ease-out group-hover:scale-110 group-hover:opacity-100",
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

          {/* Wishlist */}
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
            className="absolute top-3 right-3 z-20 flex size-10 items-center justify-center rounded-full bg-cream/90 shadow-md backdrop-blur transition-colors hover:bg-gold hover:text-noir"
          >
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
          </motion.button>

          {/* Bottom overlay */}
          {product.inStock ? (
            <button
              type="button"
              onClick={handleAddToBag}
              aria-label={`Add ${product.name} to bag`}
              className="bg-gold-grad absolute inset-x-3 bottom-3 z-20 w-[calc(100%-1.5rem)] translate-y-3 rounded-full py-3 text-center text-[11px] font-bold tracking-[0.24em] text-noir uppercase opacity-0 shadow-xl shadow-noir/25 transition-all duration-400 group-hover:translate-y-0 group-hover:opacity-100 hover:brightness-105 focus-visible:translate-y-0 focus-visible:opacity-100"
            >
              Add to Bag
            </button>
          ) : (
            <span className="absolute inset-x-3 bottom-3 z-20 rounded-full bg-noir/80 py-3 text-center text-[11px] font-bold tracking-[0.24em] text-ivory uppercase backdrop-blur">
              Sold Out
            </span>
          )}
        </div>

        <div className="space-y-1.5 pt-5 text-center">
          <p className="kicker text-[10px] text-bronze-deep">{product.brandLine}</p>
          <h3 className="font-display text-xl leading-snug text-ink decoration-gold decoration-2 underline-offset-4 group-hover:underline">
            {product.name}
          </h3>
          <div className="flex items-center justify-center gap-2">
            <RatingStars rating={product.rating} size={13} />
            <span className="text-xs text-clay">({product.reviewCount})</span>
          </div>
          <div className="flex justify-center">
            <Price
              price={product.price}
              compareAtPrice={product.compareAtPrice}
              size="sm"
            />
          </div>
          {product.colors.length > 0 ? (
            <div
              className="flex items-center justify-center gap-1.5 pt-1.5"
              aria-label={`Available in ${product.colors.map((c) => c.name).join(", ")}`}
            >
              {product.colors.map((color) => (
                <span
                  key={color.name}
                  title={color.name}
                  aria-hidden="true"
                  className="size-3.5 rounded-full border border-ink/20 ring-2 ring-ivory ring-offset-1 ring-offset-transparent"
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
