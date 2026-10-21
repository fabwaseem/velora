/**
 * Incremental product rating aggregate math, shared by the create path
 * (verified reviews are APPROVED immediately) and applyApproval
 * (PENDING reviews are folded in when moderation approves them).
 *
 *   newCount = count + 1
 *   newAvg   = (avg * count + rating) / newCount
 */
export function nextAggregate(
  currentAvg: number,
  currentCount: number,
  rating: number,
): { ratingAvg: number; ratingCount: number } {
  const ratingCount = currentCount + 1;
  const ratingAvg = (currentAvg * currentCount + rating) / ratingCount;
  return { ratingAvg, ratingCount };
}

/** Empty {1..5} distribution with counts filled from groupBy rows. */
export function buildDistribution(
  rows: { rating: number; count: number }[],
): Record<1 | 2 | 3 | 4 | 5, number> {
  const distribution: Record<1 | 2 | 3 | 4 | 5, number> = {
    1: 0,
    2: 0,
    3: 0,
    4: 0,
    5: 0,
  };
  for (const row of rows) {
    if (row.rating >= 1 && row.rating <= 5) {
      distribution[row.rating as 1 | 2 | 3 | 4 | 5] = row.count;
    }
  }
  return distribution;
}
