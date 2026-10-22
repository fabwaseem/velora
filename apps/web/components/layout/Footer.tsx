"use client";

import { useState } from "react";
import type { FormEvent } from "react";

import Link from "next/link";
import { Check } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

// Lucide no longer ships brand icons, so the social marks are drawn
// locally in the same stroke style as the rest of the icon set.
type SocialIconProps = {
  size?: number;
  strokeWidth?: number;
  className?: string;
};

function socialSvg(
  { size = 24, strokeWidth = 2, className }: SocialIconProps,
  children: React.ReactNode,
) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

function InstagramIcon(props: SocialIconProps) {
  return socialSvg(
    props,
    <>
      <rect x="2" y="2" width="20" height="20" rx="5" />
      <path d="M16 11.37a4 4 0 1 1-7.914 1.174A4 4 0 0 1 16 11.37z" />
      <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
    </>,
  );
}

function FacebookIcon(props: SocialIconProps) {
  return socialSvg(
    props,
    <path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z" />,
  );
}

function TwitterIcon(props: SocialIconProps) {
  return socialSvg(
    props,
    <path d="M23 3a10.9 10.9 0 0 1-3.14 1.53 4.48 4.48 0 0 0-7.86 3v1A10.66 10.66 0 0 1 3 4s-4 9 5 13a11.64 11.64 0 0 1-7 2c9 5 20 0 20-11.5a4.5 4.5 0 0 0-.08-.83A7.72 7.72 0 0 0 23 3z" />,
  );
}

function YoutubeIcon(props: SocialIconProps) {
  return socialSvg(
    props,
    <>
      <path d="M22.54 6.42a2.78 2.78 0 0 0-1.94-2C18.88 4 12 4 12 4s-6.88 0-8.6.46a2.78 2.78 0 0 0-1.94 2A29 29 0 0 0 1 11.75a29 29 0 0 0 .46 5.33A2.78 2.78 0 0 0 3.4 19c1.72.46 8.6.46 8.6.46s6.88 0 8.6-.46a2.78 2.78 0 0 0 1.94-2 29 29 0 0 0 .46-5.25 29 29 0 0 0-.46-5.33z" />
      <polygon points="9.75 15.02 15.5 11.75 9.75 8.48 9.75 15.02" />
    </>,
  );
}

const SOCIALS = [
  { label: "Instagram", href: "#", Icon: InstagramIcon },
  { label: "Facebook", href: "#", Icon: FacebookIcon },
  { label: "Twitter", href: "#", Icon: TwitterIcon },
  { label: "YouTube", href: "#", Icon: YoutubeIcon },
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
  { label: "Collections", href: "/collections/autumn-edit" },
  { label: "FAQ", href: "/faq" },
  { label: "Support", href: "/support" },
] as const;

const SUPPORT_LINKS = [
  { label: "Track order", href: "/track-order" },
  { label: "Shipping & returns", href: "/shipping-returns" },
  { label: "Privacy", href: "/privacy" },
  { label: "Terms", href: "/terms" },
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
      <ul className="space-y-3.5 lg:space-y-2.5">
        {links.map((link) => (
          <li key={link.label}>
            <Link
              href={link.href}
              className="inline-block py-0.5 text-sm text-ivory/70 transition-colors hover:text-ivory lg:py-0"
            >
              {link.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

export function Footer({
  settings,
}: {
  settings?: import("@/lib/services/storefront").PublicStoreSettings | null;
} = {}) {
  const storeName = settings?.storeName || "VELORA";
  const tagline =
    settings?.branding.tagline ||
    "Modern heirlooms for a considered wardrobe — honest materials, timeless silhouettes, and pieces made to be kept, not replaced.";
  const socialHrefs: Record<string, string | undefined> = {
    Instagram: settings?.socialLinks.instagram,
    Facebook: settings?.socialLinks.facebook,
    Twitter: settings?.socialLinks.twitter,
    YouTube: settings?.socialLinks.youtube,
  };
  const socials = SOCIALS.map((s) => ({
    ...s,
    href: socialHrefs[s.label] || s.href,
  })).filter(
    (s) => !settings || settings.socialLinks[s.label.toLowerCase() as keyof typeof settings.socialLinks] !== "",
  );
  const columns =
    settings && settings.footerColumns.length > 0
      ? settings.footerColumns
      : [
          { title: "Shop", links: [...SHOP_LINKS] },
          { title: "Company", links: [...COMPANY_LINKS] },
          { title: "Support", links: [...SUPPORT_LINKS] },
        ];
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
          {storeName}
        </p>

        <div className="grid gap-12 py-14 md:grid-cols-2 lg:grid-cols-12">
          {/* Brand */}
          <div className="lg:col-span-3">
            <p className="font-display text-xl font-semibold tracking-[0.35em]">
              {settings?.branding.logoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={settings.branding.logoUrl} alt={storeName} className="h-8 w-auto brightness-0 invert" />
              ) : (
                storeName
              )}
            </p>
            <p className="mt-4 max-w-xs text-sm leading-relaxed text-ivory/70">
              {tagline}
            </p>
            <div className="mt-6 flex gap-2">
              {socials.map(({ label, href, Icon }) => (
                <a
                  key={label}
                  href={href}
                  aria-label={`${storeName} on ${label}`}
                  className="flex size-10 items-center justify-center border border-ivory/20 text-ivory/80 transition-colors hover:border-ivory hover:bg-ivory hover:text-ink"
                >
                  <Icon size={17} strokeWidth={1.8} />
                </a>
              ))}
            </div>
          </div>

          {columns.slice(0, 3).map((col) => (
            <div key={col.title} className="lg:col-span-2">
              <FooterColumn heading={col.title} links={col.links} />
            </div>
          ))}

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
                    inputMode="email"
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
          <p>© {new Date().getFullYear()} {storeName} Atelier. All rights reserved.</p>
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
            <Link href="/privacy" className="transition-colors hover:text-ivory">
              Privacy
            </Link>
            <span aria-hidden="true">·</span>
            <Link href="/terms" className="transition-colors hover:text-ivory">
              Terms
            </Link>
          </p>
        </div>
      </div>
    </footer>
  );
}

export default Footer;
