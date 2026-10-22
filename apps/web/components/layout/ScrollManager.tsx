"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";

/**
 * Every fresh navigation starts at the top of the page.
 *
 * Next's built-in scroll-to-top races with the global
 * `scroll-behavior: smooth` (globals.css) and with scroll anchoring while
 * images settle, which left pages landing slightly scrolled. An explicit
 * `behavior: "instant"` scroll on pathname change overrides the CSS
 * behaviour in every modern browser. Back/forward navigations are left
 * alone — the browser restores the previous position there, as users
 * expect — and hash navigations are left to the browser's anchor jump.
 */
export function ScrollManager() {
  const pathname = usePathname();
  const viaPopstate = useRef(false);

  useEffect(() => {
    const onPopstate = () => {
      viaPopstate.current = true;
    };
    window.addEventListener("popstate", onPopstate);
    return () => window.removeEventListener("popstate", onPopstate);
  }, []);

  useEffect(() => {
    if (viaPopstate.current) {
      viaPopstate.current = false;
      return;
    }
    if (window.location.hash) return;
    const toTop = () =>
      window.scrollTo({ top: 0, left: 0, behavior: "instant" as ScrollBehavior });
    toTop();
    // Once more after the entering page's first frame settles, in case
    // scroll anchoring nudged the position while content streamed in.
    const raf = requestAnimationFrame(toTop);
    return () => cancelAnimationFrame(raf);
  }, [pathname]);

  return null;
}
