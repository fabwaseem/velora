import Image from "next/image";
import { SITE_IMAGES } from "@/lib/data/content";

export function SocialStrip() {
  return (
    <section className="bg-ivory py-20 sm:py-24">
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
                className="object-cover transition duration-500 group-hover:scale-105 group-hover:opacity-85"
              />
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
