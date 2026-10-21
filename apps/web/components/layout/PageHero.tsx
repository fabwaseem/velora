import type { ReactNode } from "react";
import Image from "next/image";

export interface PageHeroProps {
  kicker: string;
  title: ReactNode;
  description?: string;
  meta?: ReactNode;
  image?: string;
  watermark?: string;
}

/**
 * Premium page header used across shop, collections, sale and content
 * pages: noir campaign band with gold kicker, oversized Fraunces title
 * and an outlined watermark word behind it.
 */
export function PageHero({
  kicker,
  title,
  description,
  meta,
  image,
  watermark,
}: PageHeroProps) {
  return (
    <header className="relative overflow-hidden bg-noir text-ivory">
      {image ? (
        <>
          <Image
            src={image}
            alt=""
            fill
            priority
            sizes="100vw"
            className="animate-kenburns object-cover opacity-55"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-r from-noir/90 via-noir/55 to-noir/20"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-t from-noir/80 via-transparent to-noir/30"
          />
        </>
      ) : (
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(201,162,94,0.22),transparent_55%)]"
        />
      )}
      {watermark ? (
        <p
          aria-hidden="true"
          className="text-outline-ivory pointer-events-none absolute -right-4 -bottom-8 font-display text-[15vw] leading-none font-semibold whitespace-nowrap select-none"
        >
          {watermark}
        </p>
      ) : null}
      <div
        aria-hidden="true"
        className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-gold/70 to-transparent"
      />
      <div className="relative mx-auto w-full max-w-7xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8 lg:py-24">
        <p className="kicker flex items-center gap-3 text-champagne/90">
          <span aria-hidden="true" className="inline-block h-px w-10 bg-gold" />
          {kicker}
        </p>
        <h1 className="mt-5 font-display text-6xl leading-[0.98] font-medium tracking-tight sm:text-7xl">
          {title}
        </h1>
        {description ? (
          <p className="mt-5 max-w-xl text-base leading-relaxed text-ivory/78 sm:text-lg">
            {description}
          </p>
        ) : null}
        {meta ? (
          <div className="mt-8 flex flex-wrap items-center gap-x-7 gap-y-2 border-t border-ivory/15 pt-6 text-[11px] font-bold tracking-[0.24em] text-ivory/70 uppercase">
            {meta}
          </div>
        ) : null}
      </div>
    </header>
  );
}

export default PageHero;
