import { TESTIMONIALS } from "@/lib/data/content";
import { RatingStars } from "@/components/product/RatingStars";

export interface TestimonialItem {
  quote: string;
  author: string;
  role: string;
  rating: number;
}

export function Testimonials({ items }: { items?: TestimonialItem[] } = {}) {
  const testimonials = items && items.length > 0 ? items : TESTIMONIALS;
  return (
    <section className="bg-parchment py-20 sm:py-28">
      <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mb-10 sm:mb-12">
          <p className="kicker text-clay">
            <span className="text-bronze">06</span>
            <span aria-hidden="true" className="mx-2 text-bronze">
              —
            </span>
            Word of Mouth
          </p>
          <h2 className="mt-3 font-display text-4xl leading-[1.05] font-medium tracking-tight text-ink sm:text-5xl">
            Worn, loved, written home about
          </h2>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5 lg:grid-cols-4">
          {testimonials.map((testimonial) => (
            <figure
              key={`${testimonial.author}-${testimonial.quote.slice(0, 24)}`}
              className="flex flex-col border border-ink/10 bg-cream p-6 sm:p-7"
            >
              <RatingStars rating={testimonial.rating} size={14} />
              <blockquote className="mt-4 flex-1 font-display text-lg leading-snug text-ink italic">
                “{testimonial.quote}”
              </blockquote>
              <figcaption className="mt-6 border-t border-ink/10 pt-4">
                <span className="block text-sm font-semibold text-ink">
                  {testimonial.author}
                </span>
                <span className="mt-0.5 block text-xs tracking-wide text-clay uppercase">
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
