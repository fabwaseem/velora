"use client";

import Link from "next/link";
import { X } from "lucide-react";

import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetTitle,
} from "@/components/ui/sheet";
import { COLLECTIONS } from "@/lib/data/collections";
import { useStore } from "@/lib/store/use-store";
import { cn } from "@/lib/utils";

const PRIMARY_LINKS = [
  { label: "Women", href: "/category/women" },
  { label: "Men", href: "/category/men" },
  { label: "Accessories", href: "/category/accessories" },
  { label: "Footwear", href: "/category/footwear" },
] as const;

export function MobileMenu() {
  const menuOpen = useStore((s) => s.menuOpen);
  const setMenuOpen = useStore((s) => s.setMenuOpen);
  const user = useStore((s) => s.user);

  const close = () => setMenuOpen(false);

  const secondaryLinks = [
    { label: "Track Order", href: "/track-order" },
    { label: user ? "Account" : "Login", href: user ? "/account" : "/login" },
    { label: "Wishlist", href: "/wishlist" },
    { label: "Support", href: "/support" },
  ];

  return (
    <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
      <SheetContent
        side="left"
        showCloseButton={false}
        className="w-[85vw] max-w-xs gap-0 bg-ivory p-0 sm:max-w-xs"
        aria-label="Menu"
      >
        <SheetTitle className="sr-only">Menu</SheetTitle>

        {/* Logo row */}
        <div className="flex items-center justify-between border-b border-ink/10 px-5 py-4">
          <Link
            href="/"
            onClick={close}
            className="font-display text-xl font-semibold tracking-[0.35em] text-ink"
            aria-label="VELORA home"
          >
            VELORA
          </Link>
          <SheetClose
            aria-label="Close menu"
            className="p-2 text-ink transition-colors hover:text-bronze-deep"
          >
            <X size={20} strokeWidth={1.8} />
          </SheetClose>
        </div>

        <nav className="flex-1 overflow-y-auto px-5 py-5" aria-label="Mobile">
          <ul>
            {PRIMARY_LINKS.map((link) => (
              <li key={link.label}>
                <Link
                  href={link.href}
                  onClick={close}
                  className="block py-2 font-display text-2xl text-ink transition-colors hover:text-bronze-deep"
                >
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>

          <p className="kicker mt-5 text-clay">Collections</p>
          <ul className="mt-1">
            {COLLECTIONS.slice(0, 3).map((collection) => (
              <li key={collection.slug}>
                <Link
                  href={`/collections/${collection.slug}`}
                  onClick={close}
                  className="block py-1.5 pl-1 font-display text-xl text-ink/85 transition-colors hover:text-bronze-deep"
                >
                  {collection.name}
                </Link>
              </li>
            ))}
          </ul>

          <Link
            href="/sale"
            onClick={close}
            className="mt-3 block py-2 font-display text-2xl font-semibold text-oxblood"
          >
            Sale
          </Link>

          <div className="hairline my-5" />

          <ul className="space-y-1">
            {secondaryLinks.map((link) => (
              <li key={link.label}>
                <Link
                  href={link.href}
                  onClick={close}
                  className={cn(
                    "block py-1.5 text-xs font-semibold tracking-[0.2em] text-ink uppercase",
                    "transition-colors hover:text-bronze-deep",
                  )}
                >
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </SheetContent>
    </Sheet>
  );
}

export default MobileMenu;
