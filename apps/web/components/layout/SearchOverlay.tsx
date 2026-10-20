"use client";

import { useEffect, useState } from "react";

import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Search, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";

import { Price } from "@/components/product/Price";
import { Skeleton } from "@/components/ui/skeleton";
import { POPULAR_SEARCHES } from "@/lib/data/content";
import type { Product } from "@/lib/data/types";
import { searchProducts } from "@/lib/services/catalog";
import { useStore } from "@/lib/store/use-store";

const RECENT_KEY = "velora-recent-searches";

function readRecentSearches(): string[] {
  try {
    const raw = window.localStorage.getItem(RECENT_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((item): item is string => typeof item === "string").slice(0, 5)
      : [];
  } catch {
    return [];
  }
}

export function SearchOverlay() {
  const searchOpen = useStore((s) => s.searchOpen);
  const setSearchOpen = useStore((s) => s.setSearchOpen);

  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Product[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [recent, setRecent] = useState<string[]>([]);

  const close = () => setSearchOpen(false);

  // Load recent searches each time the overlay opens; reset the last query.
  useEffect(() => {
    if (!searchOpen) return;
    setRecent(readRecentSearches());
    setQuery("");
    setResults(null);
    setLoading(false);
  }, [searchOpen]);

  // Escape closes.
  useEffect(() => {
    if (!searchOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setSearchOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [searchOpen, setSearchOpen]);

  // Debounced search.
  useEffect(() => {
    if (!searchOpen) return;
    const term = query.trim();
    if (term === "") {
      setResults(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    let alive = true;
    const timer = window.setTimeout(() => {
      searchProducts(term)
        .then((found) => {
          if (!alive) return;
          setResults(found);
          setLoading(false);
        })
        .catch(() => {
          if (!alive) return;
          setResults([]);
          setLoading(false);
        });
    }, 200);
    return () => {
      alive = false;
      window.clearTimeout(timer);
    };
  }, [query, searchOpen]);

  const saveRecent = (term: string) => {
    const value = term.trim();
    if (!value) return;
    const next = [
      value,
      ...recent.filter((item) => item.toLowerCase() !== value.toLowerCase()),
    ].slice(0, 5);
    setRecent(next);
    try {
      window.localStorage.setItem(RECENT_KEY, JSON.stringify(next));
    } catch {
      // Storage unavailable — recent searches simply won't persist.
    }
  };

  const clearRecent = () => {
    setRecent([]);
    try {
      window.localStorage.removeItem(RECENT_KEY);
    } catch {
      // Nothing to clear.
    }
  };

  const trimmed = query.trim();

  return (
    <AnimatePresence>
      {searchOpen ? (
        <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label="Search">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="absolute inset-0 bg-ink/40 backdrop-blur-sm"
            onClick={close}
          />
          <motion.div
            initial={{ opacity: 0, y: -32 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -32 }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            className="relative max-h-[85dvh] w-full overflow-y-auto bg-ivory shadow-xl"
          >
            <div className="mx-auto max-w-3xl px-4 pt-8 pb-10 sm:px-6">
              {/* Input row */}
              <div className="flex items-center gap-4 border-b-2 border-ink/70 pb-4">
                <Search size={26} strokeWidth={1.6} className="shrink-0 text-bronze" />
                <input
                  type="search"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Search dresses, coats, leather…"
                  aria-label="Search products"
                  autoFocus
                  className="min-w-0 flex-1 bg-transparent font-display text-2xl text-ink outline-none placeholder:text-clay/60 sm:text-3xl [&::-webkit-search-cancel-button]:hidden"
                />
                <button
                  type="button"
                  onClick={close}
                  aria-label="Close search"
                  className="shrink-0 p-2 text-ink transition-colors hover:text-bronze-deep"
                >
                  <X size={24} strokeWidth={1.8} />
                </button>
              </div>

              {trimmed === "" ? (
                <>
                  <p className="kicker mt-8 text-clay">Popular right now</p>
                  <div className="mt-4 flex flex-wrap gap-2">
                    {POPULAR_SEARCHES.map((term) => (
                      <button
                        key={term}
                        type="button"
                        onClick={() => setQuery(term)}
                        className="border border-ink/15 px-4 py-2 text-sm text-ink transition-colors hover:border-bronze hover:text-bronze-deep"
                      >
                        {term}
                      </button>
                    ))}
                  </div>

                  {recent.length > 0 ? (
                    <>
                      <div className="mt-8 flex items-center justify-between">
                        <p className="kicker text-clay">Recent searches</p>
                        <button
                          type="button"
                          onClick={clearRecent}
                          className="text-xs font-semibold tracking-[0.08em] text-clay uppercase underline-offset-4 transition-colors hover:text-oxblood hover:underline"
                        >
                          Clear
                        </button>
                      </div>
                      <div className="mt-4 flex flex-wrap gap-2">
                        {recent.map((term) => (
                          <button
                            key={term}
                            type="button"
                            onClick={() => setQuery(term)}
                            className="border border-ink/15 bg-parchment px-4 py-2 text-sm text-ink transition-colors hover:border-bronze hover:text-bronze-deep"
                          >
                            {term}
                          </button>
                        ))}
                      </div>
                    </>
                  ) : null}
                </>
              ) : (
                <div className="mt-4">
                  {loading ? (
                    <div className="space-y-4 py-2" aria-label="Searching">
                      {[0, 1, 2, 3].map((row) => (
                        <div key={row} className="flex items-center gap-4">
                          <Skeleton className="h-[70px] w-14 rounded-none bg-linen" />
                          <div className="flex-1 space-y-2">
                            <Skeleton className="h-4 w-1/3 rounded-none bg-linen" />
                            <Skeleton className="h-3 w-1/5 rounded-none bg-linen" />
                          </div>
                          <Skeleton className="h-4 w-14 rounded-none bg-linen" />
                        </div>
                      ))}
                    </div>
                  ) : results !== null && results.length > 0 ? (
                    <>
                      <ul className="divide-y divide-ink/10">
                        {results.map((product) => (
                          <li key={product.slug}>
                            <Link
                              href={`/product/${product.slug}`}
                              onClick={() => {
                                saveRecent(trimmed);
                                close();
                              }}
                              className="group flex items-center gap-4 py-3"
                            >
                              <span className="relative block h-[70px] w-14 shrink-0 overflow-hidden bg-linen">
                                {product.images[0] ? (
                                  <Image
                                    src={product.images[0].src}
                                    alt={product.images[0].alt || product.name}
                                    fill
                                    sizes="56px"
                                    className="object-cover"
                                  />
                                ) : null}
                              </span>
                              <span className="min-w-0 flex-1">
                                <span className="block truncate font-display text-lg text-ink decoration-bronze underline-offset-4 group-hover:underline">
                                  {product.name}
                                </span>
                                <span className="block text-[11px] font-semibold tracking-[0.18em] text-clay uppercase">
                                  {product.category}
                                </span>
                              </span>
                              <Price
                                price={product.price}
                                compareAtPrice={product.compareAtPrice}
                                size="sm"
                              />
                            </Link>
                          </li>
                        ))}
                      </ul>
                      <Link
                        href={`/shop?q=${encodeURIComponent(trimmed)}`}
                        onClick={close}
                        className="mt-6 inline-flex items-center gap-2 text-xs font-semibold tracking-[0.18em] text-bronze-deep uppercase underline-offset-4 hover:underline"
                      >
                        See all results
                        <ArrowRight size={14} />
                      </Link>
                    </>
                  ) : (
                    <div className="py-10 text-center">
                      <p className="font-display text-2xl text-ink">
                        {`Nothing matches '${trimmed}'`}
                      </p>
                      <p className="mx-auto mt-2 max-w-sm text-sm text-clay">
                        Try a silhouette, a fabric, or an occasion — or browse
                        the new arrivals for this season.
                      </p>
                      <Link
                        href="/shop"
                        onClick={close}
                        className="mt-5 inline-block bg-ink px-7 py-3 text-xs font-semibold tracking-[0.2em] text-ivory uppercase transition-colors hover:bg-bronze-deep"
                      >
                        Browse the shop
                      </Link>
                    </div>
                  )}
                </div>
              )}
            </div>
          </motion.div>
        </div>
      ) : null}
    </AnimatePresence>
  );
}

export default SearchOverlay;
