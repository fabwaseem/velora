import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Clock, Mail, MessageCircle, Phone } from "lucide-react";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { FAQS } from "@/lib/data/content";
import { ContactForm } from "./_components/ContactForm";


const CHANNELS = [
  {
    Icon: Mail,
    title: "Email us",
    body: "Write any time — we reply within 24 hours on working days.",
    detail: "care@velora.fabwaseem.com",
  },
  {
    Icon: MessageCircle,
    title: "Live chat",
    body: "Chat with the atelier team, Monday to Saturday, 9am–6pm.",
    detail: "Mon–Sat · 9–6",
  },
  {
    Icon: Phone,
    title: "Call us",
    body: "Prefer to talk? Our team answers during studio hours.",
    detail: "+1 (800) 555-0142",
  },
];

function SupportPageStatic() {
  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
      <p className="kicker text-bronze-deep">Support</p>
      <h1 className="mt-2 font-display text-4xl text-ink sm:text-5xl">
        How can we help?
      </h1>
      <p className="mt-3 flex max-w-xl items-start gap-2 text-clay">
        <Clock className="mt-0.5 size-4 shrink-0 text-bronze-deep" />
        Real people, plain answers. These are demo contact details for the
        concept store — the form below is the quickest way to reach the team.
      </p>

      <div className="mt-10 grid gap-4 sm:grid-cols-3">
        {CHANNELS.map(({ Icon, title, body, detail }) => (
          <article key={title} className="border border-ink/10 bg-cream p-6">
            <Icon className="size-6 text-bronze-deep" />
            <h2 className="mt-3 font-display text-xl text-ink">{title}</h2>
            <p className="mt-1.5 text-sm text-clay">{body}</p>
            <p className="mt-3 text-sm font-semibold text-ink">{detail}</p>
          </article>
        ))}
      </div>

      <div className="mt-12 grid gap-10 lg:grid-cols-[1fr_380px]">
        <ContactForm />
        <aside className="h-fit">
          <h2 className="font-display text-2xl text-ink">Quick answers</h2>
          <Accordion className="mt-4 border-t border-ink/10">
            {FAQS.slice(0, 4).map((faq, i) => (
              <AccordionItem key={i} value={`support-faq-${i}`}>
                <AccordionTrigger className="py-4 text-left font-display text-base text-ink">
                  {faq.q}
                </AccordionTrigger>
                <AccordionContent className="pb-4 text-sm leading-relaxed text-clay">
                  {faq.a}
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
          <Link
            href="/faq"
            className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-ink underline-offset-4 hover:underline"
          >
            See all questions <ArrowRight className="size-4" />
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
  const page = await fetchContentPage("support");
  return {
    title: page?.seoTitle ?? page?.title ?? "Support",
    description: page?.seoDescription ?? "Contact VELORA support.",
  };
}

export default async function SupportPage() {
  const page = await fetchContentPage("support");
  if (page) return <CmsPageView page={page} />;
  return <SupportPageStatic />;
}
