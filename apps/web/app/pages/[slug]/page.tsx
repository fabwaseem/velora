import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { CmsPageView } from "@/components/CmsPageView";
import { fetchContentPage } from "@/lib/services/storefront";

export const revalidate = 60;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const page = await fetchContentPage(slug);
  if (!page) return { title: "Page not found" };
  return {
    title: page.seoTitle ?? page.title,
    description: page.seoDescription ?? undefined,
  };
}

export default async function CmsSlugPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const page = await fetchContentPage(slug);
  if (!page) notFound();
  return <CmsPageView page={page} />;
}
