"use client";

import type { ReactNode } from "react";
import { SlidersHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";

export interface MobileFilterSheetProps {
  children: ReactNode;
  resultCount?: number;
}

export function MobileFilterSheet({ children, resultCount }: MobileFilterSheetProps) {
  return (
    <Sheet>
      <SheetTrigger
        render={
          <Button
            type="button"
            variant="outline"
            className="h-10 rounded-none border-ink/20 bg-cream px-4 text-sm font-semibold text-ink lg:hidden"
          />
        }
      >
        <SlidersHorizontal className="size-4" aria-hidden="true" />
        Filters
        {typeof resultCount === "number" ? (
          <span className="text-clay">({resultCount})</span>
        ) : null}
      </SheetTrigger>
      <SheetContent
        side="left"
        className="w-[86vw] max-w-sm overflow-y-auto rounded-none bg-ivory p-5"
      >
        <SheetHeader className="p-0 pb-2">
          <SheetTitle className="font-display text-xl">Refine</SheetTitle>
          <SheetDescription>
            Narrow the catalogue by category, colour, size and price.
          </SheetDescription>
        </SheetHeader>
        {children}
      </SheetContent>
    </Sheet>
  );
}
