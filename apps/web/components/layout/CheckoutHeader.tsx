"use client";

import Link from "next/link";
import { ArrowLeft, Lock } from "lucide-react";

/**
 * Distraction-free checkout header: just the wordmark, a secure-checkout
 * note and a way back to the bag. Rendered instead of the full storefront
 * header on /checkout (see StorefrontChrome).
 */
export function CheckoutHeader({ storeName }: { storeName?: string }) {
  return (
    <header className="border-b border-ink/10 bg-ivory">
      <div className="mx-auto flex w-full max-w-7xl items-center justify-between gap-4 px-4 py-4 sm:px-6 lg:px-8">
        <Link
          href="/"
          className="font-display text-2xl font-semibold tracking-[0.08em] text-ink"
        >
          {storeName || "VELORA"}
        </Link>
        <p className="flex items-center gap-1.5 text-[11px] font-semibold tracking-[0.14em] text-clay uppercase">
          <Lock className="size-3.5 text-bronze-deep" />
          Secure checkout
        </p>
        <Link
          href="/cart"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink underline-offset-4 transition-colors hover:text-bronze-deep hover:underline"
        >
          <ArrowLeft className="size-4" /> Back to bag
        </Link>
      </div>
    </header>
  );
}

export default CheckoutHeader;
