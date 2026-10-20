import { fetchBestsellers } from "@/lib/services/catalog";
import { Hero } from "@/components/home/Hero";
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
  const bestsellers = await fetchBestsellers(8);

  return (
    <>
      <Hero featured={bestsellers[0] ?? null} />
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
