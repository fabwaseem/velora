import { MarkdownLite } from "@/components/MarkdownLite";
import type { ContentPageData } from "@/lib/services/storefront";

/** Editorial layout for admin-managed CMS pages. */
export function CmsPageView({ page }: { page: ContentPageData }) {
  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-16 sm:px-6 sm:py-20">
      <p className="kicker text-clay">VELORA</p>
      <h1 className="mt-3 font-display text-4xl leading-[1.05] font-medium tracking-tight text-ink sm:text-5xl">
        {page.title}
      </h1>
      <div className="mt-10">
        <MarkdownLite body={page.body} />
      </div>
    </div>
  );
}
