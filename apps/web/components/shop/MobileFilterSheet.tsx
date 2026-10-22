"use client";

import { useMemo, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Check, SlidersHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import {
  FilterPanel,
  filtersToSearchParams,
  resetDraftFilters,
  type FilterPanelProps,
} from "@/components/shop/FilterPanel";
import { SORT_OPTIONS } from "@/components/shop/SortSelect";
import {
  applyFilters,
  countActiveFilters,
  type FilterIndexEntry,
  type ShopFilters,
} from "@/lib/shop/filter";
import { cn } from "@/lib/utils";

export interface MobileFilterSheetProps
  extends Omit<FilterPanelProps, "filters" | "onFiltersChange"> {
  /** The currently applied filters (from the URL) — the open snapshot. */
  filters: ShopFilters;
  /**
   * Lightweight projection of the catalogue (or category subset) the
   * page filters over. The draft's live result count is computed from
   * it locally with the same applyFilters the page uses — no fetch.
   */
  countIndex: FilterIndexEntry[];
}

/**
 * Mobile filter + sort, as a bottom sheet with draft semantics: opening
 * snapshots the applied filters, edits touch only the draft, the sticky
 * footer counts the draft's results live, Apply commits everything
 * (sort included) to the URL in a single navigation, and closing via
 * X / backdrop discards the draft.
 */
export function MobileFilterSheet({
  filters,
  countIndex,
  lockCategory = false,
  ...panelProps
}: MobileFilterSheetProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<ShopFilters>(filters);

  const draftCount = useMemo(
    () => applyFilters(countIndex, draft).length,
    [countIndex, draft],
  );
  // The locked category on category pages is the page itself, not a
  // shopper-chosen filter — it never counts toward the badge.
  const activeCount = countActiveFilters(
    lockCategory ? { ...filters, categories: [] } : filters,
  );

  function handleOpenChange(nextOpen: boolean) {
    if (nextOpen) setDraft(filters);
    setOpen(nextOpen);
  }

  function apply() {
    const params = filtersToSearchParams(
      draft,
      new URLSearchParams(searchParams.toString()),
    );
    const qs = params.toString();
    router.push(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    setOpen(false);
  }

  return (
    <Sheet open={open} onOpenChange={handleOpenChange}>
      <SheetTrigger
        render={
          <Button
            type="button"
            variant="outline"
            className="h-11 rounded-none border-ink/20 bg-cream px-4 text-sm font-semibold text-ink lg:hidden"
          />
        }
      >
        <SlidersHorizontal className="size-4" aria-hidden="true" />
        Filters
        {activeCount > 0 ? (
          <span className="flex size-5 items-center justify-center rounded-full bg-bronze-deep text-[11px] font-bold text-ivory">
            {activeCount}
          </span>
        ) : null}
      </SheetTrigger>
      <SheetContent
        side="bottom"
        aria-label="Filters and sort"
        className="max-h-[88dvh] gap-0 rounded-none bg-ivory p-0"
      >
        <SheetHeader className="shrink-0 px-5 pt-5 pb-2 text-left">
          <SheetTitle className="font-display text-xl">Refine</SheetTitle>
          <SheetDescription>
            Sort, then narrow the catalogue — nothing applies until you tap
            Show results.
          </SheetDescription>
        </SheetHeader>

        <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-5">
          <div className="border-b border-ink/10 pb-2">
            <h3 className="pt-2 pb-1 text-sm font-semibold tracking-wide text-ink uppercase">
              Sort by
            </h3>
            <div role="radiogroup" aria-label="Sort products">
              {SORT_OPTIONS.map((option) => {
                const active = draft.sort === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => setDraft({ ...draft, sort: option.value })}
                    className={cn(
                      "flex h-11 w-full items-center justify-between text-left text-sm transition-colors",
                      active
                        ? "font-semibold text-ink"
                        : "text-clay hover:text-ink",
                    )}
                  >
                    {option.label}
                    {active ? (
                      <Check
                        className="size-4 text-bronze-deep"
                        aria-hidden="true"
                      />
                    ) : null}
                  </button>
                );
              })}
            </div>
          </div>

          <FilterPanel
            {...panelProps}
            filters={draft}
            onFiltersChange={setDraft}
            lockCategory={lockCategory}
          />
        </div>

        <div className="flex shrink-0 items-center gap-3 border-t border-ink/10 bg-ivory px-5 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <Button
            type="button"
            variant="outline"
            onClick={() => setDraft(resetDraftFilters(draft))}
            className="h-11 rounded-none border-ink/20 px-5 text-sm font-semibold text-ink"
          >
            Reset
          </Button>
          <Button
            type="button"
            onClick={apply}
            className="h-11 flex-1 rounded-none bg-ink text-sm font-semibold text-ivory hover:bg-ink-2"
          >
            Show {draftCount} {draftCount === 1 ? "piece" : "pieces"}
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}
