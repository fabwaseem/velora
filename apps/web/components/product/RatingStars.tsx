import { Star } from "lucide-react";

import { cn } from "@/lib/utils";

export interface RatingStarsProps {
  rating: number;
  size?: number;
  className?: string;
  showValue?: boolean;
}

export function RatingStars({
  rating,
  size = 14,
  className,
  showValue = false,
}: RatingStarsProps) {
  const fullStars = Math.round(rating);

  return (
    <span
      className={cn("inline-flex items-center gap-1", className)}
      role="img"
      aria-label={`Rated ${rating} out of 5`}
    >
      <span className="inline-flex items-center gap-0.5" aria-hidden="true">
        {Array.from({ length: 5 }, (_, i) => {
          const filled = i < fullStars;
          return (
            <Star
              key={i}
              size={size}
              strokeWidth={1.5}
              className={
                filled ? "fill-bronze text-bronze" : "fill-transparent text-taupe"
              }
            />
          );
        })}
      </span>
      {showValue ? (
        <span className="text-xs font-medium text-clay">{rating.toFixed(1)}</span>
      ) : null}
    </span>
  );
}

export default RatingStars;
