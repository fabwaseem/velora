import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { SITE_IMAGES } from "@/lib/data/content";

export function PromoBand() {
  return (
    <section className="bg-ivory px-3 sm:px-5">
      <div className="relative mx-auto grid w-full max-w-[1440px] overflow-hidden bg-noir text-ivory lg:grid-cols-2">
        <div aria-hidden="true" className="lux-frame z-10 hidden lg:block" />
        {/* Copy */}
        <div className="relative flex flex-col justify-center px-6 py-16 sm:px-12 sm:py-20 lg:py-24">
          <p className="kicker flex items-center gap-3 text-champagne/85">
            <span aria-hidden="true" className="inline-block h-px w-10 bg-gold" />
            The Atelier Event
          </p>
          <p className="mt-7 font-display text-7xl leading-none font-medium sm:text-8xl">
            <span className="text-gold-grad">−40%</span>
          </p>
          <h2 className="mt-4 font-display text-4xl leading-[1.05] font-medium sm:text-5xl">
            Icons, at their most generous
          </h2>
          <p className="mt-5 max-w-md leading-relaxed text-ivory/75">
            The pieces that built the house — for a short atelier event only.
            Take a further 10% off your first order with the code below.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-4">
            <span className="border border-dashed border-gold/70 px-5 py-3 font-display text-lg tracking-[0.3em] text-champagne">
              WELCOME10
            </span>
            <Link
              href="/sale"
              className="bg-gold-grad group inline-flex h-12 items-center gap-2.5 px-7 text-xs font-bold tracking-[0.22em] text-noir uppercase transition-transform duration-300 hover:-translate-y-0.5"
            >
              Shop the sale
              <ArrowRight
                className="size-4 transition-transform group-hover:translate-x-1"
                aria-hidden="true"
              />
            </Link>
          </div>
          <p className="mt-7 text-[11px] font-semibold tracking-[0.24em] text-ivory/45 uppercase">
            Limited runs — when they are gone, they return to the archive
          </p>
        </div>
        {/* Imagery */}
        <div className="relative min-h-80 overflow-hidden lg:min-h-full">
          <Image
            src={SITE_IMAGES.promoBand}
            alt="Pieces from the VELORA atelier event"
            fill
            sizes="(min-width: 1024px) 50vw, 100vw"
            className="object-cover"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-r from-noir/50 via-transparent to-transparent"
          />
          <p
            aria-hidden="true"
            className="absolute right-6 bottom-6 hidden font-display text-6xl text-ivory/25 italic sm:block"
          >
            Icons
          </p>
        </div>
      </div>
    </section>
  );
}

export default PromoBand;
