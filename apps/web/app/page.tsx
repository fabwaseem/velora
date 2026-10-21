import {
  fetchCategories,
  fetchCollections,
} from "@/lib/services/catalog";

/** Home merchandising comes from the live catalogue — refresh every minute. */
export const revalidate = 60;
import { Hero, type HeroSlide } from "@/components/home/Hero";
import { SITE_IMAGES } from "@/lib/data/content";
import { CategoryTiles } from "@/components/home/CategoryTiles";
import { FeaturedCollections } from "@/components/home/FeaturedCollections";
import { Bestsellers } from "@/components/home/Bestsellers";
import { PromoBand } from "@/components/home/PromoBand";
import { NewArrivals } from "@/components/home/NewArrivals";
import { BrandStory } from "@/components/home/BrandStory";
import { Testimonials } from "@/components/home/Testimonials";
import { SocialStrip } from "@/components/home/SocialStrip";
import { Newsletter } from "@/components/home/Newsletter";
import { TrustBadges } from "@/components/home/TrustBadges";

export default async function HomePage() {
  const [categories, collections] = await Promise.all([
    fetchCategories(),
    fetchCollections(),
  ]);

  const women = categories.find((c) => c.slug === "women");
  const men = categories.find((c) => c.slug === "men");
  const autumnEdit = collections.find((c) => c.slug === "autumn-edit");

  const slides: HeroSlide[] = [
    {
      kicker: "Autumn–Winter 2026 — New Season",
      title: "Modern heirlooms, made to be lived in",
      sub: "Sculpted silhouettes, softened tailoring and cloth chosen to last — designed in-house, made to be worn on repeat.",
      image: women?.image ?? SITE_IMAGES.hero,
      alt: "Editorial campaign image of the women's collection",
      primaryCta: { label: "Shop Women", href: "/category/women" },
      secondaryCta: { label: "Shop Men", href: "/category/men" },
    },
    ...(autumnEdit
      ? [
          {
            kicker: `${autumnEdit.season} — The Collection`,
            title: autumnEdit.name,
            sub: autumnEdit.tagline + ". Fifteen pieces designed to be layered, mixed and lived in.",
            image: autumnEdit.image,
            alt: autumnEdit.name,
            primaryCta: { label: "Explore the Collection", href: `/collections/${autumnEdit.slug}` },
            secondaryCta: { label: "Shop All", href: "/shop" },
          } satisfies HeroSlide,
        ]
      : []),
    ...(men
      ? [
          {
            kicker: "Autumn–Winter 2026 — Menswear",
            title: "Tailoring, softened",
            sub: men.tagline + " — half-canvassed jackets, breathable merino and a clean, tapered line.",
            image: men.image,
            alt: "Editorial campaign image of the men's collection",
            primaryCta: { label: "Shop Men", href: "/category/men" },
            secondaryCta: { label: "Shop Women", href: "/category/women" },
          } satisfies HeroSlide,
        ]
      : []),
  ];

  return (
    <>
      <Hero slides={slides} />
      <CategoryTiles />
      <FeaturedCollections />
      <Bestsellers />
      <PromoBand />
      <NewArrivals />
      <BrandStory />
      <Testimonials />
      <SocialStrip />
      <Newsletter />
      <TrustBadges />
    </>
  );
}
