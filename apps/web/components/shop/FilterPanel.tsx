"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { RotateCcw } from "lucide-react";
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
import { PRICE_CEIL, type ShopFilters } from "@/lib/shop/filter";
import { formatPrice } from "@/lib/format";

export interface FilterColour {
  name: string;
  hex: string;
}

export interface FilterPanelProps {
  filters: ShopFilters;
  counts: {
    categories: Record<string, number>;
    collections: Record<string, number>;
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
  maxPrice: "price",
  inStockOnly: "stock",
  onSale: "sale",
  sort: "sort",
} as const;

export function FilterPanel({
  filters,
  counts,
  lockCategory = false,
  idPrefix = "filter",
  sizes = [],
  colors = [],
  categoryLabels = {},
  collectionLabels = {},
}: FilterPanelProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [priceDraft, setPriceDraft] = useState(filters.maxPrice);
  const priceTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Keep the draft in step with the URL-driven filter (e.g. after
  // "clear all") using the render-time state adjustment pattern.
  const [lastMaxPrice, setLastMaxPrice] = useState(filters.maxPrice);
  if (lastMaxPrice !== filters.maxPrice) {
    setLastMaxPrice(filters.maxPrice);
    setPriceDraft(filters.maxPrice);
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

  function toggleValue(list: string[], value: string, key: string) {
    const next = list.includes(value)
      ? list.filter((item) => item !== value)
      : [...list, value];
    setListParam(key, next);
  }

  function setFlag(key: string, on: boolean) {
    pushParams((params) => {
      if (on) params.set(key, "1");
      else params.delete(key);
    });
  }

  function commitPrice(value: number) {
    if (priceTimer.current) clearTimeout(priceTimer.current);
    priceTimer.current = setTimeout(() => {
      pushParams((params) => {
        if (value >= PRICE_CEIL) params.delete(FILTER_PARAMS.maxPrice);
        else params.set(FILTER_PARAMS.maxPrice, String(value));
      });
    }, 350);
  }

  function clearAll() {
    router.push(pathname, { scroll: false });
  }

  const categoryEntries = Object.entries(counts.categories);
  const collectionEntries = Object.entries(counts.collections);
  const hasActive =
    filters.categories.length > 0 ||
    filters.collections.length > 0 ||
    filters.colors.length > 0 ||
    filters.sizes.length > 0 ||
    filters.maxPrice < PRICE_CEIL ||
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
        defaultValue={["category", "collection", "price", "colour", "size", "availability"]}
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
                    <li key={slug} className="-mx-1 flex items-center gap-2.5 rounded-sm px-1 py-0.5 transition-colors duration-200 hover:bg-parchment/70">
                      <Checkbox
                        id={id}
                        checked={checked}
                        onCheckedChange={() =>
                          toggleValue(filters.categories, slug, FILTER_PARAMS.categories)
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
                    <li key={slug} className="-mx-1 flex items-center gap-2.5 rounded-sm px-1 py-0.5 transition-colors duration-200 hover:bg-parchment/70">
                      <Checkbox
                        id={id}
                        checked={checked}
                        onCheckedChange={() =>
                          toggleValue(filters.collections, slug, FILTER_PARAMS.collections)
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

        <AccordionItem value="price" className="border-ink/10">
          <AccordionTrigger className="text-sm font-semibold tracking-wide text-ink uppercase">
            Price
          </AccordionTrigger>
          <AccordionContent>
            <div className="px-1 pt-3">
              <Slider
                aria-label="Maximum price"
                min={40}
                max={PRICE_CEIL}
                step={10}
                value={[priceDraft]}
                onValueChange={(value) => {
                  const next = Array.isArray(value) ? (value[0] ?? PRICE_CEIL) : value;
                  setPriceDraft(next);
                  commitPrice(next);
                }}
              />
              <div className="mt-3 flex items-center justify-between text-sm">
                <span className="text-clay">{formatPrice(40)}</span>
                <span className="font-semibold text-ink">
                  Up to {formatPrice(priceDraft)}
                  {priceDraft >= PRICE_CEIL ? "+" : ""}
                </span>
              </div>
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
                        toggleValue(filters.colors, colour.name, FILTER_PARAMS.colors)
                      }
                      className={`inline-flex items-center gap-2 border px-3 py-1.5 text-xs font-medium transition-all duration-200 hover:-translate-y-px active:translate-y-0 active:scale-95 ${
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
                        toggleValue(filters.sizes, size, FILTER_PARAMS.sizes)
                      }
                      className={`min-w-10 border px-2.5 py-1.5 text-xs font-semibold transition-all duration-200 hover:-translate-y-px active:translate-y-0 active:scale-95 ${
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
                    setFlag(FILTER_PARAMS.inStockOnly, checked)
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
                    setFlag(FILTER_PARAMS.onSale, checked)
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
