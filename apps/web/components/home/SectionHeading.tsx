import Link from "next/link";
import { ArrowRight } from "lucide-react";

export interface SectionHeadingProps {
  index: string;
  kicker: string;
  title: string;
  href?: string;
  linkLabel?: string;
  dark?: boolean;
}

export function SectionHeading({
  index,
  kicker,
  title,
  href,
  linkLabel,
  dark = false,
}: SectionHeadingProps) {
  return (
    <div className="mb-12 sm:mb-16">
      <div className="flex flex-wrap items-end justify-between gap-6">
        <div className="flex items-start gap-5">
          <span
            aria-hidden="true"
            className={`mt-2 hidden size-11 shrink-0 rotate-45 items-center justify-center border sm:flex ${dark ? "border-gold/50" : "border-bronze/40"}`}
          >
            <span
              className={`-rotate-45 font-display text-sm ${dark ? "text-gold" : "text-bronze-deep"}`}
            >
              {index}
            </span>
          </span>
          <div>
            <p
              className={`kicker flex items-center gap-3 ${dark ? "text-champagne/80" : "text-clay"}`}
            >
              <span
                aria-hidden="true"
                className="inline-block h-px w-10 bg-gold"
              />
              {kicker}
            </p>
            <h2
              className={`mt-4 font-display text-5xl leading-[1.02] font-medium tracking-tight sm:text-6xl ${dark ? "text-ivory" : "text-ink"}`}
            >
              {title}
            </h2>
          </div>
        </div>
        {href ? (
          <Link
            href={href}
            className={`group inline-flex h-11 items-center gap-2 border px-5 text-[11px] font-bold tracking-[0.22em] uppercase transition-colors duration-300 ${
              dark
                ? "border-ivory/30 text-ivory hover:border-gold hover:bg-gold hover:text-noir"
                : "border-ink/25 text-ink hover:border-ink hover:bg-ink hover:text-ivory"
            }`}
          >
            {linkLabel ?? "View all"}
            <ArrowRight
              className="size-4 transition-transform group-hover:translate-x-0.5"
              aria-hidden="true"
            />
          </Link>
        ) : null}
      </div>
      <div
        aria-hidden="true"
        className={`mt-8 h-px w-full ${dark ? "bg-ivory/10" : "bg-ink/10"}`}
      />
    </div>
  );
}
