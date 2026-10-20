import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SITE_IMAGES } from "@/lib/data/content";

export function PromoBand() {
  return (
    <section className="relative overflow-hidden bg-ink text-ivory">
      <div aria-hidden="true" className="absolute inset-0">
        <Image
          src={SITE_IMAGES.promoBand}
          alt=""
          fill
          sizes="100vw"
          className="object-cover opacity-40"
        />
        <div className="absolute inset-0 bg-black/45" />
      </div>
      <div className="relative mx-auto w-full max-w-7xl px-4 py-20 sm:px-6 sm:py-28 lg:px-8">
        <div className="max-w-2xl">
          <p className="kicker text-bronze-soft">The Atelier Event</p>
          <h2 className="mt-4 font-display text-4xl leading-[1.05] font-medium sm:text-6xl">
            Up to 40% off <em className="text-bronze-soft italic">Icons</em>
          </h2>
          <p className="mt-5 max-w-lg text-base leading-relaxed text-ivory/85">
            The pieces that built the house, at their most generous — for a
            short atelier event only. Take a further 10% off your first order
            with code{" "}
            <span className="font-semibold tracking-[0.14em] text-ivory">
              WELCOME10
            </span>
            .
          </p>
          <Button
            render={<Link href="/sale" />}
            className="mt-9 h-12 rounded-none bg-bronze px-7 text-sm font-semibold text-ivory hover:bg-bronze-deep"
          >
            Shop the Sale
            <ArrowRight className="size-4" aria-hidden="true" />
          </Button>
        </div>
      </div>
    </section>
  );
}
