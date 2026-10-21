/**
 * Money helpers.
 *
 * Money is ALWAYS integer cents inside this package (and across the API
 * boundary). Dollars only exist at display/input edges — convert with
 * these helpers, never with ad-hoc `* 100` / `/ 100` math.
 */

/** Convert a dollar amount (e.g. 19.99) to integer cents (1999). Rounds to the nearest cent. */
export function dollarsToCents(n: number): number {
  return Math.round(n * 100);
}

/** Convert integer cents (e.g. 1999) back to dollars (19.99). */
export function centsToDollars(n: number): number {
  return n / 100;
}
