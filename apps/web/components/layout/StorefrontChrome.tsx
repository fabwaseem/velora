"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

/**
 * Storefront chrome (header, footer, drawers) must not render inside the
 * /admin area, which has its own shell. Rendered by the root layout.
 *
 * Checkout is distraction-free: pass `checkoutFallback` to swap the
 * wrapped chrome for a minimal alternative on /checkout (used for the
 * header), or `hideOnCheckout` to render nothing there (footer/drawers).
 */
export function StorefrontChrome({
  children,
  checkoutFallback,
  hideOnCheckout = false,
}: {
  children: ReactNode;
  checkoutFallback?: ReactNode;
  hideOnCheckout?: boolean;
}) {
  const pathname = usePathname();
  if (pathname?.startsWith("/admin")) return null;
  if (pathname?.startsWith("/checkout")) {
    if (checkoutFallback !== undefined) return <>{checkoutFallback}</>;
    if (hideOnCheckout) return null;
  }
  return <>{children}</>;
}
