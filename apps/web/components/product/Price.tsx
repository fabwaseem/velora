import { formatPrice } from "@/lib/format";
import { cn } from "@/lib/utils";

export interface PriceProps {
  price: number;
  compareAtPrice?: number;
  className?: string;
  size?: "sm" | "md" | "lg";
}

const SIZE_CLASSES: Record<NonNullable<PriceProps["size"]>, string> = {
  sm: "text-sm",
  md: "text-base",
  lg: "text-xl",
};

export function Price({ price, compareAtPrice, className, size = "md" }: PriceProps) {
  const onSale = compareAtPrice !== undefined && compareAtPrice > price;
  const discount = onSale
    ? Math.round((1 - price / compareAtPrice) * 100)
    : 0;

  if (!onSale) {
    return (
      <span
        className={cn("font-semibold text-ink", SIZE_CLASSES[size], className)}
      >
        {formatPrice(price)}
      </span>
    );
  }

  return (
    <span
      className={cn(
        "inline-flex flex-wrap items-center gap-2",
        SIZE_CLASSES[size],
        className,
      )}
    >
      <span className="font-semibold text-oxblood">{formatPrice(price)}</span>
      <span className="font-normal text-clay line-through">
        {formatPrice(compareAtPrice)}
      </span>
      <span className="bg-oxblood px-1.5 py-0.5 text-[10px] font-bold tracking-[0.08em] text-ivory">
        -{discount}%
      </span>
    </span>
  );
}

export default Price;
