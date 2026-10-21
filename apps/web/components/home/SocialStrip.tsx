import Image from "next/image";
import { ArrowUpRight } from "lucide-react";
import { SITE_IMAGES } from "@/lib/data/content";

export function SocialStrip() {
  return (
    <section className="lux-section bg-ivory">
      <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mb-10 text-center">
          <p className="kicker text-bronze-deep">@velora</p>
          <h2 className="mt-3 font-display text-3xl font-medium tracking-tight text-ink sm:text-4xl">
            Worn by you
          </h2>
          <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-clay">
            Tag <span className="font-semibold text-ink">#MyVelora</span> for a
            chance to be featured in the atelier journal.
          </p>
        </div>
        <ul className="grid grid-cols-3 gap-2 sm:gap-3 lg:grid-cols-6">
          {SITE_IMAGES.socialStrip.map((src, i) => (
            <li key={src} className="group relative aspect-square overflow-hidden bg-linen">
              <Image
                src={src}
                alt={`VELORA worn by a customer — look ${i + 1}`}
                fill
                sizes="(min-width: 1024px) 17vw, 33vw"
                className="object-cover transition duration-[900ms] group-hover:scale-110"
              />
              <span aria-hidden="true" className="absolute inset-0 flex items-center justify-center bg-noir/55 opacity-0 transition-opacity duration-300 group-hover:opacity-100">
                <span className="flex size-11 items-center justify-center rounded-full bg-gold text-noir">
                  <ArrowUpRight className="size-5" />
                </span>
              </span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
