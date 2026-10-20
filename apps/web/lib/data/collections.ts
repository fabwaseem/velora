import type { Collection } from "./types";

const img = (id: string) => `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=1200&q=80`;

export const COLLECTIONS: Collection[] = [
  {
    slug: "autumn-edit",
    name: "The Autumn Edit",
    tagline: "Layers for the turning season",
    description:
      "Double-faced wool coats, cashmere knits and leather boots in a palette of camel, charcoal and deep burgundy. Fifteen pieces designed to be layered, mixed and lived in from the first cold morning through to spring.",
    season: "Autumn–Winter 2026",
    image: img("1445205170230-053b83016050"),
  },
  {
    slug: "evening-icons",
    name: "Evening Icons",
    tagline: "After-dark, perfected",
    description:
      "Slip dresses, satin gowns, tuxedo shirting and jewellery that catches candlelight. Evening Icons is our study in restraint — nothing shouts, everything lingers. Cut close, finished by hand, made for the photographs you keep.",
    season: "Resort 2026",
    image: img("1469334031218-e382a71b716b"),
  },
  {
    slug: "modern-tailoring",
    name: "Modern Tailoring",
    tagline: "Sharp lines, soft construction",
    description:
      "Blazers, trousers and shirting rebuilt without the stiffness — half canvases, natural shoulders and cloth with give. Modern Tailoring is suiting for people who move, travel and occasionally run for trains.",
    season: "Autumn–Winter 2026",
    image: img("1441986300917-64674bd600d8"),
  },
];
