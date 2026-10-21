import { TESTIMONIALS } from "@/lib/data/content";
import { RatingStars } from "@/components/product/RatingStars";
import { SectionHeading } from "./SectionHeading";

export function Testimonials() {
  return (
    <section className="lux-section relative overflow-hidden bg-noir text-ivory">
      <p
        aria-hidden="true"
        className="text-outline-ivory pointer-events-none absolute -top-4 right-0 font-display text-[16vw] leading-none font-semibold tracking-tight select-none"
      >
        Adored
      </p>
      <div className="relative mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
        <SectionHeading
          index="06"
          kicker="Word of Mouth"
          title="Worn, loved, written home about"
          dark
        />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5 lg:grid-cols-4">
          {TESTIMONIALS.map((testimonial) => (
            <figure
              key={`${testimonial.author}-${testimonial.quote.slice(0, 24)}`}
              className="group flex flex-col border border-ivory/12 bg-ivory/[0.04] p-7 transition-colors duration-300 hover:border-gold/50 hover:bg-ivory/[0.07] sm:p-8"
            >
              <span
                aria-hidden="true"
                className="text-gold-grad font-display text-5xl leading-none"
              >
                &ldquo;
              </span>
              <div className="mt-4">
                <RatingStars rating={testimonial.rating} size={14} />
              </div>
              <blockquote className="mt-4 flex-1 font-display text-lg leading-snug text-ivory italic">
                {testimonial.quote}
              </blockquote>
              <figcaption className="mt-7 border-t border-ivory/12 pt-5">
                <span className="block text-sm font-semibold text-ivory">
                  {testimonial.author}
                </span>
                <span className="mt-1 block text-[10px] font-semibold tracking-[0.22em] text-champagne/70 uppercase">
                  {testimonial.role}
                </span>
              </figcaption>
            </figure>
          ))}
        </div>
      </div>
    </section>
  );
}

export default Testimonials;
