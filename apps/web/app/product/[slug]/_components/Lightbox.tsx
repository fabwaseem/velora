"use client";

import { useCallback, useEffect, useRef, type TouchEvent } from "react";
import Image from "next/image";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import type { ProductImage } from "@/lib/data/types";

export interface LightboxProps {
  images: ProductImage[];
  name: string;
  index: number | null;
  onClose: () => void;
  onIndexChange: (index: number) => void;
}

/**
 * Fullscreen product gallery: large image, prev/next arrows, a thumbnail
 * strip and full keyboard support (Esc / ← / →). Follows the QuickView
 * overlay pattern (backdrop blur, site easing, AnimatePresence exit).
 */
export function Lightbox({
  images,
  name,
  index,
  onClose,
  onIndexChange,
}: LightboxProps) {
  const reduceMotion = useReducedMotion();
  const open = index !== null;
  const current = open ? images[index] : undefined;

  const step = useCallback(
    (delta: number) => {
      if (index === null || images.length === 0) return;
      onIndexChange((index + delta + images.length) % images.length);
    },
    [index, images.length, onIndexChange],
  );

  // Touch swipe: horizontal travel past the threshold steps the gallery.
  const touchStartX = useRef<number | null>(null);
  const onTouchStart = (event: TouchEvent) => {
    touchStartX.current = event.touches[0]?.clientX ?? null;
  };
  const onTouchEnd = (event: TouchEvent) => {
    const startX = touchStartX.current;
    touchStartX.current = null;
    if (startX === null) return;
    const endX = event.changedTouches[0]?.clientX;
    if (endX === undefined) return;
    const deltaX = endX - startX;
    if (Math.abs(deltaX) < 48) return;
    step(deltaX < 0 ? 1 : -1);
  };

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
      if (event.key === "ArrowLeft") step(-1);
      if (event.key === "ArrowRight") step(1);
    };
    window.addEventListener("keydown", onKeyDown);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [open, onClose, step]);

  return (
    <AnimatePresence>
      {open && current ? (
        <div
          className="fixed inset-0 z-[60] flex flex-col"
          role="dialog"
          aria-modal="true"
          aria-label={`Fullscreen gallery for ${name}`}
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reduceMotion ? 0 : 0.2 }}
            className="absolute inset-0 bg-ink/90 backdrop-blur-sm"
            onClick={onClose}
          />

          <div className="relative flex items-center justify-between px-4 py-3 sm:px-6">
            <p className="text-xs font-medium tracking-[0.18em] text-ivory/80 uppercase">
              {(index ?? 0) + 1} / {images.length}
            </p>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close fullscreen gallery"
              autoFocus
              className="flex size-10 items-center justify-center rounded-full bg-ivory/10 text-ivory transition-colors hover:bg-ivory/20 focus-visible:ring-2 focus-visible:ring-ivory focus-visible:outline-none"
            >
              <X className="size-5" aria-hidden="true" />
            </button>
          </div>

          <div
            className="relative flex min-h-0 flex-1 items-center justify-center px-3 sm:px-20"
            onTouchStart={onTouchStart}
            onTouchEnd={onTouchEnd}
          >
            {images.length > 1 ? (
              <button
                type="button"
                onClick={() => step(-1)}
                aria-label="Previous image"
                className="absolute left-3 z-10 flex size-11 items-center justify-center rounded-full bg-ivory/10 text-ivory transition-colors hover:bg-ivory/20 focus-visible:ring-2 focus-visible:ring-ivory focus-visible:outline-none sm:left-6"
              >
                <ChevronLeft className="size-6" aria-hidden="true" />
              </button>
            ) : null}

            <motion.div
              key={current.src}
              initial={{ opacity: 0, scale: reduceMotion ? 1 : 0.985 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{
                duration: reduceMotion ? 0 : 0.28,
                ease: [0.22, 1, 0.36, 1],
              }}
              className="relative h-full max-h-[72dvh] w-full max-w-4xl"
            >
              <Image
                src={current.src}
                alt={current.alt || name}
                fill
                sizes="(min-width: 1024px) 896px, 90vw"
                className="object-contain"
                priority
              />
            </motion.div>

            {images.length > 1 ? (
              <button
                type="button"
                onClick={() => step(1)}
                aria-label="Next image"
                className="absolute right-3 z-10 flex size-11 items-center justify-center rounded-full bg-ivory/10 text-ivory transition-colors hover:bg-ivory/20 focus-visible:ring-2 focus-visible:ring-ivory focus-visible:outline-none sm:right-6"
              >
                <ChevronRight className="size-6" aria-hidden="true" />
              </button>
            ) : null}
          </div>

          {images.length > 1 ? (
            <div className="relative flex justify-center gap-2.5 px-4 pt-3 pb-6">
              {images.map((image, i) => (
                <button
                  key={image.src}
                  type="button"
                  onClick={() => onIndexChange(i)}
                  aria-label={`View image ${i + 1} of ${name}`}
                  aria-current={i === index}
                  className={`relative aspect-[3/4] w-14 overflow-hidden transition focus-visible:ring-2 focus-visible:ring-ivory focus-visible:outline-none ${
                    i === index
                      ? "ring-2 ring-ivory ring-offset-2 ring-offset-ink"
                      : "opacity-60 hover:opacity-100"
                  }`}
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
          ) : (
            <div className="pb-6" />
          )}
        </div>
      ) : null}
    </AnimatePresence>
  );
}
