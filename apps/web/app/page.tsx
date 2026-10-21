import {
  fetchCategories,
  fetchCollections,
} from "@/lib/services/catalog";

/** Home merchandising + CMS sections come from the live API — refresh every minute. */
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
import { CustomSection } from "@/components/home/CustomSection";
import {
  fetchHomeSections,
  type HomeSectionData,
} from "@/lib/services/storefront";

function str(config: Record<string, unknown>, key: string): string | undefined {
  const v = config[key];
  return typeof v === "string" && v.trim() ? v : undefined;
}

function heroSlidesFromConfig(
  config: Record<string, unknown>,
): HeroSlide[] | null {
  const raw = config.slides;
  if (!Array.isArray(raw) || raw.length === 0) return null;
  const slides: HeroSlide[] = [];
  for (const item of raw) {
    const s = (item ?? {}) as Record<string, unknown>;
    const title = str(s, "title");
    const image = str(s, "image");
    if (!title || !image) continue;
    slides.push({
      kicker: str(s, "kicker") ?? "",
      title,
      sub: str(s, "sub") ?? "",
      image,
      alt: title,
      primaryCta: {
        label: str(s, "primaryLabel") ?? "Shop now",
        href: str(s, "primaryHref") ?? "/shop",
      },
      ...(str(s, "secondaryLabel")
        ? {
            secondaryCta: {
              label: str(s, "secondaryLabel") as string,
              href: str(s, "secondaryHref") ?? "/shop",
            },
          }
        : {}),
    });
  }
  return slides.length > 0 ? slides : null;
}

export default async function HomePage() {
  const [categories, collections, sections] = await Promise.all([
    fetchCategories(),
    fetchCollections(),
    fetchHomeSections(),
  ]);

  const women = categories.find((c) => c.slug === "women");
  const men = categories.find((c) => c.slug === "men");
  const autumnEdit = collections.find((c) => c.slug === "autumn-edit");

  const autoSlides: HeroSlide[] = [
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

  function renderSection(section: HomeSectionData) {
    const config = section.config ?? {};
    switch (section.type) {
      case "hero":
        return (
          <Hero
            key={section.id}
            slides={heroSlidesFromConfig(config) ?? autoSlides}
          />
        );
      case "categories":
        return <CategoryTiles key={section.id} />;
      case "featured_collections":
        return <FeaturedCollections key={section.id} />;
      case "bestsellers":
        return <Bestsellers key={section.id} />;
      case "promo_band":
        return (
          <PromoBand
            key={section.id}
            kicker={str(config, "kicker")}
            title={str(config, "title")}
            text={str(config, "text")}
            code={str(config, "code")}
            image={str(config, "image")}
            ctaLabel={str(config, "ctaLabel")}
            ctaHref={str(config, "ctaHref")}
          />
        );
      case "new_arrivals":
        return <NewArrivals key={section.id} />;
      case "brand_story":
        return (
          <BrandStory
            key={section.id}
            kicker={str(config, "kicker")}
            title={str(config, "title")}
            text={str(config, "text")}
            image={str(config, "image")}
            ctaLabel={str(config, "ctaLabel")}
            ctaHref={str(config, "ctaHref")}
          />
        );
      case "testimonials": {
        const items = Array.isArray(config.items)
          ? (config.items as {
              quote: string;
              author: string;
              role: string;
              rating: number;
            }[])
          : undefined;
        return <Testimonials key={section.id} items={items} />;
      }
      case "social":
        return <SocialStrip key={section.id} />;
      case "newsletter":
        return (
          <Newsletter
            key={section.id}
            title={str(config, "title")}
            text={str(config, "text")}
          />
        );
      case "trust_badges": {
        const items = Array.isArray(config.items)
          ? (config.items as { title: string; text: string }[])
          : undefined;
        return <TrustBadges key={section.id} items={items} />;
      }
      case "custom":
        return (
          <CustomSection
            key={section.id}
            kicker={str(config, "kicker")}
            title={str(config, "title")}
            body={str(config, "body")}
            image={str(config, "image")}
            ctaLabel={str(config, "ctaLabel")}
            ctaHref={str(config, "ctaHref")}
          />
        );
      default:
        return null;
    }
  }

  // CMS-driven homepage (admin-managed order / visibility / content).
  if (sections.length > 0) {
    return <>{sections.map(renderSection)}</>;
  }

  // Fallback: the built-in sequence (mock mode / CMS unreachable).
  return (
    <>
      <Hero slides={autoSlides} />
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
