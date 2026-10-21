import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SITE_IMAGES } from "@/lib/data/content";

export interface PromoBandProps {
  kicker?: string;
  title?: string;
  text?: string;
  code?: string;
  image?: string;
  ctaLabel?: string;
  ctaHref?: string;
}

export function PromoBand({
  kicker = "The Atelier Event",
  title = "Up to 40% off Icons",
  text = "The pieces that built the house, at their most generous — for a short atelier event only. Take a further 10% off your first order with code",
  code = "WELCOME10",
  image,
  ctaLabel = "Shop the Sale",
  ctaHref = "/sale",
}: PromoBandProps = {}) {
  const words = title.trim().split(/\s+/);
  const lastWord = words.length > 1 ? words[words.length - 1] : null;
  const head = lastWord ? words.slice(0, -1).join(" ") : title;
  return (
    <section className="relative overflow-hidden bg-ink text-ivory">
      <div aria-hidden="true" className="absolute inset-0">
        <Image
          src={image || SITE_IMAGES.promoBand}
          alt=""
          fill
          sizes="100vw"
          className="object-cover opacity-40"
        />
        <div className="absolute inset-0 bg-black/45" />
      </div>
      <div className="relative mx-auto w-full max-w-7xl px-4 py-20 sm:px-6 sm:py-28 lg:px-8">
        <div className="max-w-2xl">
          <p className="kicker text-bronze-soft">{kicker}</p>
          <h2 className="mt-4 font-display text-4xl leading-[1.05] font-medium sm:text-6xl">
            {head}
            {lastWord ? (
              <>
                {" "}
                <em className="text-bronze-soft italic">{lastWord}</em>
              </>
            ) : null}
          </h2>
          <p className="mt-5 max-w-lg text-base leading-relaxed text-ivory/85">
            {text}
            {code ? (
              <>
                {" "}
                <span className="font-semibold tracking-[0.14em] text-ivory">
                  {code}
                </span>
                .
              </>
            ) : null}
          </p>
          <Button
            render={<Link href={ctaHref} />}
            className="mt-9 h-12 rounded-none bg-bronze px-7 text-sm font-semibold text-ivory hover:bg-bronze-deep"
          >
            {ctaLabel}
            <ArrowRight className="size-4" aria-hidden="true" />
          </Button>
        </div>
      </div>
    </section>
  );
}
