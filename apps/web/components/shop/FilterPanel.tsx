"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { RotateCcw, Star } from "lucide-react";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import {
  DEFAULT_FILTERS,
  PRICE_CEIL,
  PRICE_FLOOR,
  type ShopFilters,
} from "@/lib/shop/filter";
import { formatPrice } from "@/lib/format";

export interface FilterColour {
  name: string;
  hex: string;
}

export interface FilterPanelProps {
  filters: ShopFilters;
  /**
   * Controlled mode: when provided, every edit calls this with the next
   * filter set instead of pushing to the URL. Used by the mobile filter
   * sheet, which edits a draft and commits once on Apply. The desktop
   * sidebar omits it and keeps the immediate URL behaviour.
   */
  onFiltersChange?: (next: ShopFilters) => void;
  counts: {
    categories: Record<string, number>;
    collections: Record<string, number>;
    brands: Record<string, number>;
  };
  lockCategory?: boolean;
  sizes?: string[];
  colors?: FilterColour[];
  idPrefix?: string;
  categoryLabels?: Record<string, string>;
  collectionLabels?: Record<string, string>;
}

function titleCase(slug: string): string {
  return slug
    .split("-")
    .map((part) => (part ? part.charAt(0).toUpperCase() + part.slice(1) : part))
    .join(" ");
}

/** Query-string keys shared with parseFilters (lib/shop/filter). */
export const FILTER_PARAMS = {
  categories: "cat",
  collections: "col",
  colors: "color",
  sizes: "size",
  brands: "brand",
  minPrice: "min",
  maxPrice: "max",
  /** Legacy single-ceiling price param; parseFilters still honours it. */
  legacyMaxPrice: "price",
  minRating: "rating",
  inStockOnly: "stock",
  onSale: "sale",
  sort: "sort",
} as const;

const RATING_OPTIONS: { value: number; label: string }[] = [
  { value: 0, label: "Any" },
  { value: 4, label: "4.0+" },
  { value: 4.5, label: "4.5+" },
];

/**
 * Full draft reset used by the mobile sheet (its Reset button and the
 * panel's own Clear all share it, so both controls behave identically):
 * every filter and the sort return to defaults, preserving only the
 * search query, which is not a sheet control.
 */
export function resetDraftFilters(filters: ShopFilters): ShopFilters {
  return { ...DEFAULT_FILTERS, q: filters.q };
}

/** Serialize a filter set into URL search params, starting from `base`
 *  so unrelated params (search query, tracking) survive the write. */
export function filtersToSearchParams(
  f: ShopFilters,
  base: URLSearchParams,
): URLSearchParams {
  const params = new URLSearchParams(base.toString());
  const setList = (key: string, values: string[]) => {
    if (values.length > 0) params.set(key, values.join(","));
    else params.delete(key);
  };
  setList(FILTER_PARAMS.categories, f.categories);
  setList(FILTER_PARAMS.collections, f.collections);
  setList(FILTER_PARAMS.colors, f.colors);
  setList(FILTER_PARAMS.sizes, f.sizes);
  setList(FILTER_PARAMS.brands, f.brands);
  params.delete(FILTER_PARAMS.legacyMaxPrice);
  if (f.minPrice > PRICE_FLOOR) params.set(FILTER_PARAMS.minPrice, String(f.minPrice));
  else params.delete(FILTER_PARAMS.minPrice);
  if (f.maxPrice < PRICE_CEIL) params.set(FILTER_PARAMS.maxPrice, String(f.maxPrice));
  else params.delete(FILTER_PARAMS.maxPrice);
  if (f.minRating > 0) params.set(FILTER_PARAMS.minRating, String(f.minRating));
  else params.delete(FILTER_PARAMS.minRating);
  if (f.inStockOnly) params.set(FILTER_PARAMS.inStockOnly, "1");
  else params.delete(FILTER_PARAMS.inStockOnly);
  if (f.onSaleOnly) params.set(FILTER_PARAMS.onSale, "1");
  else params.delete(FILTER_PARAMS.onSale);
  if (f.sort !== "featured") params.set(FILTER_PARAMS.sort, f.sort);
  else params.delete(FILTER_PARAMS.sort);
  return params;
}

export function FilterPanel({
  filters,
  onFiltersChange,
  counts,
  lockCategory = false,
  idPrefix = "filter",
  sizes = [],
  colors = [],
  categoryLabels = {},
  collectionLabels = {},
}: FilterPanelProps) {
  const controlled = onFiltersChange !== undefined;
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [rangeDraft, setRangeDraft] = useState<[number, number]>([
    filters.minPrice,
    filters.maxPrice,
  ]);
  const [minText, setMinText] = useState(String(filters.minPrice));
  const [maxText, setMaxText] = useState(String(filters.maxPrice));
  const priceTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Keep the drafts in step with the URL-driven filters (e.g. after
  // "clear all") using the render-time state adjustment pattern.
  const [lastRange, setLastRange] = useState<[number, number]>([
    filters.minPrice,
    filters.maxPrice,
  ]);
  if (lastRange[0] !== filters.minPrice || lastRange[1] !== filters.maxPrice) {
    setLastRange([filters.minPrice, filters.maxPrice]);
    setRangeDraft([filters.minPrice, filters.maxPrice]);
    setMinText(String(filters.minPrice));
    setMaxText(String(filters.maxPrice));
  }

  useEffect(
    () => () => {
      if (priceTimer.current) clearTimeout(priceTimer.current);
    },
    []
  );

  function pushParams(mutate: (params: URLSearchParams) => void) {
    const params = new URLSearchParams(searchParams.toString());
    mutate(params);
    const qs = params.toString();
    router.push(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }

  function setListParam(key: string, values: string[]) {
    pushParams((params) => {
      if (values.length > 0) params.set(key, values.join(","));
      else params.delete(key);
    });
  }

  type ListField = "categories" | "collections" | "colors" | "sizes" | "brands";

  function toggleValue(field: ListField, value: string) {
    const list = filters[field] as string[];
    const next = list.includes(value)
      ? list.filter((item) => item !== value)
      : [...list, value];
    if (controlled) {
      onFiltersChange({ ...filters, [field]: next } as ShopFilters);
    } else {
      setListParam(FILTER_PARAMS[field], next);
    }
  }

  function setFlagParam(key: string, on: boolean) {
    pushParams((params) => {
      if (on) params.set(key, "1");
      else params.delete(key);
    });
  }

  function setFlag(field: "inStockOnly" | "onSaleOnly", on: boolean) {
    if (controlled) {
      onFiltersChange({ ...filters, [field]: on });
    } else if (field === "inStockOnly") {
      setFlagParam(FILTER_PARAMS.inStockOnly, on);
    } else {
      setFlagParam(FILTER_PARAMS.onSale, on);
    }
  }

  function writeRange(min: number, max: number) {
    if (controlled) {
      onFiltersChange({ ...filters, minPrice: min, maxPrice: max });
      return;
    }
    pushParams((params) => {
      params.delete(FILTER_PARAMS.legacyMaxPrice);
      if (min > PRICE_FLOOR) params.set(FILTER_PARAMS.minPrice, String(min));
      else params.delete(FILTER_PARAMS.minPrice);
      if (max < PRICE_CEIL) params.set(FILTER_PARAMS.maxPrice, String(max));
      else params.delete(FILTER_PARAMS.maxPrice);
    });
  }

  function commitRange(min: number, max: number) {
    if (priceTimer.current) clearTimeout(priceTimer.current);
    priceTimer.current = setTimeout(() => writeRange(min, max), 350);
  }

  function commitRangeNow(min: number, max: number) {
    if (priceTimer.current) clearTimeout(priceTimer.current);
    writeRange(min, max);
  }

  function parseSliderValue(value: number | readonly number[]): [number, number] {
    const pair = Array.isArray(value) ? value : [PRICE_FLOOR, value];
    const lo = Math.min(pair[0] ?? PRICE_FLOOR, pair[1] ?? PRICE_CEIL);
    const hi = Math.max(pair[0] ?? PRICE_FLOOR, pair[1] ?? PRICE_CEIL);
    return [lo, hi];
  }

  function handleSliderChange(value: number | readonly number[]) {
    const [lo, hi] = parseSliderValue(value);
    setRangeDraft([lo, hi]);
    setMinText(String(lo));
    setMaxText(String(hi));
    // URL mode commits (debounced) as the thumb moves. Controlled mode
    // only moves the local draft visuals — the draft itself (and the
    // sheet's live count) updates once, on release, in handleSliderCommit.
    if (!controlled) commitRange(lo, hi);
  }

  function handleSliderCommit(value: number | readonly number[]) {
    if (!controlled) return;
    const [lo, hi] = parseSliderValue(value);
    setRangeDraft([lo, hi]);
    setMinText(String(lo));
    setMaxText(String(hi));
    writeRange(lo, hi);
  }

  function handleBoundCommit(which: "min" | "max") {
    const parsedMin = Number.parseInt(minText, 10);
    const parsedMax = Number.parseInt(maxText, 10);
    let lo = Number.isNaN(parsedMin)
      ? rangeDraft[0]
      : Math.min(PRICE_CEIL, Math.max(PRICE_FLOOR, parsedMin));
    let hi = Number.isNaN(parsedMax)
      ? rangeDraft[1]
      : Math.min(PRICE_CEIL, Math.max(PRICE_FLOOR, parsedMax));
    if (which === "min" && lo > hi) hi = lo;
    if (which === "max" && hi < lo) lo = hi;
    setRangeDraft([lo, hi]);
    setMinText(String(lo));
    setMaxText(String(hi));
    commitRangeNow(lo, hi);
  }

  function setRating(value: number) {
    if (controlled) {
      onFiltersChange({ ...filters, minRating: value });
      return;
    }
    pushParams((params) => {
      if (value > 0) params.set(FILTER_PARAMS.minRating, String(value));
      else params.delete(FILTER_PARAMS.minRating);
    });
  }

  function clearAll() {
    if (controlled) {
      onFiltersChange(resetDraftFilters(filters));
      return;
    }
    router.push(pathname, { scroll: false });
  }

  const categoryEntries = Object.entries(counts.categories);
  const collectionEntries = Object.entries(counts.collections);
  const brandEntries = Object.entries(counts.brands).sort(
    (a, b) => b[1] - a[1] || a[0].localeCompare(b[0]),
  );
  const hasActive =
    filters.categories.length > 0 ||
    filters.collections.length > 0 ||
    filters.colors.length > 0 ||
    filters.sizes.length > 0 ||
    filters.brands.length > 0 ||
    filters.minPrice > PRICE_FLOOR ||
    filters.maxPrice < PRICE_CEIL ||
    filters.minRating > 0 ||
    filters.inStockOnly ||
    filters.onSaleOnly;

  return (
    <div className="flex flex-col">
      <div className="flex items-center justify-between pb-2">
        <h2 className="font-display text-lg text-ink">Filters</h2>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={clearAll}
          disabled={!hasActive && !lockCategory}
          className="rounded-none text-clay hover:text-ink"
        >
          <RotateCcw className="size-3.5" aria-hidden="true" />
          Clear all
        </Button>
      </div>

      <Accordion
        defaultValue={["category", "collection", "brand", "price", "colour", "size", "rating", "availability"]}
        className="w-full"
      >
        {!lockCategory && categoryEntries.length > 0 ? (
          <AccordionItem value="category" className="border-ink/10">
            <AccordionTrigger className="text-sm font-semibold tracking-wide text-ink uppercase">
              Category
            </AccordionTrigger>
            <AccordionContent>
              <ul className="space-y-2.5 pt-1">
                {categoryEntries.map(([slug, count]) => {
                  const id = `${idPrefix}-cat-${slug}`;
                  const checked = (filters.categories as string[]).includes(slug);
                  return (
                    <li key={slug} className="-mx-1 flex items-center gap-2.5 rounded-sm px-1 py-2 transition-colors duration-200 hover:bg-parchment/70">
                      <Checkbox
                        id={id}
                        checked={checked}
                        onCheckedChange={() =>
                          toggleValue("categories", slug)
                        }
                      />
                      <Label
                        htmlFor={id}
                        className="flex flex-1 cursor-pointer items-center justify-between text-sm font-normal text-ink"
                      >
                        {categoryLabels[slug] ?? titleCase(slug)}
                        <span className="text-xs text-clay">{count}</span>
                      </Label>
                    </li>
                  );
                })}
              </ul>
            </AccordionContent>
          </AccordionItem>
        ) : null}

        {collectionEntries.length > 0 ? (
          <AccordionItem value="collection" className="border-ink/10">
            <AccordionTrigger className="text-sm font-semibold tracking-wide text-ink uppercase">
              Collection
            </AccordionTrigger>
            <AccordionContent>
              <ul className="space-y-2.5 pt-1">
                {collectionEntries.map(([slug, count]) => {
                  const id = `${idPrefix}-col-${slug}`;
                  const checked = filters.collections.includes(slug);
                  return (
                    <li key={slug} className="-mx-1 flex items-center gap-2.5 rounded-sm px-1 py-2 transition-colors duration-200 hover:bg-parchment/70">
                      <Checkbox
                        id={id}
                        checked={checked}
                        onCheckedChange={() =>
                          toggleValue("collections", slug)
                        }
                      />
                      <Label
                        htmlFor={id}
                        className="flex flex-1 cursor-pointer items-center justify-between text-sm font-normal text-ink"
                      >
                        {collectionLabels[slug] ?? titleCase(slug)}
                        <span className="text-xs text-clay">{count}</span>
                      </Label>
                    </li>
                  );
                })}
              </ul>
            </AccordionContent>
          </AccordionItem>
        ) : null}

        {brandEntries.length > 0 ? (
          <AccordionItem value="brand" className="border-ink/10">
            <AccordionTrigger className="text-sm font-semibold tracking-wide text-ink uppercase">
              Brand
            </AccordionTrigger>
            <AccordionContent>
              <ul className="space-y-2.5 pt-1">
                {brandEntries.map(([brand, count]) => {
                  const id = `${idPrefix}-brand-${brand.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
                  const checked = filters.brands.includes(brand);
                  return (
                    <li key={brand} className="-mx-1 flex items-center gap-2.5 rounded-sm px-1 py-2 transition-colors duration-200 hover:bg-parchment/70">
                      <Checkbox
                        id={id}
                        checked={checked}
                        onCheckedChange={() =>
                          toggleValue("brands", brand)
                        }
                      />
                      <Label
                        htmlFor={id}
                        className="flex flex-1 cursor-pointer items-center justify-between text-sm font-normal text-ink"
                      >
                        {brand}
                        <span className="text-xs text-clay">{count}</span>
                      </Label>
                    </li>
                  );
                })}
              </ul>
            </AccordionContent>
          </AccordionItem>
        ) : null}

        <AccordionItem value="price" className="border-ink/10">
          <AccordionTrigger className="text-sm font-semibold tracking-wide text-ink uppercase">
            Price
          </AccordionTrigger>
          <AccordionContent>
            <div className="px-1 pt-3">
              <Slider
                aria-label="Price range"
                min={PRICE_FLOOR}
                max={PRICE_CEIL}
                step={10}
                value={rangeDraft}
                onValueChange={handleSliderChange}
                onValueCommitted={handleSliderCommit}
              />
              <div className="mt-4 flex items-end gap-2">
                <div className="flex-1">
                  <Label
                    htmlFor={`${idPrefix}-price-min`}
                    className="text-[11px] font-semibold tracking-[0.14em] text-clay uppercase"
                  >
                    Min
                  </Label>
                  <div className="mt-1.5 flex h-11 items-center border border-ink/15 bg-cream px-2.5 transition-colors focus-within:border-bronze">
                    <span className="text-sm text-clay" aria-hidden="true">
                      $
                    </span>
                    <input
                      id={`${idPrefix}-price-min`}
                      type="number"
                      inputMode="numeric"
                      min={PRICE_FLOOR}
                      max={PRICE_CEIL}
                      step={10}
                      value={minText}
                      onChange={(event) => setMinText(event.target.value)}
                      onBlur={() => handleBoundCommit("min")}
                      onKeyDown={(event) => {
                        if (event.key === "Enter") {
                          event.preventDefault();
                          handleBoundCommit("min");
                        }
                      }}
                      className="h-full w-full min-w-0 bg-transparent pl-1 text-sm text-ink outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                    />
                  </div>
                </div>
                <span className="pb-3 text-clay" aria-hidden="true">
                  –
                </span>
                <div className="flex-1">
                  <Label
                    htmlFor={`${idPrefix}-price-max`}
                    className="text-[11px] font-semibold tracking-[0.14em] text-clay uppercase"
                  >
                    Max
                  </Label>
                  <div className="mt-1.5 flex h-11 items-center border border-ink/15 bg-cream px-2.5 transition-colors focus-within:border-bronze">
                    <span className="text-sm text-clay" aria-hidden="true">
                      $
                    </span>
                    <input
                      id={`${idPrefix}-price-max`}
                      type="number"
                      inputMode="numeric"
                      min={PRICE_FLOOR}
                      max={PRICE_CEIL}
                      step={10}
                      value={maxText}
                      onChange={(event) => setMaxText(event.target.value)}
                      onBlur={() => handleBoundCommit("max")}
                      onKeyDown={(event) => {
                        if (event.key === "Enter") {
                          event.preventDefault();
                          handleBoundCommit("max");
                        }
                      }}
                      className="h-full w-full min-w-0 bg-transparent pl-1 text-sm text-ink outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                    />
                  </div>
                </div>
              </div>
              <p className="mt-3 text-sm text-clay">
                {formatPrice(rangeDraft[0])} — {formatPrice(rangeDraft[1])}
                {rangeDraft[1] >= PRICE_CEIL ? "+" : ""}
              </p>
            </div>
          </AccordionContent>
        </AccordionItem>

        {colors.length > 0 ? (
          <AccordionItem value="colour" className="border-ink/10">
            <AccordionTrigger className="text-sm font-semibold tracking-wide text-ink uppercase">
              Colour
            </AccordionTrigger>
            <AccordionContent>
              <div className="flex flex-wrap gap-2 pt-1">
                {colors.map((colour) => {
                  const active = filters.colors.includes(colour.name);
                  return (
                    <button
                      key={colour.name}
                      type="button"
                      aria-pressed={active}
                      aria-label={`Filter by colour ${colour.name}`}
                      onClick={() =>
                        toggleValue("colors", colour.name)
                      }
                      className={`inline-flex min-h-10 items-center gap-2 border px-3 py-2 text-xs font-medium transition-all duration-200 hover:-translate-y-px active:translate-y-0 active:scale-95 ${
                        active
                          ? "border-ink bg-ink text-ivory"
                          : "border-ink/15 bg-cream text-ink hover:border-ink/40"
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        className="size-3.5 rounded-full border border-ink/20"
                        style={{ backgroundColor: colour.hex }}
                      />
                      {colour.name}
                    </button>
                  );
                })}
              </div>
            </AccordionContent>
          </AccordionItem>
        ) : null}

        {sizes.length > 0 ? (
          <AccordionItem value="size" className="border-ink/10">
            <AccordionTrigger className="text-sm font-semibold tracking-wide text-ink uppercase">
              Size
            </AccordionTrigger>
            <AccordionContent>
              <div className="flex flex-wrap gap-2 pt-1">
                {sizes.map((size) => {
                  const active = filters.sizes.includes(size);
                  return (
                    <button
                      key={size}
                      type="button"
                      aria-pressed={active}
                      aria-label={`Filter by size ${size}`}
                      onClick={() =>
                        toggleValue("sizes", size)
                      }
                      className={`inline-flex min-h-10 min-w-10 items-center justify-center border px-2.5 py-2 text-xs font-semibold transition-all duration-200 hover:-translate-y-px active:translate-y-0 active:scale-95 ${
                        active
                          ? "border-ink bg-ink text-ivory"
                          : "border-ink/15 bg-cream text-ink hover:border-ink/40"
                      }`}
                    >
                      {size}
                    </button>
                  );
                })}
              </div>
            </AccordionContent>
          </AccordionItem>
        ) : null}

        <AccordionItem value="rating" className="border-ink/10">
          <AccordionTrigger className="text-sm font-semibold tracking-wide text-ink uppercase">
            Rating
          </AccordionTrigger>
          <AccordionContent>
            <div className="flex flex-wrap gap-2 pt-1" role="group" aria-label="Minimum rating">
              {RATING_OPTIONS.map((option) => {
                const active = filters.minRating === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setRating(option.value)}
                    className={`inline-flex min-h-10 items-center gap-1.5 border px-3 py-2 text-xs font-semibold transition-all duration-200 hover:-translate-y-px active:translate-y-0 active:scale-95 ${
                      active
                        ? "border-ink bg-ink text-ivory"
                        : "border-ink/15 bg-cream text-ink hover:border-ink/40"
                    }`}
                  >
                    {option.value > 0 ? (
                      <Star
                        className={`size-3.5 ${active ? "fill-ivory" : "fill-bronze text-bronze"}`}
                        aria-hidden="true"
                      />
                    ) : null}
                    {option.label}
                  </button>
                );
              })}
            </div>
          </AccordionContent>
        </AccordionItem>

        <AccordionItem value="availability" className="border-ink/10">
          <AccordionTrigger className="text-sm font-semibold tracking-wide text-ink uppercase">
            Availability
          </AccordionTrigger>
          <AccordionContent>
            <div className="space-y-4 pt-1">
              <div className="flex items-center justify-between gap-4">
                <Label htmlFor={`${idPrefix}-in-stock`} className="text-sm font-normal text-ink">
                  In stock only
                </Label>
                <Switch
                  id={`${idPrefix}-in-stock`}
                  checked={filters.inStockOnly}
                  onCheckedChange={(checked) =>
                    setFlag("inStockOnly", checked)
                  }
                />
              </div>
              <div className="flex items-center justify-between gap-4">
                <Label htmlFor={`${idPrefix}-on-sale`} className="text-sm font-normal text-ink">
                  On sale
                </Label>
                <Switch
                  id={`${idPrefix}-on-sale`}
                  checked={filters.onSaleOnly}
                  onCheckedChange={(checked) =>
                    setFlag("onSaleOnly", checked)
                  }
                />
              </div>
            </div>
          </AccordionContent>
        </AccordionItem>
      </Accordion>
    </div>
  );
}
