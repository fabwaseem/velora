"use client";

import { useRef, useState, type MouseEvent } from "react";
import Image from "next/image";
import { useReducedMotion } from "motion/react";
import { Expand } from "lucide-react";
import type { Product } from "@/lib/data/types";
import { BadgeChip } from "@/components/product/BadgeChip";
import { Lightbox } from "./Lightbox";

export interface GalleryProps {
  product: Product;
}

/**
 * Product gallery: thumbnail switching, a desktop hover zoom that pans
 * with the cursor (transform-origin tracking), and a fullscreen lightbox
 * on click / Enter. Zoom stays off for touch pointers and reduced motion.
 */
export function Gallery({ product }: GalleryProps) {
  const images = product.images;
  const [active, setActive] = useState(0);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [zoom, setZoom] = useState<{ x: number; y: number } | null>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const reduceMotion = useReducedMotion();
  const current = images[active] ?? images[0];
  const discount =
    product.compareAtPrice !== undefined && product.compareAtPrice > product.price
      ? Math.round((1 - product.price / product.compareAtPrice) * 100)
      : 0;

  function zoomCapable(): boolean {
    if (reduceMotion || typeof window === "undefined") return false;
    return window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  }

  function handleMouseMove(event: MouseEvent<HTMLDivElement>) {
    if (!zoomCapable()) return;
    const rect = frameRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0 || rect.height === 0) return;
    setZoom({
      x: ((event.clientX - rect.left) / rect.width) * 100,
      y: ((event.clientY - rect.top) / rect.height) * 100,
    });
  }

  return (
    <div className="flex flex-col-reverse gap-3 self-start sm:flex-row sm:items-start sm:gap-4 lg:sticky lg:top-32">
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
              className={`relative aspect-[3/4] w-16 shrink-0 overflow-hidden bg-linen transition focus-visible:ring-2 focus-visible:ring-bronze focus-visible:ring-offset-2 focus-visible:ring-offset-ivory focus-visible:outline-none sm:w-20 ${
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

      <div className="group relative flex-1 overflow-hidden bg-linen">
        <div
          ref={frameRef}
          role="button"
          tabIndex={0}
          aria-label={`Open fullscreen gallery for ${product.name}`}
          onClick={() => setLightboxIndex(active)}
          onKeyDown={(event) => {
            if (event.key === "Enter" || event.key === " ") {
              event.preventDefault();
              setLightboxIndex(active);
            }
          }}
          onMouseMove={handleMouseMove}
          onMouseLeave={() => setZoom(null)}
          className="relative aspect-[3/4] w-full cursor-zoom-in overflow-hidden focus-visible:ring-2 focus-visible:ring-bronze focus-visible:ring-offset-2 focus-visible:ring-offset-ivory focus-visible:outline-none"
        >
          {current ? (
            <Image
              key={current.src}
              src={current.src}
              alt={current.alt || product.name}
              fill
              priority
              sizes="(min-width: 1024px) 50vw, 100vw"
              className="object-cover will-change-transform"
              style={{
                transform: zoom ? "scale(1.9)" : "scale(1)",
                transformOrigin: zoom ? `${zoom.x}% ${zoom.y}%` : "center",
                transition: zoom
                  ? "transform 120ms ease-out"
                  : "transform 500ms cubic-bezier(0.22, 1, 0.36, 1)",
              }}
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

        <span
          aria-hidden="true"
          className="pointer-events-none absolute bottom-4 left-4 flex items-center gap-1.5 bg-ink/70 px-2.5 py-1 text-xs font-medium text-ivory opacity-0 transition-opacity duration-300 group-hover:opacity-100"
        >
          <Expand className="size-3.5" />
          Click to expand
        </span>

        {images.length > 1 ? (
          <p
            aria-hidden="true"
            className="absolute right-4 bottom-4 bg-ink/70 px-2.5 py-1 text-xs font-medium text-ivory"
          >
            {active + 1} / {images.length}
          </p>
        ) : null}
        <span className="sr-only" role="status">
          Image {active + 1} of {Math.max(images.length, 1)}: {product.name}
        </span>
      </div>

      <Lightbox
        images={images}
        name={product.name}
        index={lightboxIndex}
        onClose={() => setLightboxIndex(null)}
        onIndexChange={setLightboxIndex}
      />
    </div>
  );
}
