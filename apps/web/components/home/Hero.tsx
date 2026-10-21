"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ArrowLeft, ArrowRight, ArrowUpRight } from "lucide-react";
import { cn } from "@/lib/utils";

export interface HeroSlide {
  kicker: string;
  title: string;
  sub: string;
  image: string;
  alt: string;
  primaryCta: { label: string; href: string };
  secondaryCta?: { label: string; href: string };
}

const AUTOPLAY_MS = 6500;

const imageVariants = {
  enter: (dir: number) => ({ opacity: 0, x: dir >= 0 ? 56 : -56, scale: 1.06 }),
  center: { opacity: 1, x: 0, scale: 1 },
  exit: (dir: number) => ({ opacity: 0, x: dir >= 0 ? -56 : 56, scale: 1.02 }),
};

const copyVariants = {
  enter: (dir: number) => ({ opacity: 0, y: 26, x: dir >= 0 ? 18 : -18 }),
  center: { opacity: 1, y: 0, x: 0 },
  exit: (dir: number) => ({ opacity: 0, y: -14, x: dir >= 0 ? -12 : 12 }),
};

/**
 * Full-bleed campaign hero in the pattern used by top fashion e-commerce
 * (Net-a-Porter / Zara / Ralph Lauren): one editorial image filling the
 * viewport, minimal copy anchored bottom-left over a soft scrim, a single
 * primary CTA, and a quiet multi-story slider with progress segments.
 */
export function Hero({ slides }: { slides: HeroSlide[] }) {
  const [[index, direction], setIndex] = useState<[number, number]>([0, 0]);
  const [paused, setPaused] = useState(false);
  const [cycle, setCycle] = useState(0);
  const reducedMotion = useRef(false);

  const paginate = useCallback(
    (dir: number) => {
      setIndex(([current]) => [
        (current + dir + slides.length) % slides.length,
        dir,
      ]);
      setCycle((c) => c + 1);
    },
    [slides.length],
  );

  const goTo = useCallback((target: number) => {
    setIndex(([current]) => [target, target > current ? 1 : -1]);
    setCycle((c) => c + 1);
  }, []);

  useEffect(() => {
    reducedMotion.current =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }, []);

  useEffect(() => {
    if (paused || slides.length < 2 || reducedMotion.current) return;
    const timer = setTimeout(() => paginate(1), AUTOPLAY_MS);
    return () => clearTimeout(timer);
  }, [index, cycle, paused, paginate, slides.length]);

  const slide = slides[index];
  if (!slide) return null;

  return (
    <section
      aria-roledescription="carousel"
      aria-label="Featured stories"
      className="relative w-full overflow-hidden bg-ink text-ivory"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <div className="relative h-[86svh] max-h-[900px] min-h-[540px] w-full">
        {/* Slides */}
        <AnimatePresence initial={false} custom={direction}>
          <motion.div
            key={index}
            className="absolute inset-0"
            custom={direction}
            variants={imageVariants}
            initial="enter"
            animate="center"
            exit="exit"
            transition={{ duration: 0.85, ease: [0.32, 0.72, 0, 1] }}
          >
            <motion.div
              className="absolute inset-0"
              initial={{ scale: 1.08 }}
              animate={{ scale: 1 }}
              transition={{ duration: 7.5, ease: "easeOut" }}
            >
              <Image
                src={slide.image}
                alt={slide.alt}
                fill
                priority={index === 0}
                sizes="100vw"
                className="object-cover"
              />
            </motion.div>
          </motion.div>
        </AnimatePresence>

        {/* Scrim: bottom + left, kept soft so the photograph leads */}
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-ink/75 via-ink/10 to-ink/20" />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-ink/35 via-transparent to-transparent" />

        {/* Copy */}
        <div className="absolute inset-x-0 bottom-0">
          <div className="mx-auto w-full max-w-[1440px] px-5 pb-24 sm:px-8 lg:px-12 lg:pb-28">
            <AnimatePresence mode="wait" initial={false} custom={direction}>
              <motion.div
                key={index}
                custom={direction}
                variants={copyVariants}
                initial="enter"
                animate="center"
                exit="exit"
                transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
                className="max-w-2xl"
              >
                <p className="flex items-center gap-3 text-[11px] font-semibold uppercase tracking-[0.32em] text-ivory/85">
                  <span className="h-px w-10 bg-bronze-soft" aria-hidden />
                  {slide.kicker}
                </p>
                <h1 className="mt-5 font-display text-5xl font-medium leading-[1.02] tracking-[-0.01em] text-ivory sm:text-6xl lg:text-7xl">
                  {slide.title}
                </h1>
                <p className="mt-5 max-w-md text-[15px] leading-relaxed text-ivory/80">
                  {slide.sub}
                </p>
                <div className="mt-8 flex flex-wrap items-center gap-4">
                  <Link
                    href={slide.primaryCta.href}
                    className="group inline-flex items-center gap-2 bg-ivory px-7 py-3.5 text-[12px] font-semibold uppercase tracking-[0.22em] text-ink transition-colors duration-300 hover:bg-bronze-soft"
                  >
                    {slide.primaryCta.label}
                    <ArrowUpRight className="h-4 w-4 transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
                  </Link>
                  {slide.secondaryCta ? (
                    <Link
                      href={slide.secondaryCta.href}
                      className="inline-flex items-center gap-2 px-2 py-3.5 text-[12px] font-semibold uppercase tracking-[0.22em] text-ivory underline decoration-ivory/50 underline-offset-8 transition-colors hover:text-bronze-soft hover:decoration-bronze-soft"
                    >
                      {slide.secondaryCta.label}
                    </Link>
                  ) : null}
                </div>
              </motion.div>
            </AnimatePresence>
          </div>
        </div>

        {/* Controls: progress segments + counter left, arrows right */}
        <div className="absolute inset-x-0 bottom-0">
          <div className="mx-auto flex w-full max-w-[1440px] items-end justify-between px-5 pb-8 sm:px-8 lg:px-12">
            <div className="flex items-center gap-2" role="tablist" aria-label="Stories">
              {slides.map((s, i) => (
                <button
                  key={s.title}
                  role="tab"
                  aria-selected={i === index}
                  aria-label={`Story ${i + 1}: ${s.title}`}
                  onClick={() => goTo(i)}
                  className="group flex h-6 items-center"
                >
                  <span
                    className={cn(
                      "relative block h-[3px] overflow-hidden transition-all duration-500",
                      i === index
                        ? "w-14 bg-ivory/30"
                        : "w-8 bg-ivory/30 group-hover:bg-ivory/60",
                    )}
                  >
                    {i === index ? (
                      <motion.span
                        key={`${index}-${cycle}`}
                        className="absolute inset-y-0 left-0 bg-bronze-soft"
                        initial={{ width: "0%" }}
                        animate={{ width: "100%" }}
                        transition={{ duration: AUTOPLAY_MS / 1000, ease: "linear" }}
                      />
                    ) : null}
                    {i < index ? <span className="absolute inset-0 bg-ivory/50" /> : null}
                  </span>
                </button>
              ))}
              <span className="ml-4 hidden text-[11px] font-semibold tracking-[0.28em] text-ivory/70 sm:block">
                {String(index + 1).padStart(2, "0")} / {String(slides.length).padStart(2, "0")}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => paginate(-1)}
                aria-label="Previous story"
                className="flex h-11 w-11 items-center justify-center border border-ivory/35 text-ivory backdrop-blur-sm transition-colors duration-300 hover:border-ivory hover:bg-ivory hover:text-ink"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => paginate(1)}
                aria-label="Next story"
                className="flex h-11 w-11 items-center justify-center border border-ivory/35 text-ivory backdrop-blur-sm transition-colors duration-300 hover:border-ivory hover:bg-ivory hover:text-ink"
              >
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
