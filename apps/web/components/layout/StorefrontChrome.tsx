"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

/**
 * Storefront chrome (header, footer, drawers) must not render inside the
 * /admin area, which has its own shell. Rendered by the root layout.
 */
export function StorefrontChrome({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  if (pathname?.startsWith("/admin")) return null;
  return <>{children}</>;
}
