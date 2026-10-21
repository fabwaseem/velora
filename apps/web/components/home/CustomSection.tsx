import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";

export interface CustomSectionProps {
  kicker?: string;
  title?: string;
  body?: string;
  image?: string;
  ctaLabel?: string;
  ctaHref?: string;
}

/** Free-form content band managed from the admin Storefront editor. */
export function CustomSection({
  kicker,
  title,
  body,
  image,
  ctaLabel,
  ctaHref,
}: CustomSectionProps) {
  if (!title && !body) return null;
  const paragraphs = (body ?? "").split(/\n\s*\n/).filter(Boolean);
  return (
    <section className="bg-parchment py-20 sm:py-28">
      <div
        className={`mx-auto grid w-full max-w-7xl grid-cols-1 items-center gap-12 px-4 sm:px-6 lg:px-8 ${
          image ? "lg:grid-cols-2 lg:gap-16" : ""
        }`}
      >
        {image ? (
          <div className="relative aspect-[4/3] w-full overflow-hidden bg-linen">
            <Image
              src={image}
              alt={title ?? ""}
              fill
              sizes="(min-width: 1024px) 50vw, 100vw"
              className="object-cover"
            />
          </div>
        ) : null}
        <div className={image ? "" : "mx-auto max-w-2xl text-center"}>
          {kicker ? <p className="kicker text-clay">{kicker}</p> : null}
          {title ? (
            <h2 className="mt-3 font-display text-4xl leading-[1.05] font-medium tracking-tight text-ink sm:text-5xl">
              {title}
            </h2>
          ) : null}
          {paragraphs.map((para, i) => (
            <p key={i} className="mt-5 leading-relaxed text-clay">
              {para}
            </p>
          ))}
          {ctaLabel && ctaHref ? (
            <Link
              href={ctaHref}
              className="group mt-8 inline-flex items-center gap-2 border-b border-ink/20 pb-1 text-sm font-semibold text-ink transition-colors hover:border-bronze hover:text-bronze-deep"
            >
              {ctaLabel}
              <ArrowRight
                className="size-4 transition-transform group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </Link>
          ) : null}
        </div>
      </div>
    </section>
  );
}
