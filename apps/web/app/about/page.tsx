import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Globe, HandHeart, Leaf, Recycle } from "lucide-react";
import { SITE_IMAGES } from "@/lib/data/content";


const VALUES = [
  {
    Icon: Leaf,
    title: "Natural fibres only",
    body: "Wool, linen, cotton and silk from certified mills. No virgin synthetics — if it cannot return to the earth one day, we do not cut it.",
  },
  {
    Icon: HandHeart,
    title: "Finished by hand",
    body: "Buttons sewn by hand, hems finished by a person whose name is stitched inside your garment. Machines assist; people decide.",
  },
  {
    Icon: Recycle,
    title: "Repairs for life",
    body: "Send any VELORA piece back at any age and we repair it free. A garment that lasts decades is the only honest sustainability claim.",
  },
  {
    Icon: Globe,
    title: "Sourced responsibly",
    body: "Fourteen ateliers, all visited twice a year, all paid above living-wage benchmarks we publish in our annual report.",
  },
];

const NUMBERS = [
  { value: "2019", label: "Founded in a two-room studio" },
  { value: "48k", label: "Customers dressed worldwide" },
  { value: "32", label: "Pieces in the permanent collection" },
  { value: "14", label: "Partner ateliers" },
];

const TIMELINE = [
  {
    year: "2019",
    title: "The first pattern block",
    body: "VELORA begins with twelve pieces and one belief: a wardrobe should be edited, not expanded. Every pattern is still cut from those first blocks.",
  },
  {
    year: "2021",
    title: "Our first atelier",
    body: "We open a dedicated atelier so finishing, repairs and quality live under one roof — and every maker signs the garments they complete.",
  },
  {
    year: "2023",
    title: "Repairs for life",
    body: "The repairs-for-life promise launches. The oldest garment returned so far was from our very first run — it went home with a new cuff and its story intact.",
  },
  {
    year: "2026",
    title: "The permanent collection",
    body: "Thirty-two pieces, refined for seven years, now form the complete permanent collection. Nothing seasonal, nothing disposable.",
  },
];

function AboutPageStatic() {
  return (
    <div>
      <section className="relative overflow-hidden bg-ink text-ivory">
        <div className="absolute inset-0">
          <Image
            src={SITE_IMAGES.aboutHero}
            alt="Inside the VELORA atelier"
            fill
            priority
            sizes="100vw"
            className="object-cover opacity-45"
          />
        </div>
        <div className="relative mx-auto w-full max-w-7xl px-4 py-24 sm:px-6 lg:px-8 lg:py-32">
          <p className="kicker text-bronze-soft">Our story</p>
          <h1 className="mt-4 max-w-2xl font-display text-5xl leading-tight sm:text-6xl">
            Considered, not seasonal.
          </h1>
          <p className="mt-5 max-w-xl text-lg text-ivory/80">
            We make fewer, better clothes — a permanent collection designed to
            be worn for decades, not discarded by spring.
          </p>
        </div>
      </section>

      <section className="mx-auto grid w-full max-w-7xl items-center gap-10 px-4 py-16 sm:px-6 lg:grid-cols-2 lg:px-8 lg:py-24">
        <div className="relative aspect-[4/3] overflow-hidden bg-parchment">
          <Image
            src={SITE_IMAGES.brandStory}
            alt="Hands finishing a VELORA garment"
            fill
            sizes="(min-width: 1024px) 50vw, 100vw"
            className="object-cover"
          />
        </div>
        <div>
          <p className="kicker text-bronze-deep">Why we exist</p>
          <h2 className="mt-3 font-display text-3xl text-ink sm:text-4xl">
            A wardrobe you finish, not one you chase
          </h2>
          <p className="mt-4 leading-relaxed text-clay">
            Fashion moves at a pace nobody asked for: thousands of new styles a
            week, each designed to feel old by the next. VELORA was founded as
            the opposite — one permanent collection, improved slowly, where a
            coat bought today is still the right coat in ten years.
          </p>
          <p className="mt-4 leading-relaxed text-clay">
            That discipline shapes everything: natural fibres that age
            gracefully, silhouettes drawn from tailoring rather than trends,
            and construction honest enough to repair rather than replace. We
            would rather sell you one perfect piece than five almost-right
            ones.
          </p>
        </div>
      </section>

      <section className="border-y border-ink/10 bg-parchment/60">
        <div className="mx-auto w-full max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <p className="kicker text-bronze-deep">What we hold to</p>
          <h2 className="mt-3 font-display text-3xl text-ink">Four promises</h2>
          <div className="mt-10 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
            {VALUES.map(({ Icon, title, body }) => (
              <article key={title}>
                <span className="flex size-12 items-center justify-center rounded-full bg-ink text-ivory">
                  <Icon className="size-5" />
                </span>
                <h3 className="mt-4 font-display text-xl text-ink">{title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-clay">{body}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="bg-ink text-ivory">
        <div className="mx-auto grid w-full max-w-7xl grid-cols-2 gap-8 px-4 py-14 sm:px-6 lg:grid-cols-4 lg:px-8">
          {NUMBERS.map((n) => (
            <div key={n.label}>
              <p className="font-display text-5xl text-bronze-soft">{n.value}</p>
              <p className="mt-2 text-sm text-ivory/70">{n.label}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="mx-auto w-full max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-24">
        <p className="kicker text-bronze-deep">The journey</p>
        <h2 className="mt-3 font-display text-3xl text-ink">Seven years, slowly</h2>
        <ol className="mt-10 space-y-0">
          {TIMELINE.map((entry, i) => (
            <li
              key={entry.year}
              className="grid gap-3 border-t border-ink/10 py-8 sm:grid-cols-[120px_1fr] sm:gap-8"
            >
              <p className="font-display text-3xl text-bronze-deep">
                {entry.year}
              </p>
              <div>
                <h3 className="font-display text-xl text-ink">{entry.title}</h3>
                <p className="mt-2 max-w-2xl leading-relaxed text-clay">
                  {entry.body}
                </p>
                {i === TIMELINE.length - 1 && <span className="sr-only">Latest</span>}
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section className="mx-auto w-full max-w-7xl px-4 pb-20 sm:px-6 lg:px-8">
        <div className="bg-parchment px-6 py-12 text-center sm:px-12">
          <h2 className="font-display text-3xl text-ink">
            Start with one perfect piece
          </h2>
          <p className="mx-auto mt-3 max-w-md text-clay">
            Browse the permanent collection — thirty-two pieces, each made to
            be the last of its kind you need to buy.
          </p>
          <Link
            href="/shop"
            className="mt-7 inline-flex h-12 items-center gap-2 bg-ink px-7 text-sm font-semibold text-ivory transition-colors hover:bg-ink-2"
          >
            Shop the collection <ArrowRight className="size-4" />
          </Link>
        </div>
      </section>
    </div>
  );
}

import { fetchContentPage } from "@/lib/services/storefront";
import { CmsPageView } from "@/components/CmsPageView";

export const revalidate = 60;

export async function generateMetadata(): Promise<Metadata> {
  const page = await fetchContentPage("about");
  return {
    title: page?.seoTitle ?? page?.title ?? "About",
    description: page?.seoDescription ?? "The VELORA story.",
  };
}

export default async function AboutPage() {
  const page = await fetchContentPage("about");
  if (page) return <CmsPageView page={page} />;
  return <AboutPageStatic />;
}
