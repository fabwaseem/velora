"use client";

import { useEffect, useState } from "react";

import Image from "next/image";
import Link from "next/link";
import { ChevronDown, Heart, Menu, Search, ShoppingBag, User } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";

import { ANNOUNCEMENTS } from "@/lib/data/content";
import { COLLECTIONS } from "@/lib/data/collections";
import { PRODUCTS } from "@/lib/data/products";
import { formatPrice } from "@/lib/format";
import { useMounted } from "@/lib/hooks/use-mounted";
import { cartCount, useStore } from "@/lib/store/use-store";
import { cn } from "@/lib/utils";

type MegaCategory = "women" | "men";

function CountBadge({ count }: { count: number }) {
  if (count <= 0) return null;
  return (
    <motion.span
      key={count}
      initial={{ scale: 0.4, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      transition={{ type: "spring", stiffness: 500, damping: 18 }}
      className="absolute -top-1 -right-1 flex size-[18px] items-center justify-center rounded-full bg-bronze text-[10px] font-bold text-ivory"
      aria-hidden="true"
    >
      {count}
    </motion.span>
  );
}

function MegaMenu({ category }: { category: MegaCategory }) {
  const label = category === "women" ? "Women" : "Men";
  const inCategory = PRODUCTS.filter((p) => p.category === category);
  const bestsellers = inCategory.filter((p) => p.badges.includes("bestseller"));
  const featured = (bestsellers.length > 0 ? bestsellers : inCategory).slice(0, 2);

  const categoryLinks = [
    { label: `Shop all ${label}`, href: `/category/${category}` },
    { label: "New arrivals", href: `/shop?cat=${category}&sort=newest` },
    { label: "Bestsellers", href: `/shop?cat=${category}` },
    { label: "Sale", href: `/sale?cat=${category}` },
  ];

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 8 }}
      transition={{ duration: 0.22, ease: "easeOut" }}
      className="absolute inset-x-0 top-full hidden border-y border-t-2 border-y-ink/10 border-t-gold/70 bg-cream shadow-2xl lg:block"
    >
      <div className="mx-auto grid max-w-[1440px] grid-cols-[1fr_1fr_2fr] gap-10 px-6 py-10 lg:px-10">
        <nav aria-label={`${label} categories`}>
          <p className="kicker mb-4 text-clay">Categories</p>
          <ul className="space-y-2.5">
            {categoryLinks.map((link) => (
              <li key={link.label}>
                <Link
                  href={link.href}
                  className="font-display text-lg text-ink transition-colors hover:text-bronze-deep hover:underline hover:decoration-bronze hover:underline-offset-4"
                >
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <nav aria-label="Collections">
          <p className="kicker mb-4 text-clay">Collections</p>
          <ul className="space-y-2.5">
            {COLLECTIONS.map((collection) => (
              <li key={collection.slug}>
                <Link
                  href={`/collections/${collection.slug}`}
                  className="font-display text-lg text-ink transition-colors hover:text-bronze-deep hover:underline hover:decoration-bronze hover:underline-offset-4"
                >
                  {collection.name}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <div>
          <p className="kicker mb-4 text-clay">Featured</p>
          <div className="grid grid-cols-2 gap-4">
            {featured.map((product) => (
              <Link
                key={product.slug}
                href={`/product/${product.slug}`}
                className="group/item block min-w-0"
              >
                <span className="relative block aspect-[4/3] overflow-hidden bg-linen">
                  {product.images[0] ? (
                    <Image
                      src={product.images[0].src}
                      alt={product.images[0].alt || product.name}
                      fill
                      sizes="(max-width: 1440px) 22vw, 320px"
                      className="object-cover transition-transform duration-700 group-hover/item:scale-105"
                    />
                  ) : null}
                </span>
                <span className="mt-2 block truncate font-display text-base text-ink group-hover/item:underline group-hover/item:decoration-bronze group-hover/item:underline-offset-4">
                  {product.name}
                </span>
                <span className="block text-sm font-semibold text-ink">
                  {formatPrice(product.price)}
                </span>
              </Link>
            ))}
          </div>
        </div>
      </div>
    </motion.div>
  );
}

const NAV_LINK_CLASS =
  "text-xs font-semibold tracking-[0.18em] uppercase text-ink transition-colors hover:text-bronze-deep";

export function Header() {
  const cart = useStore((s) => s.cart);
  const wishlist = useStore((s) => s.wishlist);
  const user = useStore((s) => s.user);
  const setCartOpen = useStore((s) => s.setCartOpen);
  const setSearchOpen = useStore((s) => s.setSearchOpen);
  const setMenuOpen = useStore((s) => s.setMenuOpen);

  const mounted = useMounted();
  const [scrolled, setScrolled] = useState(false);
  const [mega, setMega] = useState<MegaCategory | null>(null);
  const [collectionsOpen, setCollectionsOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const bagCount = mounted ? cartCount(cart) : 0;
  const wishlistCount = mounted ? wishlist.length : 0;

  return (
    <header
      className="sticky top-0 z-40"
      onMouseLeave={() => {
        setMega(null);
        setCollectionsOpen(false);
      }}
    >
      {/* Announcement marquee */}
      <div className="overflow-hidden bg-noir py-2 text-champagne">
        <div className="flex w-max animate-marquee hover:[animation-play-state:paused]">
          {[0, 1].map((copy) => (
            <div key={copy} className="flex items-center" aria-hidden={copy === 1}>
              {ANNOUNCEMENTS.map((announcement) => (
                <span
                  key={`${copy}-${announcement}`}
                  className="flex items-center gap-3 px-6 text-[11px] font-semibold tracking-[0.22em] whitespace-nowrap uppercase"
                >
                  <span className="text-gold" aria-hidden="true">
                    ◆
                  </span>
                  {announcement}
                </span>
              ))}
            </div>
          ))}
        </div>
      </div>

      {/* Main bar */}
      <div
        className={cn(
          "relative transition-all duration-300",
          scrolled
            ? "border-b border-ink/10 bg-ivory/92 shadow-[0_10px_40px_rgba(12,10,7,0.10)] backdrop-blur-xl"
            : "border-b border-ink/8 bg-ivory/85 backdrop-blur-md",
        )}
      >
        <div aria-hidden="true" className="absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-transparent via-gold to-transparent" />
        <div className="mx-auto flex max-w-[1440px] items-center gap-4 px-4 py-4 sm:px-6 lg:px-10">
          {/* Left: mobile trigger + desktop nav */}
          <div className="flex flex-1 items-center gap-6">
            <button
              type="button"
              onClick={() => setMenuOpen(true)}
              aria-label="Open menu"
              className="p-2 text-ink transition-colors hover:text-bronze-deep lg:hidden"
            >
              <Menu size={22} strokeWidth={1.8} />
            </button>
            <nav
              className="hidden items-center gap-7 lg:flex"
              aria-label="Primary"
            >
              <div onMouseEnter={() => { setMega("women"); setCollectionsOpen(false); }}>
                <Link href="/category/women" className={NAV_LINK_CLASS}>
                  Women
                </Link>
              </div>
              <div onMouseEnter={() => { setMega("men"); setCollectionsOpen(false); }}>
                <Link href="/category/men" className={NAV_LINK_CLASS}>
                  Men
                </Link>
              </div>
              <Link
                href="/category/accessories"
                className={NAV_LINK_CLASS}
                onMouseEnter={() => setMega(null)}
              >
                Accessories
              </Link>
              <Link
                href="/category/footwear"
                className={NAV_LINK_CLASS}
                onMouseEnter={() => setMega(null)}
              >
                Footwear
              </Link>
              <div
                className="relative"
                onMouseEnter={() => {
                  setCollectionsOpen(true);
                  setMega(null);
                }}
                onMouseLeave={() => setCollectionsOpen(false)}
              >
                <button
                  type="button"
                  aria-label="Open collections menu"
                  aria-expanded={collectionsOpen}
                  className={cn(NAV_LINK_CLASS, "flex items-center gap-1")}
                >
                  Collections
                  <ChevronDown
                    size={14}
                    className={cn(
                      "transition-transform duration-200",
                      collectionsOpen && "rotate-180",
                    )}
                  />
                </button>
                <AnimatePresence>
                  {collectionsOpen ? (
                    <motion.ul
                      initial={{ opacity: 0, y: 6, x: "-50%" }}
                      animate={{ opacity: 1, y: 0, x: "-50%" }}
                      exit={{ opacity: 0, y: 6, x: "-50%" }}
                      transition={{ duration: 0.18 }}
                      className="absolute top-full left-1/2 z-50 mt-3 w-60 border border-ink/10 bg-cream py-2 shadow-xl"
                    >
                      {COLLECTIONS.map((collection) => (
                        <li key={collection.slug}>
                          <Link
                            href={`/collections/${collection.slug}`}
                            className="block px-5 py-2.5 font-display text-base tracking-normal normal-case text-ink transition-colors hover:bg-parchment hover:text-bronze-deep"
                            onClick={() => setCollectionsOpen(false)}
                          >
                            {collection.name}
                          </Link>
                        </li>
                      ))}
                    </motion.ul>
                  ) : null}
                </AnimatePresence>
              </div>
              <Link
                href="/sale"
                className="text-xs font-semibold tracking-[0.18em] text-oxblood uppercase transition-colors hover:text-bronze-deep"
                onMouseEnter={() => setMega(null)}
              >
                Sale
              </Link>
            </nav>
          </div>

          {/* Logo */}
          <Link
            href="/"
            aria-label="VELORA home"
            className="group flex flex-col items-center text-ink"
          >
            <span className="font-display text-[26px] leading-none font-semibold tracking-[0.38em] transition-colors group-hover:text-bronze-deep">
              VELORA
            </span>
            <span aria-hidden="true" className="mt-1.5 hidden text-[8px] font-bold tracking-[0.55em] text-bronze-deep uppercase sm:block">
              Atelier · Paris
            </span>
          </Link>

          {/* Right icons */}
          <div className="flex flex-1 items-center justify-end gap-1 sm:gap-2">
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              aria-label="Search"
              className="p-2 text-ink transition-colors hover:text-bronze-deep"
            >
              <Search size={21} strokeWidth={1.8} />
            </button>
            <Link
              href={user ? "/account" : "/login"}
              aria-label={user ? "Your account" : "Log in"}
              className="hidden p-2 text-ink transition-colors hover:text-bronze-deep sm:block"
            >
              <User size={21} strokeWidth={1.8} />
            </Link>
            <Link
              href="/wishlist"
              aria-label={`Wishlist, ${wishlistCount} items`}
              className="relative p-2 text-ink transition-colors hover:text-bronze-deep"
            >
              <Heart size={21} strokeWidth={1.8} />
              <CountBadge count={wishlistCount} />
            </Link>
            <button
              type="button"
              onClick={() => setCartOpen(true)}
              aria-label={`Open bag, ${bagCount} items`}
              className="relative p-2 text-ink transition-colors hover:text-bronze-deep"
            >
              <ShoppingBag size={21} strokeWidth={1.8} />
              <CountBadge count={bagCount} />
            </button>
          </div>
        </div>

        <AnimatePresence>
          {mega ? <MegaMenu key={mega} category={mega} /> : null}
        </AnimatePresence>
      </div>
    </header>
  );
}

export default Header;
