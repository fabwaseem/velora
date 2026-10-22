"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Heart, Home, LayoutGrid, Search, ShoppingBag } from "lucide-react";

import { useMounted } from "@/lib/hooks/use-mounted";
import { cartCount, useStore } from "@/lib/store/use-store";
import { cn } from "@/lib/utils";

/**
 * App-style bottom navigation for phones (below lg). Mounted by the root
 * layout inside the storefront chrome, so /admin and /checkout never see
 * it. Product pages are excluded too — the StickyBar owns the bottom
 * edge there. The bar hides while any overlay (bag, search, menu, quick
 * view) is open: those are z-50 layers, and hiding prevents a visible
 * double layer during their transitions.
 *
 * An in-flow spacer of the same height renders alongside the fixed bar
 * so page content (the footer's end especially) can always scroll clear
 * of it. The spacer keeps the footer's ink background, reading as a
 * footer extension, and stays mounted even while overlays hide the bar,
 * so the page height never jumps.
 */

const ITEM_CLASS =
  "relative flex h-14 flex-col items-center justify-center gap-1 transition-colors";

function NavBadge({ count }: { count: number }) {
  if (count <= 0) return null;
  return (
    <span
      aria-hidden="true"
      className="absolute -top-1.5 -right-2 flex size-[18px] items-center justify-center rounded-full bg-bronze text-[10px] font-bold text-ivory"
    >
      {count}
    </span>
  );
}

function ItemLabel({ children }: { children: React.ReactNode }) {
  return (
    <span className="text-[10px] font-semibold tracking-[0.14em] uppercase">
      {children}
    </span>
  );
}

function ActiveBar({ active }: { active: boolean }) {
  if (!active) return null;
  return (
    <span
      aria-hidden="true"
      className="absolute top-0 left-1/2 h-0.5 w-8 -translate-x-1/2 bg-bronze"
    />
  );
}

export function MobileBottomNav() {
  const pathname = usePathname();
  const mounted = useMounted();
  const cart = useStore((s) => s.cart);
  const wishlist = useStore((s) => s.wishlist);
  const cartOpen = useStore((s) => s.cartOpen);
  const searchOpen = useStore((s) => s.searchOpen);
  const menuOpen = useStore((s) => s.menuOpen);
  const quickViewSlug = useStore((s) => s.quickViewSlug);
  const setCartOpen = useStore((s) => s.setCartOpen);
  const setSearchOpen = useStore((s) => s.setSearchOpen);

  // The product StickyBar owns the bottom edge on PDPs.
  if (pathname?.startsWith("/product/")) return null;

  const overlayOpen =
    cartOpen || searchOpen || menuOpen || quickViewSlug !== null;
  const bagCount = mounted ? cartCount(cart) : 0;
  const wishlistCount = mounted ? wishlist.length : 0;

  const homeActive = pathname === "/";
  const shopActive =
    pathname !== null &&
    (pathname.startsWith("/shop") ||
      pathname.startsWith("/category") ||
      pathname.startsWith("/collections") ||
      pathname.startsWith("/sale"));
  const wishlistActive = pathname?.startsWith("/wishlist") ?? false;

  return (
    <>
      {/* In-flow clearance matching the fixed bar's height (h-14 +
          safe-area inset), so nothing rests hidden beneath it. */}
      <div
        aria-hidden="true"
        className="h-[calc(3.5rem+env(safe-area-inset-bottom))] bg-ink lg:hidden"
      />
      {!overlayOpen ? (
        <nav
          aria-label="Mobile navigation"
          className="pb-safe fixed inset-x-0 bottom-0 z-40 border-t border-ink/10 bg-ivory/95 backdrop-blur-md lg:hidden"
        >
          <ul className="flex">
            <li className="flex-1">
              <Link
                href="/"
                aria-current={homeActive ? "page" : undefined}
                className={cn(
                  ITEM_CLASS,
                  homeActive ? "text-bronze-deep" : "text-ink/60 hover:text-ink",
                )}
              >
                <ActiveBar active={homeActive} />
                <Home size={21} strokeWidth={1.8} />
                <ItemLabel>Home</ItemLabel>
              </Link>
            </li>
            <li className="flex-1">
              <Link
                href="/shop"
                aria-current={shopActive ? "page" : undefined}
                className={cn(
                  ITEM_CLASS,
                  shopActive ? "text-bronze-deep" : "text-ink/60 hover:text-ink",
                )}
              >
                <ActiveBar active={shopActive} />
                <LayoutGrid size={21} strokeWidth={1.8} />
                <ItemLabel>Shop</ItemLabel>
              </Link>
            </li>
            <li className="flex-1">
              <button
                type="button"
                onClick={() => setSearchOpen(true)}
                aria-label="Search"
                className={cn(ITEM_CLASS, "w-full text-ink/60 hover:text-ink")}
              >
                <Search size={21} strokeWidth={1.8} />
                <ItemLabel>Search</ItemLabel>
              </button>
            </li>
            <li className="flex-1">
              <Link
                href="/wishlist"
                aria-current={wishlistActive ? "page" : undefined}
                aria-label={`Wishlist, ${wishlistCount} items`}
                className={cn(
                  ITEM_CLASS,
                  wishlistActive
                    ? "text-bronze-deep"
                    : "text-ink/60 hover:text-ink",
                )}
              >
                <ActiveBar active={wishlistActive} />
                <span className="relative">
                  <Heart size={21} strokeWidth={1.8} />
                  <NavBadge count={wishlistCount} />
                </span>
                <ItemLabel>Wishlist</ItemLabel>
              </Link>
            </li>
            <li className="flex-1">
              <button
                type="button"
                onClick={() => setCartOpen(true)}
                aria-label={`Open bag, ${bagCount} items`}
                className={cn(ITEM_CLASS, "w-full text-ink/60 hover:text-ink")}
              >
                <span className="relative">
                  <ShoppingBag size={21} strokeWidth={1.8} />
                  <NavBadge count={bagCount} />
                </span>
                <ItemLabel>Bag</ItemLabel>
              </button>
            </li>
          </ul>
        </nav>
      ) : null}
    </>
  );
}

export default MobileBottomNav;
