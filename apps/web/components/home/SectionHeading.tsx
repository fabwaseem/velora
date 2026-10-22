import Link from "next/link";
import { ArrowRight } from "lucide-react";

export interface SectionHeadingProps {
  index: string;
  kicker: string;
  title: string;
  href?: string;
  linkLabel?: string;
}

export function SectionHeading({
  index,
  kicker,
  title,
  href,
  linkLabel,
}: SectionHeadingProps) {
  return (
    <div className="mb-10 flex flex-wrap items-end justify-between gap-6 sm:mb-12">
      <div>
        <p className="kicker flex items-center gap-3 text-clay">
          <span className="text-bronze">{index}</span>
          <span aria-hidden="true" className="h-px w-6 shrink-0 bg-bronze/60" />
          {kicker}
        </p>
        <h2 className="mt-3 font-display text-4xl leading-[1.05] font-medium tracking-tight text-ink sm:text-5xl">
          {title}
        </h2>
      </div>
      {href ? (
        <Link
          href={href}
          className="group inline-flex items-center gap-2 border-b border-ink/20 pb-1 text-sm font-semibold text-ink transition-colors hover:border-bronze hover:text-bronze-deep"
        >
          {linkLabel ?? "View all"}
          <ArrowRight
            className="size-4 transition-transform group-hover:translate-x-0.5"
            aria-hidden="true"
          />
        </Link>
      ) : null}
    </div>
  );
}
