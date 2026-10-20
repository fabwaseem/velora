"use client";

import Image from "next/image";
import Link from "next/link";
import { motion } from "motion/react";
import { ArrowRight, Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SITE_IMAGES } from "@/lib/data/content";
import { formatPrice } from "@/lib/format";
import type { Product } from "@/lib/data/types";

export interface HeroProps {
  featured?: Product | null;
}

const rise = {
  initial: { opacity: 0, y: 24 },
  animate: { opacity: 1, y: 0 },
};

export function Hero({ featured }: HeroProps) {
  return (
    <section className="relative overflow-hidden bg-ivory">
      <div className="mx-auto grid w-full max-w-7xl grid-cols-1 px-4 sm:px-6 lg:min-h-[92dvh] lg:grid-cols-12 lg:px-8">
        {/* Copy */}
        <div className="flex flex-col justify-center py-14 sm:py-20 lg:col-span-5 lg:py-24 lg:pr-12">
          <motion.p
            {...rise}
            transition={{ duration: 0.6, ease: "easeOut" }}
            className="kicker text-bronze-deep"
          >
            Autumn–Winter 2026 · The Atelier Collection
          </motion.p>
          <motion.h1
            {...rise}
            transition={{ duration: 0.6, delay: 0.08, ease: "easeOut" }}
            className="mt-6 font-display text-5xl leading-[1.02] font-medium tracking-tight text-ink sm:text-6xl xl:text-7xl"
          >
            Modern <em className="text-bronze italic">heirlooms</em>, made to
            be lived in.
          </motion.h1>
          <motion.p
            {...rise}
            transition={{ duration: 0.6, delay: 0.16, ease: "easeOut" }}
            className="mt-6 max-w-md text-base leading-relaxed text-clay sm:text-lg"
          >
            Considered clothing in natural fibres — cut with intention,
            finished by hand, and made to be worn for decades, not seasons.
          </motion.p>
          <motion.div
            {...rise}
            transition={{ duration: 0.6, delay: 0.24, ease: "easeOut" }}
            className="mt-9 flex flex-wrap items-center gap-3"
          >
            <Button
              render={<Link href="/category/women" />}
              className="h-12 rounded-none bg-ink px-7 text-sm font-semibold text-ivory hover:bg-ink-2"
            >
              Shop Women
              <ArrowRight className="size-4" aria-hidden="true" />
            </Button>
            <Button
              render={<Link href="/collections/autumn-edit" />}
              variant="outline"
              className="h-12 rounded-none border-ink/25 bg-transparent px-7 text-sm font-semibold text-ink hover:bg-linen"
            >
              Explore Collections
            </Button>
          </motion.div>

          <motion.dl
            {...rise}
            transition={{ duration: 0.6, delay: 0.34, ease: "easeOut" }}
            className="mt-14 grid grid-cols-3 gap-6 border-t border-ink/10 pt-7"
          >
            <div>
              <dt className="sr-only">Pieces in the collection</dt>
              <dd className="font-display text-2xl text-ink">32</dd>
              <dd className="mt-1 text-xs tracking-wide text-clay uppercase">
                Considered pieces
              </dd>
            </div>
            <div>
              <dt className="sr-only">Average rating</dt>
              <dd className="flex items-center gap-1.5 font-display text-2xl text-ink">
                4.9
                <Star
                  className="size-4 fill-bronze text-bronze"
                  aria-hidden="true"
                />
              </dd>
              <dd className="mt-1 text-xs tracking-wide text-clay uppercase">
                Average rating
              </dd>
            </div>
            <div>
              <dt className="sr-only">Returns window</dt>
              <dd className="font-display text-2xl text-ink">60-Day</dd>
              <dd className="mt-1 text-xs tracking-wide text-clay uppercase">
                Returns
              </dd>
            </div>
          </motion.dl>
        </div>

        {/* Imagery */}
        <div className="relative lg:col-span-7 lg:h-full">
          <motion.div
            initial={{ opacity: 0, scale: 1.04 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 1.1, ease: "easeOut" }}
            className="relative aspect-[4/5] w-full overflow-hidden sm:aspect-[16/11] lg:absolute lg:inset-0 lg:aspect-auto lg:h-full"
          >
            <Image
              src={SITE_IMAGES.hero}
              alt="Model wearing the VELORA Autumn–Winter atelier collection"
              fill
              priority
              sizes="(min-width: 1024px) 58vw, 100vw"
              className="object-cover"
            />
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 28 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.45, ease: "easeOut" }}
            className="relative z-10 mx-4 -mt-16 mb-10 w-40 sm:w-52 lg:absolute lg:-bottom-2 lg:left-10 lg:mx-0 lg:mt-0 lg:mb-0 lg:w-60"
          >
            <div className="relative aspect-[3/4] overflow-hidden border-4 border-cream shadow-xl shadow-ink/10">
              <Image
                src={SITE_IMAGES.heroSecondary}
                alt="Detail of a VELORA tailored garment"
                fill
                sizes="240px"
                className="object-cover"
              />
            </div>
          </motion.div>

          {featured ? (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.7, delay: 0.6, ease: "easeOut" }}
              className="absolute right-4 bottom-24 z-10 hidden sm:block lg:right-8 lg:bottom-10"
            >
              <Link
                href={`/product/${featured.slug}`}
                className="group block bg-cream/95 p-4 shadow-lg shadow-ink/10 backdrop-blur transition-colors hover:bg-cream"
                aria-label={`Bestseller: ${featured.name}, ${formatPrice(featured.price)}`}
              >
                <p className="kicker text-bronze-deep">Bestseller</p>
                <p className="mt-1.5 font-display text-base text-ink group-hover:underline group-hover:underline-offset-4">
                  {featured.name}
                </p>
                <p className="mt-0.5 text-sm font-semibold text-clay">
                  {formatPrice(featured.price)}
                </p>
              </Link>
            </motion.div>
          ) : null}
        </div>
      </div>
    </section>
  );
}
