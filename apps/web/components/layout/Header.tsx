"use client";

import { useEffect, useRef, useState } from "react";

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
import type { PublicStoreSettings } from "@/lib/services/storefront";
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

const megaContentVariants = {
  enter: (dir: number) => ({
    opacity: 0,
    x: dir !== 0 ? 40 * dir : 0,
    y: dir === 0 ? 8 : 0,
  }),
  center: { opacity: 1, x: 0, y: 0 },
  exit: (dir: number) => ({
    opacity: 0,
    x: dir !== 0 ? -26 * dir : 0,
    transition: { duration: 0.16, ease: "easeIn" as const },
  }),
};

function MegaMenuContent({ category }: { category: MegaCategory }) {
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
    <>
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
    </>
  );
}

/**
 * One fixed panel under the bar. The panel itself only animates on
 * open/close; switching Women <-> Men swaps the inner content, which is
 * the only thing that slides (direction of travel preserved).
 */
function MegaMenuPanel({
  category,
  direction,
}: {
  category: MegaCategory;
  direction: number;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 6, transition: { duration: 0.18 } }}
      transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
      className="absolute inset-x-0 top-full hidden border-y border-ink/10 bg-cream shadow-xl lg:block"
    >
      <div className="mx-auto max-w-[1440px] overflow-hidden px-6 py-10 lg:px-10">
        <AnimatePresence mode="wait" initial={false} custom={direction}>
          <motion.div
            key={category}
            custom={direction}
            variants={megaContentVariants}
            initial="enter"
            animate="center"
            exit="exit"
            transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
            className="grid grid-cols-[1fr_1fr_2fr] gap-10"
          >
            <MegaMenuContent category={category} />
          </motion.div>
        </AnimatePresence>
      </div>
    </motion.div>
  );
}

const NAV_LINK_CLASS =
  "relative py-1 text-xs font-semibold tracking-[0.18em] uppercase text-ink transition-colors hover:text-bronze-deep after:absolute after:-bottom-0.5 after:left-0 after:h-px after:w-full after:origin-right after:scale-x-0 after:bg-bronze after:transition-transform after:duration-300 hover:after:origin-left hover:after:scale-x-100";

const NAV_LINK_ACTIVE_CLASS = "text-bronze-deep after:origin-left after:scale-x-100";

const MEGA_ORDER: MegaCategory[] = ["women", "men"];

export function Header({
  settings,
}: {
  settings?: PublicStoreSettings | null;
} = {}) {
  const announcements =
    settings && settings.announcements.length > 0
      ? settings.announcements
      : ANNOUNCEMENTS;
  const showAnnouncements = settings ? settings.announcementEnabled : true;
  const storeName = settings?.storeName || "VELORA";
  const logoUrl = settings?.branding.logoUrl;
  const cart = useStore((s) => s.cart);
  const wishlist = useStore((s) => s.wishlist);
  const user = useStore((s) => s.user);
  const setCartOpen = useStore((s) => s.setCartOpen);
  const setSearchOpen = useStore((s) => s.setSearchOpen);
  const setMenuOpen = useStore((s) => s.setMenuOpen);

  const mounted = useMounted();
  const [scrolled, setScrolled] = useState(false);
  const [mega, setMega] = useState<MegaCategory | null>(null);
  const [megaDirection, setMegaDirection] = useState(0);
  const megaRef = useRef<MegaCategory | null>(null);
  const [collectionsOpen, setCollectionsOpen] = useState(false);
  const barRef = useRef<HTMLDivElement>(null);
  const collectionsWrapRef = useRef<HTMLDivElement>(null);
  const collectionsBtnRef = useRef<HTMLButtonElement>(null);
  const [collectionsDrop, setCollectionsDrop] = useState<{
    left: number;
    gap: number;
  } | null>(null);

  // The Collections dropdown must hang flush from the navbar's bottom edge
  // (like the mega menu), not from the button — so measure the exact
  // distance from the nav item to the bar's bottom and centre on the button.
  const openCollections = () => {
    const bar = barRef.current;
    const wrap = collectionsWrapRef.current;
    const btn = collectionsBtnRef.current;
    if (bar && wrap && btn) {
      const barRect = bar.getBoundingClientRect();
      const wrapRect = wrap.getBoundingClientRect();
      const btnRect = btn.getBoundingClientRect();
      setCollectionsDrop({
        left: btnRect.left + btnRect.width / 2 - wrapRect.left,
        gap: Math.max(0, barRect.bottom - wrapRect.bottom),
      });
    }
    setCollectionsOpen(true);
    closeMega();
  };

  // Switching directly from one mega menu to the other slides the panel in
  // from the side the target menu sits on (Women -> Men slides from the
  // right, Men -> Women from the left). Opening fresh just fades/rises.
  const openMega = (category: MegaCategory) => {
    const previous = megaRef.current;
    setMegaDirection(
      previous && previous !== category
        ? MEGA_ORDER.indexOf(category) > MEGA_ORDER.indexOf(previous)
          ? 1
          : -1
        : 0,
    );
    megaRef.current = category;
    setMega(category);
  };

  const closeMega = () => {
    megaRef.current = null;
    setMega(null);
  };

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
        closeMega();
        setCollectionsOpen(false);
      }}
    >
      {/* Announcement marquee */}
      {showAnnouncements ? (
      <div className="overflow-hidden bg-ink py-1.5 text-ivory sm:py-2">
        <div className="flex w-max animate-marquee hover:[animation-play-state:paused]">
          {[0, 1].map((copy) => (
            <div key={copy} className="flex items-center" aria-hidden={copy === 1}>
              {announcements.map((announcement) => (
                <span
                  key={`${copy}-${announcement}`}
                  className="flex items-center gap-3 px-6 text-[11px] font-semibold tracking-[0.22em] whitespace-nowrap uppercase"
                >
                  <span className="text-bronze" aria-hidden="true">
                    ◆
                  </span>
                  {announcement}
                </span>
              ))}
            </div>
          ))}
        </div>
      </div>
      ) : null}

      {/* Main bar */}
      <div
        ref={barRef}
        className={cn(
          "relative transition-all duration-300",
          scrolled
            ? "border-b border-ink/10 bg-ivory/90 shadow-[0_8px_30px_rgba(22,19,14,0.06)] backdrop-blur-md"
            : "border-b border-transparent bg-ivory/0",
        )}
      >
        <div className="mx-auto flex max-w-[1440px] items-center gap-2 px-3 py-3 sm:gap-4 sm:px-6 lg:px-10 lg:py-[18px]">
          {/* Left: mobile trigger + desktop nav */}
          <div className="flex flex-1 items-center gap-6">
            <button
              type="button"
              onClick={() => setMenuOpen(true)}
              aria-label="Open menu"
              className="-m-1 p-3 text-ink transition-colors hover:text-bronze-deep lg:hidden"
            >
              <Menu size={22} strokeWidth={1.8} />
            </button>
            <nav
              className="hidden items-center gap-7 lg:flex"
              aria-label="Primary"
            >
              <div onMouseEnter={() => { openMega("women"); setCollectionsOpen(false); }}>
                <Link
                  href="/category/women"
                  className={cn(NAV_LINK_CLASS, mega === "women" && NAV_LINK_ACTIVE_CLASS)}
                >
                  Women
                </Link>
              </div>
              <div onMouseEnter={() => { openMega("men"); setCollectionsOpen(false); }}>
                <Link
                  href="/category/men"
                  className={cn(NAV_LINK_CLASS, mega === "men" && NAV_LINK_ACTIVE_CLASS)}
                >
                  Men
                </Link>
              </div>
              <Link
                href="/category/accessories"
                className={NAV_LINK_CLASS}
                onMouseEnter={closeMega}
              >
                Accessories
              </Link>
              <Link
                href="/category/footwear"
                className={NAV_LINK_CLASS}
                onMouseEnter={closeMega}
              >
                Footwear
              </Link>
              <div
                ref={collectionsWrapRef}
                className="relative"
                onMouseEnter={openCollections}
                onMouseLeave={() => setCollectionsOpen(false)}
              >
                <button
                  ref={collectionsBtnRef}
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
                    <motion.div
                      initial={{ opacity: 0, y: 6, x: "-50%" }}
                      animate={{ opacity: 1, y: 0, x: "-50%" }}
                      exit={{ opacity: 0, y: 6, x: "-50%" }}
                      transition={{ duration: 0.18 }}
                      style={{
                        left: collectionsDrop?.left ?? "50%",
                        paddingTop: collectionsDrop?.gap ?? 0,
                      }}
                      className="absolute top-full z-50 w-60"
                    >
                      {/* paddingTop (measured) is an invisible hover bridge
                          that lands the visible menu exactly on the navbar's
                          bottom edge, flush like the mega menu. */}
                      <ul className="border border-ink/10 bg-cream py-2 shadow-xl">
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
                      </ul>
                    </motion.div>
                  ) : null}
                </AnimatePresence>
              </div>
            </nav>
          </div>

          {/* Logo */}
          <Link
            href="/"
            aria-label={`${storeName} home`}
            className="translate-x-[0.15em] font-display text-[22px] leading-none font-semibold tracking-[0.3em] text-ink sm:translate-x-[0.19em] sm:text-[27px] sm:tracking-[0.38em]"
          >
            {logoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={logoUrl} alt={storeName} className="h-8 w-auto -translate-x-[0.19em]" />
            ) : (
              storeName
            )}
          </Link>

          {/* Right icons */}
          <div className="flex flex-1 items-center justify-end gap-0.5 sm:gap-2">
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              aria-label="Search"
              className="rounded-full -m-1 p-3 text-ink transition-colors duration-300 hover:bg-parchment hover:text-bronze-deep sm:m-0 sm:p-2.5"
            >
              <Search size={21} strokeWidth={1.8} />
            </button>
            <Link
              href={user ? "/account" : "/login"}
              aria-label={user ? "Your account" : "Log in"}
              className="hidden rounded-full -m-1 p-3 text-ink transition-colors duration-300 hover:bg-parchment hover:text-bronze-deep sm:m-0 sm:block sm:p-2.5"
            >
              <User size={21} strokeWidth={1.8} />
            </Link>
            <Link
              href="/wishlist"
              aria-label={`Wishlist, ${wishlistCount} items`}
              className="relative rounded-full -m-1 p-3 text-ink transition-colors duration-300 hover:bg-parchment hover:text-bronze-deep sm:m-0 sm:p-2.5"
            >
              <Heart size={21} strokeWidth={1.8} />
              <CountBadge count={wishlistCount} />
            </Link>
            <button
              type="button"
              onClick={() => setCartOpen(true)}
              aria-label={`Open bag, ${bagCount} items`}
              className="relative rounded-full -m-1 p-3 text-ink transition-colors duration-300 hover:bg-parchment hover:text-bronze-deep sm:m-0 sm:p-2.5"
            >
              <ShoppingBag size={21} strokeWidth={1.8} />
              <CountBadge count={bagCount} />
            </button>
          </div>
        </div>

        <AnimatePresence>
          {mega ? (
            <MegaMenuPanel
              key="mega-panel"
              category={mega}
              direction={megaDirection}
            />
          ) : null}
        </AnimatePresence>
      </div>
    </header>
  );
}

export default Header;
