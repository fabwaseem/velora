/**
 * Delivery-window estimation from a shipping method's ETA text.
 * Extracted from the product page's DeliveryInfo (Phase 2) so checkout
 * shows exactly the same estimate wording for the same method.
 */

const DAY_MS = 24 * 60 * 60 * 1000;

const dateFmt = new Intl.DateTimeFormat("en-GB", {
  weekday: "short",
  day: "numeric",
  month: "short",
});

/** Parse a day range out of an ETA text ("3–5 business days",
 *  "5-7 working days", "2 days"). Returns null when the text holds
 *  no numbers — the caller then shows the text verbatim. */
export function parseEtaDays(etaText: string): { min: number; max: number } | null {
  const range = etaText.match(/(\d+)\s*[–—-]\s*(\d+)/);
  if (range) {
    const min = Number(range[1]);
    const max = Number(range[2]);
    if (Number.isFinite(min) && Number.isFinite(max) && max >= min) {
      return { min, max };
    }
  }
  const single = etaText.match(/(\d+)/);
  if (single) {
    const days = Number(single[1]);
    if (Number.isFinite(days) && days > 0) return { min: days, max: days };
  }
  return null;
}

/** "Tue 28 Oct – Thu 30 Oct" style window for an ETA text, or null when
 *  the text carries no parseable day count. */
export function estimateDeliveryWindow(etaText: string): string | null {
  const days = parseEtaDays(etaText);
  if (!days) return null;
  const now = Date.now();
  const from = dateFmt.format(new Date(now + days.min * DAY_MS));
  const to = dateFmt.format(new Date(now + days.max * DAY_MS));
  return days.min === days.max ? to : `${from} – ${to}`;
}
