import Image from "next/image";
import Link from "next/link";
import { ArrowRight, HandHeart, Leaf, Recycle } from "lucide-react";
import { SITE_IMAGES } from "@/lib/data/content";

const VALUES = [
  {
    icon: Leaf,
    title: "Natural fibres",
    copy: "Wool, linen, cotton and silk — traced to source, never blended into obscurity.",
  },
  {
    icon: HandHeart,
    title: "Finished by hand",
    copy: "Buttons sewn, hems felled and edges bound by the people who cut the cloth.",
  },
  {
    icon: Recycle,
    title: "Repairs for life",
    copy: "Send any VELORA piece back, at any age. We repair it and return it, free.",
  },
];

export function BrandStory() {
  return (
    <section className="bg-cream py-20 sm:py-28">
      <div className="mx-auto grid w-full max-w-7xl grid-cols-1 items-center gap-12 px-4 sm:px-6 lg:grid-cols-2 lg:gap-16 lg:px-8">
        <div className="relative aspect-[4/5] w-full overflow-hidden bg-linen sm:aspect-[5/4] lg:aspect-[4/5]">
          <Image
            src={SITE_IMAGES.brandStory}
            alt="Inside the VELORA atelier, garments being finished by hand"
            fill
            sizes="(min-width: 1024px) 50vw, 100vw"
            className="object-cover"
          />
        </div>
        <div>
          <p className="kicker text-clay">
            <span className="text-bronze">05</span>
            <span aria-hidden="true" className="mx-2 text-bronze">
              —
            </span>
            The House
          </p>
          <h2 className="mt-3 font-display text-4xl leading-[1.05] font-medium tracking-tight text-ink sm:text-5xl">
            Considered, not seasonal.
          </h2>
          <p className="mt-6 leading-relaxed text-clay">
            VELORA began with a simple frustration: wardrobes full of clothes
            and nothing worth keeping. So we make fewer pieces, from better
            cloth, with the patience fast fashion forgot — silhouettes that
            outlast trends and construction that outlasts wear.
          </p>
          <p className="mt-4 leading-relaxed text-clay">
            Every design is prototyped, worn, washed and worn again by our own
            atelier before it earns a place in the collection. If it does not
            improve with age, it does not leave the house.
          </p>
          <ul className="mt-9 space-y-6">
            {VALUES.map((value) => (
              <li key={value.title} className="flex gap-4">
                <span className="flex size-11 shrink-0 items-center justify-center border border-ink/10 bg-ivory text-bronze-deep">
                  <value.icon className="size-5" aria-hidden="true" />
                </span>
                <span>
                  <span className="block font-display text-lg text-ink">
                    {value.title}
                  </span>
                  <span className="mt-1 block text-sm leading-relaxed text-clay">
                    {value.copy}
                  </span>
                </span>
              </li>
            ))}
          </ul>
          <Link
            href="/about"
            className="group mt-10 inline-flex items-center gap-2 border-b border-ink/20 pb-1 text-sm font-semibold text-ink transition-colors hover:border-bronze hover:text-bronze-deep"
          >
            Our story
            <ArrowRight
              className="size-4 transition-transform group-hover:translate-x-0.5"
              aria-hidden="true"
            />
          </Link>
        </div>
      </div>
    </section>
  );
}
