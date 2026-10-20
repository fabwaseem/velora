import type { Category } from "./types";

const img = (id: string) => `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=1200&q=80`;

export const CATEGORIES: Category[] = [
  {
    slug: "women",
    name: "Women",
    tagline: "Sculpted silhouettes, softened tailoring",
    description:
      "Dresses, coats and separates cut with intention — fluid silk, double-faced wool and knitwear that holds its shape from morning to midnight. Every piece is designed in-house and made to be worn on repeat.",
    editorial:
      "This season the women's line leans into contrast: sharp shoulders over liquid fabrics, tailoring borrowed from menswear and finished with a distinctly feminine hand. We build each garment around movement, so nothing pulls, twists or needs adjusting through the day. These are the pieces our stylists reach for first — and the ones our customers reorder in a second colour.",
    image: img("1490481651871-ab68de25d43d"),
  },
  {
    slug: "men",
    name: "Men",
    tagline: "Modern tailoring, zero stiffness",
    description:
      "Overcoats, suits and everyday staples rebuilt for comfort — half-canvassed jackets, breathable merino and trousers with a clean, tapered line. Considered clothing that works as hard as you do.",
    editorial:
      "Our men's collection starts with the shoulder and works down: a natural line, room through the chest, and cloth chosen for drape rather than shine. The result is tailoring you can sit, travel and live in. Pair the structured pieces with our knitwear and leather for a wardrobe that resolves itself in minutes, not moods.",
    image: img("1507003211169-0a1dd7228f2d"),
  },
  {
    slug: "accessories",
    name: "Accessories",
    tagline: "The finishing note",
    description:
      "Full-grain leather goods, silk scarves, fine jewellery and timepieces — the details that turn an outfit into a signature. Small in scale, exacting in construction, made to be kept for years.",
    editorial:
      "Accessories are where a wardrobe becomes personal. Our leather is vegetable-tanned and ages beautifully, our silk is printed in limited runs, and every metal fitting is tested well beyond industry standards. Buy one piece and wear it daily; that is precisely what it was designed for.",
    image: img("1548036328-c9fa89d128fa"),
  },
  {
    slug: "footwear",
    name: "Footwear",
    tagline: "Built on a better last",
    description:
      "Boots, sneakers, loafers and heels lasted by hand and finished with cushioned insoles and durable soles. Walk-all-day comfort, boardroom-to-bar polish — no break-in period required.",
    editorial:
      "Every VELORA shoe begins as a last carved for real feet, not sample sizes. We line our boots in soft calf, cushion our heels at the pressure points, and test each sole for grip on wet stone. The difference is invisible in photographs and unmistakable by the end of a long day.",
    image: img("1549298916-b41d501d3772"),
  },
];
