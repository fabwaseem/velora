"use client";

import Image from "next/image";
import Link from "next/link";
import { motion } from "motion/react";
import { ArrowRight, ArrowUpRight, ChevronDown, Star } from "lucide-react";
import { SITE_IMAGES } from "@/lib/data/content";
import { formatPrice } from "@/lib/format";
import type { Product } from "@/lib/data/types";

export interface HeroProps {
  featured?: Product | null;
}

const rise = {
  initial: { opacity: 0, y: 28 },
  animate: { opacity: 1, y: 0 },
};

const MARQUEE_ITEMS = [
  "Hand finished in the atelier",
  "Natural fibres, traced to source",
  "Complimentary shipping over $250",
  "60-day returns, always",
  "Repairs for life",
  "Secure checkout",
];

const STATS: { value: string; label: string; star?: boolean }[] = [
  { value: "32", label: "Considered pieces" },
  { value: "4.9", label: "Average rating", star: true },
  { value: "60-day", label: "Free returns" },
  { value: "Life", label: "Repair promise" },
];

export function Hero({ featured }: HeroProps) {
  return (
    <section className="bg-ivory">
      <div className="px-3 pt-3 sm:px-5 sm:pt-5">
        {/* Campaign panel */}
        <div className="relative isolate flex min-h-[88dvh] overflow-hidden bg-noir text-ivory">
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 1.2, ease: "easeOut" }}
            className="absolute inset-0 -z-10"
          >
            <div className="absolute inset-0 overflow-hidden">
              <Image
                src={SITE_IMAGES.hero}
                alt="Model wearing the VELORA Autumn–Winter atelier collection"
                fill
                priority
                sizes="100vw"
                className="animate-kenburns object-cover"
              />
            </div>
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-r from-noir/90 via-noir/45 to-noir/10"
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-t from-noir/85 via-transparent to-noir/30"
            />
          </motion.div>

          {/* Double hairline frame */}
          <div aria-hidden="true" className="lux-frame z-10" />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-5 z-10 hidden border border-ivory/10 sm:block"
          />

          {/* Vertical house mark */}
          <p
            aria-hidden="true"
            className="absolute top-1/2 right-7 z-10 hidden -translate-y-1/2 rotate-180 text-[10px] font-semibold tracking-[0.5em] text-ivory/50 uppercase [writing-mode:vertical-rl] xl:block"
          >
            Velora Atelier — Est. MMXIX
          </p>

          {/* Content */}
          <div className="relative z-20 mx-auto flex w-full max-w-[1400px] flex-col justify-end px-6 pt-44 pb-10 sm:px-10 sm:pb-12 lg:px-14">
            <motion.div
              {...rise}
              transition={{ duration: 0.7, ease: "easeOut" }}
              className="flex flex-wrap items-center gap-2.5"
            >
              <span className="inline-flex items-center gap-2 border border-gold/60 bg-noir/40 px-3.5 py-1.5 text-[10px] font-bold tracking-[0.3em] text-champagne uppercase backdrop-blur-sm">
                <span aria-hidden="true" className="text-gold">
                  ◆
                </span>
                Autumn–Winter 2026
              </span>
              <span className="inline-flex items-center px-3.5 py-1.5 text-[10px] font-bold tracking-[0.3em] text-ivory/85 uppercase">
                The Atelier Collection
              </span>
            </motion.div>

            <motion.h1
              {...rise}
              transition={{ duration: 0.7, delay: 0.1, ease: "easeOut" }}
              className="mt-7 font-display text-[17vw] leading-[0.92] font-medium tracking-tight sm:text-8xl lg:text-9xl xl:text-[10rem]"
            >
              Wear the
              <span className="text-gold-grad block italic">
                extraordinary.
              </span>
            </motion.h1>

            <motion.p
              {...rise}
              transition={{ duration: 0.7, delay: 0.2, ease: "easeOut" }}
              className="mt-6 max-w-xl text-base leading-relaxed text-ivory/85 sm:text-lg"
            >
              Modern heirlooms in natural fibres — cut with intention,
              finished by hand, and made to be worn for decades, not seasons.
              This is clothing as it was always meant to be.
            </motion.p>

            <motion.div
              {...rise}
              transition={{ duration: 0.7, delay: 0.3, ease: "easeOut" }}
              className="mt-9 flex flex-wrap items-center gap-3.5"
            >
              <Link
                href="/shop"
                className="bg-gold-grad group inline-flex h-13 items-center gap-2.5 px-8 text-xs font-bold tracking-[0.22em] text-noir uppercase shadow-[0_18px_40px_-12px_rgba(201,162,94,0.65)] transition-transform duration-300 hover:-translate-y-0.5"
              >
                Shop the collection
                <ArrowRight
                  className="size-4 transition-transform group-hover:translate-x-1"
                  aria-hidden="true"
                />
              </Link>
              <Link
                href="/category/women"
                className="inline-flex h-13 items-center gap-2.5 border border-ivory/40 px-8 text-xs font-bold tracking-[0.22em] text-ivory uppercase backdrop-blur-sm transition-colors duration-300 hover:border-ivory hover:bg-ivory hover:text-noir"
              >
                Shop women
              </Link>
              <Link
                href="/collections/autumn-edit"
                className="group inline-flex items-center gap-1.5 px-2 text-xs font-bold tracking-[0.22em] text-champagne uppercase"
              >
                The Autumn Edit
                <ArrowUpRight
                  className="size-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                  aria-hidden="true"
                />
              </Link>
            </motion.div>

            {/* Stats bar */}
            <motion.dl
              {...rise}
              transition={{ duration: 0.7, delay: 0.45, ease: "easeOut" }}
              className="mt-14 grid grid-cols-2 gap-x-6 gap-y-6 border-t border-ivory/20 pt-7 lg:grid-cols-4"
            >
              {STATS.map((stat) => (
                <div key={stat.label}>
                  <dd className="flex items-center gap-2 font-display text-3xl text-ivory">
                    {stat.value}
                    {stat.star ? (
                      <Star
                        className="size-5 fill-gold text-gold"
                        aria-hidden="true"
                      />
                    ) : null}
                  </dd>
                  <dt className="mt-1.5 text-[10px] font-semibold tracking-[0.26em] text-ivory/60 uppercase">
                    {stat.label}
                  </dt>
                </div>
              ))}
            </motion.dl>
          </div>

          {/* Featured product — glass card */}
          {featured ? (
            <motion.div
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, delay: 0.65, ease: "easeOut" }}
              className="absolute right-10 bottom-44 z-20 hidden xl:block"
            >
              <Link
                href={`/product/${featured.slug}`}
                className="group flex w-80 items-center gap-4 border border-ivory/20 bg-noir/55 p-3.5 shadow-2xl shadow-noir/50 backdrop-blur-md transition-colors hover:border-gold/60"
                aria-label={`Bestseller: ${featured.name}, ${formatPrice(featured.price)}`}
              >
                {featured.images[0] ? (
                  <span className="relative block h-24 w-19 shrink-0 overflow-hidden">
                    <Image
                      src={featured.images[0].src}
                      alt=""
                      fill
                      sizes="76px"
                      className="object-cover transition-transform duration-700 group-hover:scale-110"
                    />
                  </span>
                ) : null}
                <span className="min-w-0">
                  <span className="kicker block text-[9px] text-gold">
                    Bestseller Nº 01
                  </span>
                  <span className="mt-1 block truncate font-display text-lg text-ivory">
                    {featured.name}
                  </span>
                  <span className="mt-0.5 flex items-center gap-2 text-sm font-semibold text-champagne">
                    {formatPrice(featured.price)}
                    <ArrowRight
                      className="size-3.5 transition-transform group-hover:translate-x-1"
                      aria-hidden="true"
                    />
                  </span>
                </span>
              </Link>
            </motion.div>
          ) : null}

          {/* Scroll cue */}
          <div
            aria-hidden="true"
            className="absolute bottom-5 left-1/2 z-20 hidden -translate-x-1/2 md:block"
          >
            <span className="animate-float-y flex size-10 items-center justify-center rounded-full border border-ivory/30 text-ivory/70">
              <ChevronDown className="size-4" />
            </span>
          </div>
        </div>
      </div>

      {/* House promises marquee */}
      <div className="mt-3 overflow-hidden bg-noir py-3.5 text-champagne sm:mt-5">
        <div className="animate-marquee-slow flex w-max hover:[animation-play-state:paused]">
          {[0, 1].map((copy) => (
            <div
              key={copy}
              className="flex items-center"
              aria-hidden={copy === 1}
            >
              {MARQUEE_ITEMS.map((item) => (
                <span
                  key={`${copy}-${item}`}
                  className="flex items-center gap-3 px-7 text-[11px] font-bold tracking-[0.3em] whitespace-nowrap uppercase"
                >
                  <span aria-hidden="true" className="text-gold">
                    ◆
                  </span>
                  {item}
                </span>
              ))}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

export default Hero;
