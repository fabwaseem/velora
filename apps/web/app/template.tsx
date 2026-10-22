"use client";

import { usePathname } from "next/navigation";
import { motion, useReducedMotion } from "motion/react";
import type { ReactNode } from "react";

/**
 * Subtle storefront route transition (fade + small rise).
 *
 * Templates remount on every navigation, but everything stateful lives
 * in the root layout (header, drawers, search, toaster) or the zustand
 * store — page components remount per navigation by design, so the
 * animation costs nothing. Admin and checkout opt out entirely: they
 * render their children unwrapped, exactly as before.
 */
export default function Template({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const reduceMotion = useReducedMotion();

  if (pathname?.startsWith("/admin") || pathname?.startsWith("/checkout")) {
    return <>{children}</>;
  }

  return (
    <motion.div
      initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{
        duration: reduceMotion ? 0.15 : 0.45,
        ease: [0.22, 1, 0.36, 1],
      }}
    >
      {children}
    </motion.div>
  );
}
