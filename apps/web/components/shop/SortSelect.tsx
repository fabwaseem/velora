"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { SortKey } from "@/lib/shop/filter";

export const SORT_OPTIONS: { value: SortKey; label: string }[] = [
  { value: "featured", label: "Featured" },
  { value: "newest", label: "Newest" },
  { value: "price-asc", label: "Price: Low to High" },
  { value: "price-desc", label: "Price: High to Low" },
  { value: "rating", label: "Top Rated" },
];

export interface SortSelectProps {
  sort: SortKey;
}

export function SortSelect({ sort }: SortSelectProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  function onValueChange(value: string | null) {
    if (!value) return;
    const params = new URLSearchParams(searchParams.toString());
    if (value === "featured") params.delete("sort");
    else params.set("sort", value);
    const qs = params.toString();
    router.push(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }

  return (
    <div className="flex items-center gap-3">
      <Label htmlFor="sort-select" className="hidden text-sm text-clay sm:block">
        Sort by
      </Label>
      <Select value={sort} onValueChange={onValueChange}>
        <SelectTrigger
          id="sort-select"
          aria-label="Sort products"
          className="h-10 w-48 rounded-none border-ink/20 bg-cream transition-all duration-300 hover:border-bronze data-[popup-open]:border-bronze-deep [&_svg]:transition-transform [&_svg]:duration-300 [&[data-popup-open]_svg]:rotate-180"
        >
          <SelectValue placeholder="Featured" />
        </SelectTrigger>
        <SelectContent className="rounded-none">
          {SORT_OPTIONS.map((option) => (
            <SelectItem key={option.value} value={option.value}>
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
