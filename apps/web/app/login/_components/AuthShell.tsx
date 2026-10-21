import Image from "next/image";
import { SITE_IMAGES } from "@/lib/data/content";

export function AuthShell({
  children,
  quote = "Clothing should be the quietest, most certain decision of your day.",
  quoteBy = "The VELORA studio book, 2019",
}: {
  children: React.ReactNode;
  quote?: string;
  quoteBy?: string;
}) {
  return (
    <div className="mx-auto grid w-full max-w-7xl lg:min-h-[calc(100dvh-160px)] lg:grid-cols-2">
      <div className="flex items-center px-4 py-14 sm:px-6 lg:px-12">
        <div className="mx-auto w-full max-w-md">{children}</div>
      </div>
      <div className="relative hidden overflow-hidden bg-noir lg:block">
        <Image
          src={SITE_IMAGES.authPanel}
          alt="A VELORA piece in natural light"
          fill
          priority
          sizes="50vw"
          className="animate-kenburns object-cover opacity-70"
        />
        <div aria-hidden="true" className="lux-frame z-10" />
        <div className="absolute inset-x-0 bottom-0 z-20 bg-gradient-to-t from-noir/90 to-transparent p-10 pt-24">
          <blockquote className="font-display text-3xl leading-snug text-ivory italic">
            “{quote}”
          </blockquote>
          <p className="mt-3 text-xs font-semibold tracking-[0.2em] text-bronze-soft uppercase">
            {quoteBy}
          </p>
        </div>
      </div>
    </div>
  );
}
