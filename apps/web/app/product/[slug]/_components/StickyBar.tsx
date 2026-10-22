"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ShoppingBag } from "lucide-react";
import { toast } from "sonner";
import type { Product } from "@/lib/data/types";
import { useStore } from "@/lib/store/use-store";
import { Price } from "@/components/product/Price";
import { Button } from "@/components/ui/button";

export interface StickyBarProps {
  product: Product;
}

/**
 * Slim add-to-bag bar pinned to the bottom of the viewport. It appears
 * once the buy panel's own actions (#buy-panel-actions) scroll out of
 * view and hides again when they return — or when the footer arrives, so
 * it never sits on top of it. Variant state is its own (the buy panel
 * keeps its local state): colour defaults to the first option, size is
 * picked in the bar, and Add mirrors the main flow exactly (validate →
 * addToCart → toast → open the cart drawer).
 */
export function StickyBar({ product }: StickyBarProps) {
  const addToCart = useStore((state) => state.addToCart);
  const setCartOpen = useStore((state) => state.setCartOpen);
  const reduceMotion = useReducedMotion();

  const [actionsVisible, setActionsVisible] = useState(true);
  const [footerVisible, setFooterVisible] = useState(false);
  const [selectedSize, setSelectedSize] = useState<string | null>(null);

  const defaultColour = product.colors[0]?.name ?? "";
  const sizes = product.sizes;
  const inStock = product.inStock;
  const visible = !actionsVisible && !footerVisible;

  useEffect(() => {
    const target = document.getElementById("buy-panel-actions");
    if (!target || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry) setActionsVisible(entry.isIntersecting);
      },
      { threshold: 0 },
    );
    observer.observe(target);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const footer = document.querySelector("footer");
    if (!footer || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry) setFooterVisible(entry.isIntersecting);
      },
      { threshold: 0 },
    );
    observer.observe(footer);
    return () => observer.disconnect();
  }, []);

  function handleAdd() {
    if (!inStock) return;
    if (sizes.length > 0 && !selectedSize) {
      toast.error("Please choose a size first.");
      return;
    }
    addToCart(product, selectedSize ?? "One Size", defaultColour, 1);
    toast.success(`${product.name} added to your bag.`);
    setCartOpen(true);
  }

  return (
    <AnimatePresence>
      {visible ? (
        <motion.div
          initial={{ y: reduceMotion ? 0 : "110%" }}
          animate={{ y: 0 }}
          exit={{ y: reduceMotion ? 0 : "110%" }}
          transition={{
            duration: reduceMotion ? 0 : 0.32,
            ease: [0.22, 1, 0.36, 1],
          }}
          className="fixed inset-x-0 bottom-0 z-40 border-t border-ink/10 bg-ivory/95 shadow-[0_-8px_30px_rgba(28,25,23,0.08)] backdrop-blur"
          role="region"
          aria-label={`Buy ${product.name}`}
        >
          <div
            className="mx-auto flex w-full max-w-7xl items-center gap-2 px-3 pt-2.5 sm:gap-4 sm:px-6 lg:px-8"
            style={{
              paddingBottom: "max(0.625rem, env(safe-area-inset-bottom))",
            }}
          >
            {product.images[0] ? (
              <div className="relative hidden aspect-[3/4] w-10 shrink-0 overflow-hidden bg-linen sm:block">
                <Image
                  src={product.images[0].src}
                  alt=""
                  fill
                  sizes="40px"
                  className="object-cover"
                />
              </div>
            ) : null}

            <div className="min-w-0 flex-1">
              {/* On narrow phones the name is dropped so price, size and
                  the CTA keep their full size — the page above the bar
                  already names the piece. */}
              <p className="hidden truncate text-sm font-semibold text-ink sm:block">
                {product.name}
              </p>
              <Price
                price={product.price}
                compareAtPrice={product.compareAtPrice}
                size="sm"
              />
            </div>

            {sizes.length > 0 ? (
              <label className="flex items-center gap-1.5 text-xs font-medium text-clay sm:gap-2">
                <span className="hidden sm:inline">Size</span>
                <select
                  value={selectedSize ?? ""}
                  onChange={(event) =>
                    setSelectedSize(event.target.value || null)
                  }
                  aria-label={`Choose a size for ${product.name}`}
                  className="h-11 border border-ink/20 bg-cream px-1.5 text-xs font-semibold text-ink focus-visible:ring-2 focus-visible:ring-bronze focus-visible:outline-none sm:px-2 sm:text-sm"
                >
                  <option value="">Select</option>
                  {sizes.map((size) => (
                    <option key={size} value={size}>
                      {size}
                    </option>
                  ))}
                </select>
              </label>
            ) : null}

            <Button
              type="button"
              onClick={handleAdd}
              disabled={!inStock}
              className="h-11 shrink-0 rounded-none bg-ink px-4 text-[13px] font-semibold text-ivory hover:bg-ink-2 disabled:opacity-50 sm:px-7 sm:text-sm"
            >
              <ShoppingBag className="size-4" aria-hidden="true" />
              {inStock ? "Add to Bag" : "Sold Out"}
            </Button>
          </div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
