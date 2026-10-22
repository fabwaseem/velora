"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, Ruler } from "lucide-react";
import type { Product } from "@/lib/data/types";
import { formatPrice } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

interface SizeGuideRow {
  size: string;
  us: string;
  uk: string;
  /** Chest range in inches: [low, high]. */
  chestIn: [number, number];
}

const SIZE_GUIDE_ROWS: SizeGuideRow[] = [
  { size: "XS", us: "4", uk: "8", chestIn: [31, 32] },
  { size: "S", us: "6", uk: "10", chestIn: [33, 34] },
  { size: "M", us: "8", uk: "12", chestIn: [35, 36] },
  { size: "L", us: "10", uk: "14", chestIn: [37, 39] },
  { size: "XL", us: "12", uk: "16", chestIn: [40, 42] },
];

const MEASURE_STEPS: { title: string; text: string }[] = [
  {
    title: "Chest",
    text: "Measure under the arms around the fullest part, keeping the tape flat.",
  },
  {
    title: "Waist",
    text: "Measure around the natural waistline, leaving two fingers of ease.",
  },
  {
    title: "Sleeve",
    text: "Measure from the shoulder point to the cuff with the arm relaxed.",
  },
];

type Unit = "in" | "cm";

function chestLabel(row: SizeGuideRow, unit: Unit): string {
  const [low, high] = row.chestIn;
  return unit === "in"
    ? `${low}–${high}"`
    : `${Math.round(low * 2.54)}–${Math.round(high * 2.54)} cm`;
}

export interface SizeGuideProps {
  /** The shopper's currently selected size, highlighted in the table. */
  selectedSize?: string | null;
  /** Up to three pieces shown in the "Complete your fit" strip. */
  previews?: Product[];
}

/**
 * Size guide dialog: a fit meter, an inches/CM toggle over the chest
 * column, the shopper's selected size highlighted, how-to-measure
 * steps, and a small cross-sell strip. The trigger is the ghost
 * "Size guide" button that sits beside the Size legend in BuyPanel.
 */
export function SizeGuide({ selectedSize, previews = [] }: SizeGuideProps) {
  const [unit, setUnit] = useState<Unit>("in");

  return (
    <Dialog>
      <DialogTrigger
        render={
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="rounded-none text-clay hover:text-ink"
          />
        }
      >
        <Ruler className="size-4" aria-hidden="true" />
        Size guide
      </DialogTrigger>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-none sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="font-display text-xl">Size guide</DialogTitle>
          <DialogDescription>
            Measured in inches at the chest. Between sizes? We recommend
            sizing up for tailored pieces.
          </DialogDescription>
        </DialogHeader>

        {/* Fit meter — this line is cut true to size. */}
        <div>
          <div
            className="flex gap-1"
            role="img"
            aria-label="Fit: true to size"
          >
            <span className="h-1.5 flex-1 bg-linen" aria-hidden="true" />
            <span className="h-1.5 flex-1 bg-bronze" aria-hidden="true" />
            <span className="h-1.5 flex-1 bg-linen" aria-hidden="true" />
          </div>
          <div className="mt-2 grid grid-cols-3 text-[11px] font-semibold tracking-[0.14em] uppercase">
            <span className="text-clay">Slim</span>
            <span className="text-center text-bronze-deep">True to size</span>
            <span className="text-right text-clay">Relaxed</span>
          </div>
          <p className="mt-2 text-sm text-clay">
            Between sizes? We recommend sizing up for tailored pieces.
          </p>
        </div>

        <div>
          <div className="mb-1 flex items-center justify-between gap-3">
            <h3 className="text-xs font-semibold tracking-[0.18em] text-ink uppercase">
              Measurements
            </h3>
            <div
              className="inline-flex border border-ink/15"
              role="group"
              aria-label="Measurement units"
            >
              {(
                [
                  { value: "in", label: "Inches" },
                  { value: "cm", label: "CM" },
                ] as const
              ).map((option) => (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={unit === option.value}
                  onClick={() => setUnit(option.value)}
                  className={cn(
                    "h-9 px-3.5 text-xs font-semibold tracking-wide uppercase transition-colors",
                    unit === option.value
                      ? "bg-ink text-ivory"
                      : "text-clay hover:text-ink",
                  )}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-ink/10 text-left text-xs tracking-wide text-clay uppercase">
                <th scope="col" className="py-2 pr-3 font-semibold">
                  Size
                </th>
                <th scope="col" className="py-2 pr-3 font-semibold">
                  US
                </th>
                <th scope="col" className="py-2 pr-3 font-semibold">
                  UK
                </th>
                <th scope="col" className="py-2 font-semibold">
                  EU / Chest — {unit === "in" ? "in" : "cm"}
                </th>
              </tr>
            </thead>
            <tbody>
              {SIZE_GUIDE_ROWS.map((row, index) => {
                const isSelected = row.size === selectedSize;
                return (
                  <tr
                    key={row.size}
                    className={cn(
                      "border-b border-ink/5",
                      isSelected
                        ? "bg-bronze/10"
                        : index % 2 === 1
                          ? "bg-parchment/60"
                          : undefined,
                    )}
                  >
                    <th
                      scope="row"
                      className="py-2.5 pr-3 text-left font-semibold"
                    >
                      <span className="flex items-center gap-2">
                        {row.size}
                        {isSelected ? (
                          <span className="bg-bronze px-1.5 py-0.5 text-[10px] font-semibold tracking-[0.12em] text-ivory uppercase">
                            Your size
                          </span>
                        ) : null}
                      </span>
                    </th>
                    <td className="py-2.5 pr-3">{row.us}</td>
                    <td className="py-2.5 pr-3">{row.uk}</td>
                    <td className="py-2.5">{chestLabel(row, unit)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div>
          <h3 className="text-xs font-semibold tracking-[0.18em] text-ink uppercase">
            How to measure
          </h3>
          <ol className="mt-3 space-y-3">
            {MEASURE_STEPS.map((step, index) => (
              <li key={step.title} className="flex gap-3">
                <span
                  aria-hidden="true"
                  className="flex size-6 shrink-0 items-center justify-center rounded-full bg-bronze text-xs font-semibold text-ivory"
                >
                  {index + 1}
                </span>
                <p className="text-sm leading-relaxed text-clay">
                  <span className="font-semibold text-ink">
                    {step.title} —{" "}
                  </span>
                  {step.text.charAt(0).toLowerCase() + step.text.slice(1)}
                </p>
              </li>
            ))}
          </ol>
        </div>

        {previews.length > 0 ? (
          <div>
            <h3 className="text-xs font-semibold tracking-[0.18em] text-ink uppercase">
              Complete your fit
            </h3>
            <ul className="mt-2 divide-y divide-ink/5 border-y border-ink/10">
              {previews.map((piece) => (
                <li key={piece.slug}>
                  <Link
                    href={`/product/${piece.slug}`}
                    className="group flex items-center gap-3 py-2.5"
                  >
                    {piece.images[0] ? (
                      <span className="relative size-14 shrink-0 overflow-hidden bg-linen">
                        <Image
                          src={piece.images[0].src}
                          alt=""
                          fill
                          sizes="56px"
                          className="object-cover"
                        />
                      </span>
                    ) : null}
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold text-ink">
                        {piece.name}
                      </span>
                      <span className="block text-sm text-clay">
                        {formatPrice(piece.price)}
                      </span>
                    </span>
                    <ArrowUpRight
                      className="size-4 shrink-0 text-clay transition-colors group-hover:text-bronze-deep"
                      aria-hidden="true"
                    />
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
