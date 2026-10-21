"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { X } from "lucide-react";
import { PRICE_CEIL, PRICE_FLOOR, type ShopFilters } from "@/lib/shop/filter";
import { formatPrice } from "@/lib/format";
import { FILTER_PARAMS } from "./FilterPanel";

export interface ActiveFilterChipsProps {
  filters: ShopFilters;
  lockCategory?: boolean;
  labels?: Record<string, string>;
}

interface Chip {
  key: string;
  label: string;
  param: string;
  value?: string;
  clearParam?: boolean;
  /** Additional params removed together with `param` (e.g. legacy price). */
  alsoClear?: string[];
}

function formatRating(value: number): string {
  return Number.isInteger(value) ? `${value}.0` : String(value);
}

export function ActiveFilterChips({
  filters,
  lockCategory = false,
  labels = {},
}: ActiveFilterChipsProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const chips: Chip[] = [];

  if (!lockCategory) {
    for (const slug of filters.categories) {
      chips.push({
        key: `cat-${slug}`,
        label: labels[slug] ?? slug,
        param: FILTER_PARAMS.categories,
        value: slug,
      });
    }
  }
  for (const slug of filters.collections) {
    chips.push({
      key: `col-${slug}`,
      label: labels[slug] ?? slug,
      param: FILTER_PARAMS.collections,
      value: slug,
    });
  }
  for (const colour of filters.colors) {
    chips.push({
      key: `color-${colour}`,
      label: colour,
      param: FILTER_PARAMS.colors,
      value: colour,
    });
  }
  for (const size of filters.sizes) {
    chips.push({
      key: `size-${size}`,
      label: `Size ${size}`,
      param: FILTER_PARAMS.sizes,
      value: size,
    });
  }
  for (const brand of filters.brands) {
    chips.push({
      key: `brand-${brand}`,
      label: brand,
      param: FILTER_PARAMS.brands,
      value: brand,
    });
  }
  if (filters.minPrice > PRICE_FLOOR || filters.maxPrice < PRICE_CEIL) {
    const label =
      filters.minPrice > PRICE_FLOOR && filters.maxPrice < PRICE_CEIL
        ? `${formatPrice(filters.minPrice)} – ${formatPrice(filters.maxPrice)}`
        : filters.maxPrice < PRICE_CEIL
          ? `Under ${formatPrice(filters.maxPrice)}`
          : `Over ${formatPrice(filters.minPrice)}`;
    chips.push({
      key: "price",
      label,
      param: FILTER_PARAMS.maxPrice,
      clearParam: true,
      alsoClear: [FILTER_PARAMS.minPrice, FILTER_PARAMS.legacyMaxPrice],
    });
  }
  if (filters.minRating > 0) {
    chips.push({
      key: "rating",
      label: `${formatRating(filters.minRating)} & up`,
      param: FILTER_PARAMS.minRating,
      clearParam: true,
    });
  }
  if (filters.inStockOnly) {
    chips.push({
      key: "stock",
      label: "In stock",
      param: FILTER_PARAMS.inStockOnly,
      clearParam: true,
    });
  }
  if (filters.onSaleOnly) {
    chips.push({
      key: "sale",
      label: "On sale",
      param: FILTER_PARAMS.onSale,
      clearParam: true,
    });
  }

  if (chips.length === 0) return null;

  function remove(chip: Chip) {
    const params = new URLSearchParams(searchParams.toString());
    if (chip.clearParam || !chip.value) {
      params.delete(chip.param);
      for (const extra of chip.alsoClear ?? []) params.delete(extra);
    } else {
      const current = (params.get(chip.param) ?? "")
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean)
        .filter((item) => item !== chip.value);
      if (current.length > 0) params.set(chip.param, current.join(","));
      else params.delete(chip.param);
    }
    const qs = params.toString();
    router.push(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }

  return (
    <ul aria-label="Active filters" className="flex flex-wrap items-center gap-2">
      {chips.map((chip) => (
        <li key={chip.key}>
          <button
            type="button"
            onClick={() => remove(chip)}
            aria-label={`Remove filter ${chip.label}`}
            className="inline-flex items-center gap-1.5 border border-ink/15 bg-parchment px-3 py-1.5 text-xs font-medium text-ink transition-colors hover:border-ink/40"
          >
            {chip.label}
            <X className="size-3.5" aria-hidden="true" />
          </button>
        </li>
      ))}
    </ul>
  );
}
