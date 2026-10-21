"use client";

import { useState } from "react";
import Image from "next/image";
import type { Product } from "@/lib/data/types";
import { BadgeChip } from "@/components/product/BadgeChip";

export interface GalleryProps {
  product: Product;
}

export function Gallery({ product }: GalleryProps) {
  const images = product.images;
  const [active, setActive] = useState(0);
  const current = images[active] ?? images[0];
  const discount =
    product.compareAtPrice !== undefined && product.compareAtPrice > product.price
      ? Math.round((1 - product.price / product.compareAtPrice) * 100)
      : 0;

  return (
    <div className="flex flex-col-reverse gap-3 sm:flex-row sm:gap-4">
      {images.length > 1 ? (
        <div
          className="flex gap-3 sm:flex-col"
          role="tablist"
          aria-label="Product images"
        >
          {images.map((image, i) => (
            <button
              key={image.src}
              type="button"
              role="tab"
              aria-selected={i === active}
              aria-label={`View image ${i + 1} of ${product.name}`}
              onClick={() => setActive(i)}
              className={`relative aspect-[3/4] w-16 shrink-0 overflow-hidden bg-linen transition sm:w-20 ${
                i === active
                  ? "ring-2 ring-bronze ring-offset-2 ring-offset-ivory"
                  : "opacity-70 hover:opacity-100"
              }`}
            >
              <Image
                src={image.src}
                alt=""
                fill
                sizes="80px"
                className="object-cover"
              />
            </button>
          ))}
        </div>
      ) : null}

      <div className="group relative flex-1 overflow-hidden border border-ink/10 bg-linen shadow-[0_35px_70px_-30px_rgba(12,10,7,0.4)]">
        <div className="relative aspect-[3/4] w-full overflow-hidden">
          {current ? (
            <Image
              key={current.src}
              src={current.src}
              alt={current.alt || product.name}
              fill
              priority
              sizes="(min-width: 1024px) 50vw, 100vw"
              className="object-cover transition-transform duration-[1200ms] ease-out group-hover:scale-108"
            />
          ) : null}
        </div>

        <div className="absolute top-4 left-4 flex flex-col items-start gap-2">
          {product.badges.map((badge) => (
            <BadgeChip key={badge} badge={badge} />
          ))}
          {discount > 0 ? (
            <span className="inline-block bg-oxblood px-2 py-1 text-[10px] font-semibold tracking-[0.18em] text-ivory uppercase">
              -{discount}% off
            </span>
          ) : null}
        </div>

        {images.length > 1 ? (
          <p
            aria-hidden="true"
            className="absolute right-4 bottom-4 border border-ivory/25 bg-noir/75 px-2.5 py-1 text-xs font-semibold tracking-[0.18em] text-ivory backdrop-blur-sm"
          >
            {active + 1} / {images.length}
          </p>
        ) : null}
        <span className="sr-only" role="status">
          Image {active + 1} of {Math.max(images.length, 1)}: {product.name}
        </span>
      </div>
    </div>
  );
}
