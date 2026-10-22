"use client";

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
} from "react";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Search, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";

import { Price } from "@/components/product/Price";
import { Skeleton } from "@/components/ui/skeleton";
import { POPULAR_SEARCHES } from "@/lib/data/content";
import type { Category, Product } from "@/lib/data/types";
import {
  fetchBestsellers,
  fetchCategories,
  searchProducts,
} from "@/lib/services/catalog";
import { useStore } from "@/lib/store/use-store";
import { cn } from "@/lib/utils";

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

type Suggestion =
  | { kind: "product"; label: string; product: Product }
  | { kind: "brand"; label: string }
  | { kind: "category"; label: string };

type NavItem =
  | { type: "suggestion"; suggestion: Suggestion }
  | { type: "product"; product: Product };

const SUGGESTION_KIND_LABEL: Record<Suggestion["kind"], string> = {
  product: "Product",
  brand: "Brand",
  category: "Category",
};

/**
 * Autocomplete suggestions derived from real catalogue data: product names
 * and brand lines come from the current search results, category names from
 * the catalogue's category list. Capped at six rows.
 */
function buildSuggestions(
  query: string,
  results: Product[] | null,
  categories: Category[],
): Suggestion[] {
  if (!results || results.length === 0) return [];
  const q = query.toLowerCase();
  const out: Suggestion[] = [];

  const seenNames = new Set<string>();
  for (const product of results) {
    if (out.filter((s) => s.kind === "product").length >= 3) break;
    if (!product.name.toLowerCase().includes(q)) continue;
    if (seenNames.has(product.name)) continue;
    seenNames.add(product.name);
    out.push({ kind: "product", label: product.name, product });
  }

  const seenBrands = new Set<string>();
  for (const product of results) {
    if (!product.brandLine.toLowerCase().includes(q)) continue;
    if (seenBrands.has(product.brandLine)) continue;
    seenBrands.add(product.brandLine);
    out.push({ kind: "brand", label: product.brandLine });
    if (seenBrands.size >= 2) break;
  }

  for (const category of categories) {
    if (!category.name.toLowerCase().includes(q)) continue;
    out.push({ kind: "category", label: category.name });
  }

  return out.slice(0, 6);
}

/**
 * The panel mounts fresh every time the overlay opens (see SearchOverlay),
 * so its state initializes from scratch — no reset effect needed.
 */
function SearchPanel() {
  const setSearchOpen = useStore((s) => s.setSearchOpen);
  const router = useRouter();

  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Product[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [recent, setRecent] = useState<string[]>(() => readRecentSearches());
  const [categories, setCategories] = useState<Category[]>([]);
  const [bestsellers, setBestsellers] = useState<Product[]>([]);
  const [activeIndex, setActiveIndex] = useState(-1);
  const itemRefs = useRef<(HTMLElement | null)[]>([]);

  const close = () => setSearchOpen(false);

  const updateQuery = (value: string) => {
    setQuery(value);
    setActiveIndex(-1);
  };

  // Escape closes.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setSearchOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [setSearchOpen]);

  // Discovery data for trending chips + category suggestions, fetched once
  // per open. Failures leave the lists empty and the panel falls back to
  // the static popular searches.
  useEffect(() => {
    let alive = true;
    Promise.allSettled([fetchCategories(), fetchBestsellers(4)]).then(
      ([categoriesResult, bestsellersResult]) => {
        if (!alive) return;
        if (categoriesResult.status === "fulfilled") {
          setCategories(categoriesResult.value);
        }
        if (bestsellersResult.status === "fulfilled") {
          setBestsellers(bestsellersResult.value);
        }
      },
    );
    return () => {
      alive = false;
    };
  }, []);

  // Debounced search — all state updates happen in async callbacks.
  useEffect(() => {
    const term = query.trim();
    if (term === "") return;
    let alive = true;
    const timer = window.setTimeout(() => {
      setLoading(true);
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
  }, [query]);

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
  const activeResults = trimmed === "" ? null : results;
  const showLoading = trimmed !== "" && loading;

  const suggestions = useMemo(
    () => (trimmed === "" ? [] : buildSuggestions(trimmed, results, categories)),
    [trimmed, results, categories],
  );

  const navItems = useMemo<NavItem[]>(() => {
    if (trimmed === "" || showLoading || !activeResults) return [];
    return [
      ...suggestions.map((suggestion): NavItem => ({ type: "suggestion", suggestion })),
      ...activeResults.map((product): NavItem => ({ type: "product", product })),
    ];
  }, [trimmed, showLoading, activeResults, suggestions]);

  // Keep the keyboard-highlighted row in view.
  useEffect(() => {
    if (activeIndex < 0) return;
    itemRefs.current[activeIndex]?.scrollIntoView({ block: "nearest" });
  }, [activeIndex]);

  const goToProduct = (slug: string) => {
    saveRecent(trimmed);
    close();
    router.push(`/product/${slug}`);
  };

  const activate = (item: NavItem) => {
    if (item.type === "product") {
      goToProduct(item.product.slug);
      return;
    }
    const { suggestion } = item;
    if (suggestion.kind === "product") {
      goToProduct(suggestion.product.slug);
    } else {
      // Brand / category suggestions refine the query; results refresh
      // through the debounced search like typed input.
      updateQuery(suggestion.label);
    }
  };

  const onInputKeyDown = (event: ReactKeyboardEvent<HTMLInputElement>) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveIndex((index) => Math.min(index + 1, navItems.length - 1));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex((index) => Math.max(index - 1, -1));
    } else if (event.key === "Enter") {
      const item = activeIndex >= 0 ? navItems[activeIndex] : undefined;
      if (item) {
        event.preventDefault();
        activate(item);
      }
    }
  };

  const trendingChips =
    categories.length > 0 || bestsellers.length > 0
      ? [
          ...categories.map((category) => category.name),
          ...bestsellers.slice(0, 4).map((product) => product.name),
        ]
      : POPULAR_SEARCHES;
  const trendingLabel =
    categories.length > 0 || bestsellers.length > 0
      ? "Trending now"
      : "Popular right now";

  return (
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
        className="relative h-dvh w-full overflow-y-auto bg-ivory shadow-xl sm:h-auto sm:max-h-[85dvh]"
      >
        <div className="mx-auto max-w-3xl px-4 pt-[calc(2rem+env(safe-area-inset-top))] pb-[calc(2.5rem+env(safe-area-inset-bottom))] sm:px-6 sm:pt-8 sm:pb-10">
          {/* Input row */}
          <div className="flex items-center gap-4 border-b-2 border-ink/70 pb-4">
            <Search size={26} strokeWidth={1.6} className="shrink-0 text-bronze" />
            <input
              type="search"
              value={query}
              onChange={(event) => updateQuery(event.target.value)}
              onKeyDown={onInputKeyDown}
              placeholder="Search dresses, coats, leather…"
              aria-label="Search products"
              role="combobox"
              aria-expanded={trimmed !== ""}
              aria-controls="search-results-listbox"
              aria-autocomplete="list"
              aria-activedescendant={
                activeIndex >= 0 ? `search-option-${activeIndex}` : undefined
              }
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
              <p className="kicker mt-8 text-clay">{trendingLabel}</p>
              <div className="mt-4 flex flex-wrap gap-2">
                {trendingChips.map((term) => (
                  <button
                    key={term}
                    type="button"
                    onClick={() => updateQuery(term)}
                    className="border border-ink/15 px-4 py-2.5 text-sm text-ink transition-colors hover:border-bronze hover:text-bronze-deep"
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
                        onClick={() => updateQuery(term)}
                        className="border border-ink/15 bg-parchment px-4 py-2.5 text-sm text-ink transition-colors hover:border-bronze hover:text-bronze-deep"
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
              {showLoading ? (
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
              ) : activeResults !== null && activeResults.length > 0 ? (
                <div id="search-results-listbox" role="listbox" aria-label="Search results">
                  {suggestions.length > 0 ? (
                    <>
                      <p className="kicker pt-2 text-clay">Suggestions</p>
                      <ul className="mt-2">
                        {suggestions.map((suggestion, index) => (
                          <li key={`${suggestion.kind}-${suggestion.label}`} role="presentation">
                            <button
                              type="button"
                              role="option"
                              id={`search-option-${index}`}
                              aria-selected={index === activeIndex}
                              ref={(el) => {
                                itemRefs.current[index] = el;
                              }}
                              onClick={() => activate({ type: "suggestion", suggestion })}
                              onMouseEnter={() => setActiveIndex(index)}
                              className={cn(
                                "flex w-full items-center gap-3 px-2 py-2.5 text-left transition-colors",
                                index === activeIndex ? "bg-parchment" : "bg-transparent",
                              )}
                            >
                              {suggestion.kind === "product" &&
                              suggestion.product.images[0] ? (
                                <span className="relative block h-10 w-8 shrink-0 overflow-hidden bg-linen">
                                  <Image
                                    src={suggestion.product.images[0].src}
                                    alt=""
                                    fill
                                    sizes="32px"
                                    className="object-cover"
                                  />
                                </span>
                              ) : (
                                <span className="flex h-10 w-8 shrink-0 items-center justify-center text-clay">
                                  <Search size={15} strokeWidth={1.8} />
                                </span>
                              )}
                              <span className="min-w-0 flex-1 truncate text-[15px] text-ink">
                                {suggestion.label}
                              </span>
                              <span className="shrink-0 text-[10px] font-semibold tracking-[0.18em] text-clay uppercase">
                                {SUGGESTION_KIND_LABEL[suggestion.kind]}
                              </span>
                            </button>
                          </li>
                        ))}
                      </ul>
                    </>
                  ) : null}
                  <ul className="divide-y divide-ink/10">
                    {activeResults.map((product, resultIndex) => {
                      const index = suggestions.length + resultIndex;
                      return (
                        <li key={product.slug} role="presentation">
                          <Link
                            href={`/product/${product.slug}`}
                            role="option"
                            id={`search-option-${index}`}
                            aria-selected={index === activeIndex}
                            ref={(el) => {
                              itemRefs.current[index] = el;
                            }}
                            onClick={() => {
                              saveRecent(trimmed);
                              close();
                            }}
                            onMouseEnter={() => setActiveIndex(index)}
                            className={cn(
                              "group flex items-center gap-4 px-2 py-3 transition-colors",
                              index === activeIndex ? "bg-parchment" : "bg-transparent",
                            )}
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
                      );
                    })}
                  </ul>
                  <Link
                    href={`/shop?q=${encodeURIComponent(trimmed)}`}
                    onClick={close}
                    className="mt-6 inline-flex items-center gap-2 text-xs font-semibold tracking-[0.18em] text-bronze-deep uppercase underline-offset-4 hover:underline"
                  >
                    See all results
                    <ArrowRight size={14} />
                  </Link>
                </div>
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
  );
}

export function SearchOverlay() {
  const searchOpen = useStore((s) => s.searchOpen);

  return (
    <AnimatePresence>
      {searchOpen ? <SearchPanel key="search-panel" /> : null}
    </AnimatePresence>
  );
}

export default SearchOverlay;
