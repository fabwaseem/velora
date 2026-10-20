"use client";

import { useState } from "react";
import type { FormEvent } from "react";

import Link from "next/link";
import { Check, Facebook, Instagram, Twitter, Youtube } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const SOCIALS = [
  { label: "Instagram", href: "#", Icon: Instagram },
  { label: "Facebook", href: "#", Icon: Facebook },
  { label: "Twitter", href: "#", Icon: Twitter },
  { label: "YouTube", href: "#", Icon: Youtube },
] as const;

const SHOP_LINKS = [
  { label: "Women", href: "/category/women" },
  { label: "Men", href: "/category/men" },
  { label: "Accessories", href: "/category/accessories" },
  { label: "Footwear", href: "/category/footwear" },
  { label: "Sale", href: "/sale" },
] as const;

const COMPANY_LINKS = [
  { label: "About", href: "/about" },
  { label: "Collections", href: "/collections" },
  { label: "FAQ", href: "/faq" },
  { label: "Support", href: "/support" },
] as const;

const SUPPORT_LINKS = [
  { label: "Track order", href: "/track-order" },
  { label: "Shipping & returns", href: "/faq" },
  { label: "Size guide", href: "/faq" },
  { label: "Contact", href: "/support" },
] as const;

const PAYMENT_CHIPS = ["VISA", "Mastercard", "AMEX", "PayPal", "Apple Pay"] as const;

function FooterColumn({
  heading,
  links,
}: {
  heading: string;
  links: readonly { label: string; href: string }[];
}) {
  return (
    <nav aria-label={heading}>
      <p className="kicker mb-4 text-bronze-soft">{heading}</p>
      <ul className="space-y-2.5">
        {links.map((link) => (
          <li key={link.label}>
            <Link
              href={link.href}
              className="text-sm text-ivory/70 transition-colors hover:text-ivory"
            >
              {link.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

export function Footer() {
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<"idle" | "success" | "error">("idle");

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const valid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
    setStatus(valid ? "success" : "error");
  };

  return (
    <footer className="overflow-hidden bg-ink text-ivory">
      <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-10">
        <p
          aria-hidden="true"
          className="pt-8 font-display text-[13vw] leading-[0.85] font-semibold tracking-[0.12em] whitespace-nowrap text-ivory/10 select-none"
        >
          VELORA
        </p>

        <div className="grid gap-12 py-14 md:grid-cols-2 lg:grid-cols-12">
          {/* Brand */}
          <div className="lg:col-span-3">
            <p className="font-display text-xl font-semibold tracking-[0.35em]">
              VELORA
            </p>
            <p className="mt-4 max-w-xs text-sm leading-relaxed text-ivory/70">
              Modern heirlooms for a considered wardrobe — honest materials,
              timeless silhouettes, and pieces made to be kept, not replaced.
            </p>
            <div className="mt-6 flex gap-2">
              {SOCIALS.map(({ label, href, Icon }) => (
                <a
                  key={label}
                  href={href}
                  aria-label={`VELORA on ${label}`}
                  className="flex size-10 items-center justify-center border border-ivory/20 text-ivory/80 transition-colors hover:border-ivory hover:bg-ivory hover:text-ink"
                >
                  <Icon size={17} strokeWidth={1.8} />
                </a>
              ))}
            </div>
          </div>

          <div className="lg:col-span-2">
            <FooterColumn heading="Shop" links={SHOP_LINKS} />
          </div>
          <div className="lg:col-span-2">
            <FooterColumn heading="Company" links={COMPANY_LINKS} />
          </div>
          <div className="lg:col-span-2">
            <FooterColumn heading="Support" links={SUPPORT_LINKS} />
          </div>

          {/* Newsletter */}
          <div className="lg:col-span-3">
            <p className="kicker text-bronze-soft">Newsletter</p>
            <h2 className="mt-4 font-display text-2xl leading-snug">
              Join the Atelier Circle
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-ivory/70">
              Early access to collections, atelier stories, and 10% off your
              first order.
            </p>
            {status === "success" ? (
              <p className="mt-5 flex items-start gap-2 border border-bronze/50 bg-ink-2 px-4 py-3 text-sm text-bronze-soft">
                <Check size={18} className="mt-0.5 shrink-0 text-bronze" />
                Welcome to the Circle — your 10% code is WELCOME10
              </p>
            ) : (
              <form onSubmit={handleSubmit} className="mt-5" noValidate>
                <div className="flex">
                  <Input
                    type="email"
                    value={email}
                    onChange={(event) => {
                      setEmail(event.target.value);
                      setStatus("idle");
                    }}
                    placeholder="Your email address"
                    aria-label="Email address"
                    className="h-11 rounded-none border-ivory/25 bg-transparent text-ivory placeholder:text-ivory/40 focus-visible:border-bronze focus-visible:ring-bronze/30"
                  />
                  <Button
                    type="submit"
                    className="h-11 shrink-0 rounded-none bg-ivory px-5 text-xs font-bold tracking-[0.18em] text-ink uppercase hover:bg-bronze hover:text-ivory"
                  >
                    Join
                  </Button>
                </div>
                {status === "error" ? (
                  <p role="alert" className="mt-2 text-sm text-bronze-soft">
                    Please enter a valid email address.
                  </p>
                ) : null}
              </form>
            )}
          </div>
        </div>
      </div>

      {/* Bottom bar */}
      <div className="border-t border-ivory/15">
        <div className="mx-auto flex max-w-[1440px] flex-col items-start justify-between gap-4 px-4 py-6 text-xs text-ivory/60 md:flex-row md:items-center sm:px-6 lg:px-10">
          <p>© 2026 VELORA Atelier. All rights reserved.</p>
          <div className="flex flex-wrap items-center gap-1.5" aria-label="Accepted payments">
            {PAYMENT_CHIPS.map((chip) => (
              <span
                key={chip}
                className="border border-ivory/25 px-2 py-1 text-[10px] font-semibold tracking-[0.12em] text-ivory/75"
              >
                {chip}
              </span>
            ))}
          </div>
          <p className="flex gap-2">
            <a href="#" className="transition-colors hover:text-ivory">
              Privacy
            </a>
            <span aria-hidden="true">·</span>
            <a href="#" className="transition-colors hover:text-ivory">
              Terms
            </a>
          </p>
        </div>
      </div>
    </footer>
  );
}

export default Footer;
