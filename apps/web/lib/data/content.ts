import type { Faq, PromoCode, Testimonial } from "./types";

const img = (id: string) => `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=1200&q=80`;

export const TESTIMONIALS: Testimonial[] = [
  {
    id: "t1",
    quote: "VELORA is the first brand where the product that arrives is better than the product in the photograph. My wool coat has been worn a hundred times and still looks new.",
    author: "Sofia Lindqvist",
    role: "Creative Director, Stockholm",
    rating: 5,
  },
  {
    id: "t2",
    quote: "The tailoring is immaculate and the sizing advice was spot on. I ordered the full Modern Tailoring set and it resolved my entire work wardrobe in one delivery.",
    author: "James Whitfield",
    role: "Architect, London",
    rating: 5,
  },
  {
    id: "t3",
    quote: "Returns were painless, support replied within the hour, and the replacement arrived before my event. This is how online fashion should work.",
    author: "Priya Nair",
    role: "Surgeon, Toronto",
    rating: 5,
  },
  {
    id: "t4",
    quote: "I buy less now, and better. Every VELORA piece I own earns its place — the leather tote alone has replaced three bags I never truly liked.",
    author: "Amara Shah",
    role: "Atelier Circle member since 2023",
    rating: 5,
  },
];

export const FAQS: Faq[] = [
  { q: "How long does shipping take?", a: "Orders are dispatched within 1–2 business days. Standard delivery takes 3–5 business days and is free on orders over $250; express delivery (2–3 business days) is available at checkout for $24." },
  { q: "What is your returns policy?", a: "You have 60 days from delivery to return any unworn item with tags attached for a full refund. Returns are free within the US and EU — start one from your account page and we will email a prepaid label." },
  { q: "How does VELORA sizing run?", a: "Our apparel is true to size with a tailored fit. Between sizes, we recommend sizing up for knitwear and coats you plan to layer. Each product page carries garment measurements in centimetres and inches." },
  { q: "Can I exchange for a different size or colour?", a: "Yes. Exchanges ship free both ways and the replacement is reserved the moment your return is scanned, so popular sizes do not sell out while you wait." },
  { q: "Which payment methods do you accept?", a: "We accept Visa, Mastercard, Amex, Apple Pay, Google Pay and PayPal. All payments are processed over encrypted connections and we never store full card numbers." },
  { q: "Do you offer payment in instalments?", a: "Orders over $150 can be split into four interest-free payments at checkout. There are no fees when payments are made on schedule." },
  { q: "How do I care for silk and cashmere?", a: "Silk is best dry cleaned or hand washed cold with a specialist detergent. Cashmere should be washed cold on a wool cycle, dried flat, and stored folded with cedar to keep it at its best." },
  { q: "How should I care for leather goods?", a: "Keep leather away from prolonged direct sunlight, condition it every few months, and store bags stuffed with tissue in their dust bag. Small scuffs can be buffed out with a soft, dry cloth." },
  { q: "Do promo codes combine with sale prices?", a: "One promo code can be used per order, and codes apply to full-price and sale items unless stated otherwise. WELCOME10 gives 10% off your first order with no minimum spend." },
  { q: "How do I track my order?", a: "As soon as your order ships you will receive a tracking link by email. You can also follow every step — placed, packed, shipped, out for delivery, delivered — from the Orders section of your account." },
];

export const PROMO_CODES: PromoCode[] = [
  { code: "WELCOME10", percentOff: 10, minSubtotal: 0, description: "10% off your first order" },
  { code: "ATELIER15", percentOff: 15, minSubtotal: 300, description: "15% off orders over $300" },
];

export const ANNOUNCEMENTS: string[] = [
  "Complimentary shipping on orders over $250",
  "The Autumn Edit has arrived — new season, limited runs",
  "WELCOME10: 10% off your first order",
];

export const POPULAR_SEARCHES: string[] = [
  "wool coat",
  "silk dress",
  "chelsea boots",
  "leather tote",
  "cashmere",
  "blazer",
];

export const SITE_IMAGES: {
  hero: string;
  heroSecondary: string;
  brandStory: string;
  promoBand: string;
  socialStrip: string[];
  aboutHero: string;
  authPanel: string;
} = {
  hero: img("1490481651871-ab68de25d43d"),
  heroSecondary: img("1483985988355-763728e1935b"),
  brandStory: img("1441986300917-64674bd600d8"),
  promoBand: img("1445205170230-053b83016050"),
  socialStrip: [
    img("1524504388940-b1c1722653e1"),
    img("1507003211169-0a1dd7228f2d"),
    img("1529626455594-4ff0802cfb7e"),
    img("1552374196-c4e7ffc6e126"),
    img("1534528741775-53994a69daeb"),
    img("1508214751196-bcfd4ca60f91"),
  ],
  aboutHero: img("1492707892479-7bc8d5a4ee93"),
  authPanel: img("1441984904996-e0b6ba687e04"),
};
