"use client";

import { useEffect, useState } from "react";

import { ArrowUp } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";

import { usePathname } from "next/navigation";
import { useStore } from "@/lib/store/use-store";
import { cn } from "@/lib/utils";

export function ScrollToTop() {
  const cartOpen = useStore((s) => s.cartOpen);
  const pathname = usePathname();
  // On /cart the sticky mobile checkout bar sits above the bottom nav,
  // so the button rides higher there to stay clear of it.
  const onCart = pathname === "/cart";
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const onScroll = () => setVisible(window.scrollY > 600);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <AnimatePresence>
      {visible && !cartOpen ? (
        <motion.button
          type="button"
          initial={{ opacity: 0, scale: 0.8, y: 10 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.8, y: 10 }}
          transition={{ duration: 0.2 }}
          onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
          aria-label="Scroll to top"
          className={cn(
            "fixed right-6 bottom-[calc(6rem+env(safe-area-inset-bottom))] z-40 flex size-11 items-center justify-center rounded-full bg-ink text-ivory shadow-lg transition-colors hover:bg-bronze-deep lg:bottom-6",
            onCart &&
              "bottom-[calc(11rem+env(safe-area-inset-bottom))] lg:bottom-6",
          )}
        >
          <ArrowUp size={19} strokeWidth={1.8} />
        </motion.button>
      ) : null}
    </AnimatePresence>
  );
}

export default ScrollToTop;
