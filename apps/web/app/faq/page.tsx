import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, MessageCircle } from "lucide-react";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { FAQS } from "@/lib/data/content";


function FaqPageStatic() {
  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
      <p className="kicker text-bronze-deep">Help centre</p>
      <h1 className="mt-2 font-display text-4xl text-ink sm:text-5xl">
        Questions, answered plainly
      </h1>
      <p className="mt-3 max-w-xl text-clay">
        Everything about orders, sizing, shipping and our repairs-for-life
        promise. If your question is not here, our team replies within one
        working day.
      </p>

      <div className="mt-12 grid gap-10 lg:grid-cols-[1fr_320px]">
        <Accordion className="border-t border-ink/10">
          {FAQS.map((faq, i) => (
            <AccordionItem key={i} value={`faq-${i}`}>
              <AccordionTrigger className="py-5 font-display text-lg text-ink">
                {faq.q}
              </AccordionTrigger>
              <AccordionContent className="pb-5 text-base leading-relaxed text-clay">
                {faq.a}
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>

        <aside className="h-fit border border-ink/10 bg-cream p-6 lg:sticky lg:top-24">
          <MessageCircle className="size-6 text-bronze-deep" />
          <h2 className="mt-3 font-display text-xl text-ink">Still need help?</h2>
          <p className="mt-2 text-sm text-clay">
            Send us a message and a real person from the atelier team will
            reply within one working day.
          </p>
          <Link
            href="/support"
            className="mt-5 inline-flex h-11 items-center gap-2 bg-ink px-5 text-sm font-semibold text-ivory transition-colors hover:bg-ink-2"
          >
            Contact support <ArrowRight className="size-4" />
          </Link>
        </aside>
      </div>
    </div>
  );
}

import { fetchContentPage } from "@/lib/services/storefront";
import { CmsPageView } from "@/components/CmsPageView";

export const revalidate = 60;

export async function generateMetadata(): Promise<Metadata> {
  const page = await fetchContentPage("faq");
  return {
    title: page?.seoTitle ?? page?.title ?? "FAQ",
    description: page?.seoDescription ?? "Frequently asked questions.",
  };
}

export default async function FaqPage() {
  const page = await fetchContentPage("faq");
  if (page) return <CmsPageView page={page} />;
  return <FaqPageStatic />;
}
