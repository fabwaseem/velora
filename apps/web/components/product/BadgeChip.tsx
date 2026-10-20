import type { BadgeKind } from "@/lib/data/types";
import { cn } from "@/lib/utils";

export interface BadgeChipProps {
  badge: BadgeKind;
  className?: string;
}

const BADGE_STYLES: Partial<
  Record<BadgeKind, { label: string; className: string }>
> = {
  new: { label: "New In", className: "bg-ink text-ivory" },
  bestseller: { label: "Bestseller", className: "bg-bronze text-ivory" },
  limited: { label: "Limited", className: "bg-bronze-deep text-ivory" },
  "back-in-stock": {
    label: "Back in Stock",
    className: "border border-ink/20 bg-cream text-ink",
  },
};

export function BadgeChip({ badge, className }: BadgeChipProps) {
  const style = BADGE_STYLES[badge] ?? {
    label: String(badge),
    className: "bg-ink text-ivory",
  };

  return (
    <span
      className={cn(
        "inline-block px-2 py-1 text-[10px] font-semibold tracking-[0.18em] uppercase",
        style.className,
        className,
      )}
    >
      {style.label}
    </span>
  );
}

export default BadgeChip;
