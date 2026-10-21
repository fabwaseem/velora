"use client";

import Image from "next/image";
import Link from "next/link";
import { Check, Minus, Plus, ShieldCheck, ShoppingBag, Trash2, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";

import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetTitle,
} from "@/components/ui/sheet";
import { formatPrice } from "@/lib/format";
import { useMounted } from "@/lib/hooks/use-mounted";
import { FREE_SHIPPING_THRESHOLD } from "@/lib/services/checkout";
import { cartCount, cartSubtotal, useStore } from "@/lib/store/use-store";

export function CartDrawer() {
  const cart = useStore((s) => s.cart);
  const cartOpen = useStore((s) => s.cartOpen);
  const setCartOpen = useStore((s) => s.setCartOpen);
  const updateQty = useStore((s) => s.updateQty);
  const removeLine = useStore((s) => s.removeLine);

  const mounted = useMounted();
  const count = mounted ? cartCount(cart) : 0;
  const subtotal = mounted ? cartSubtotal(cart) : 0;
  const remaining = FREE_SHIPPING_THRESHOLD - subtotal;
  const progress = Math.min(100, (subtotal / FREE_SHIPPING_THRESHOLD) * 100);

  return (
    <Sheet open={cartOpen} onOpenChange={setCartOpen}>
      <SheetContent
        side="right"
        showCloseButton={false}
        className="w-full max-w-md gap-0 bg-cream p-0 sm:max-w-md"
        aria-label="Shopping bag"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-ink/10 px-5 py-4">
          <SheetTitle className="font-display text-xl font-medium text-ink">
            Your Bag ({count})
          </SheetTitle>
          <SheetClose
            aria-label="Close bag"
            className="p-2 text-ink transition-colors hover:text-bronze-deep"
          >
            <X size={20} strokeWidth={1.8} />
          </SheetClose>
        </div>

        {cart.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 px-8 py-16 text-center">
            <ShoppingBag size={44} strokeWidth={1.2} className="text-taupe" />
            <p className="font-display text-2xl text-ink">Your bag is empty</p>
            <p className="text-sm text-clay">
              Considered pieces, waiting to be kept. Start with the new
              arrivals.
            </p>
            <Link
              href="/shop"
              onClick={() => setCartOpen(false)}
              className="mt-3 bg-ink px-8 py-3.5 text-xs font-semibold tracking-[0.2em] text-ivory uppercase transition-colors hover:bg-bronze-deep"
            >
              Start shopping
            </Link>
          </div>
        ) : (
          <>
            {/* Free shipping progress */}
            <div className="border-b border-ink/10 px-5 py-4">
              {remaining > 0 ? (
                <p className="text-sm text-ink">
                  You&rsquo;re{" "}
                  <span className="font-semibold text-bronze-deep">
                    {formatPrice(remaining)}
                  </span>{" "}
                  away from complimentary shipping
                </p>
              ) : (
                <p className="flex items-center gap-2 text-sm font-semibold text-ink">
                  <Check size={16} className="text-bronze" />
                  Complimentary shipping unlocked
                </p>
              )}
              <div
                className="mt-3 h-1.5 w-full bg-linen"
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={FREE_SHIPPING_THRESHOLD}
                aria-valuenow={Math.min(subtotal, FREE_SHIPPING_THRESHOLD)}
                aria-label="Progress toward complimentary shipping"
              >
                <div
                  className="h-full bg-bronze transition-all duration-700 ease-out"
                  style={{ width: `${progress}%` }}
                />
              </div>
            </div>

            {/* Lines */}
            <ul className="flex-1 divide-y divide-ink/10 overflow-y-auto px-5">
              <AnimatePresence initial={false}>
              {cart.map((line) => (
                <motion.li
                  key={line.key}
                  layout
                  initial={{ opacity: 0, x: 32 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{
                    opacity: 0,
                    x: 32,
                    height: 0,
                    paddingTop: 0,
                    paddingBottom: 0,
                    transition: { duration: 0.28, ease: [0.22, 1, 0.36, 1] },
                  }}
                  transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
                  className="flex gap-4 overflow-hidden py-4"
                >
                  <div className="relative h-[100px] w-20 shrink-0 overflow-hidden bg-linen">
                    {line.image ? (
                      <Image
                        src={line.image}
                        alt={line.name}
                        fill
                        sizes="80px"
                        className="object-cover"
                      />
                    ) : null}
                  </div>
                  <div className="flex min-w-0 flex-1 flex-col">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate font-display text-base leading-snug text-ink">
                          {line.name}
                        </p>
                        <p className="mt-0.5 text-[11px] font-semibold tracking-[0.18em] text-clay uppercase">
                          {line.brandLine}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeLine(line.key)}
                        aria-label={`Remove ${line.name} from bag`}
                        className="p-1 text-clay transition-colors hover:text-oxblood"
                      >
                        <Trash2 size={16} strokeWidth={1.8} />
                      </button>
                    </div>
                    <p className="mt-1 text-xs text-clay">
                      Size {line.size} · {line.color}
                    </p>
                    <div className="mt-auto flex items-center justify-between pt-2">
                      <div className="flex items-center border border-ink/15">
                        <button
                          type="button"
                          onClick={() => updateQty(line.key, line.qty - 1)}
                          disabled={line.qty <= 1}
                          aria-label={`Decrease quantity of ${line.name}`}
                          className="flex size-8 items-center justify-center text-ink transition-colors hover:bg-parchment disabled:opacity-40"
                        >
                          <Minus size={14} />
                        </button>
                        <motion.span
                          key={line.qty}
                          initial={{ scale: 1.35 }}
                          animate={{ scale: 1 }}
                          transition={{ duration: 0.3, ease: "easeOut" }}
                          className="w-8 text-center text-sm font-semibold"
                          aria-label={`Quantity ${line.qty}`}
                        >
                          {line.qty}
                        </motion.span>
                        <button
                          type="button"
                          onClick={() => updateQty(line.key, line.qty + 1)}
                          aria-label={`Increase quantity of ${line.name}`}
                          className="flex size-8 items-center justify-center text-ink transition-colors hover:bg-parchment"
                        >
                          <Plus size={14} />
                        </button>
                      </div>
                      <p className="text-sm font-semibold text-ink">
                        {line.compareAtPrice !== undefined &&
                        line.compareAtPrice > line.price ? (
                          <>
                            <span className="mr-2 font-normal text-clay line-through">
                              {formatPrice(line.compareAtPrice * line.qty)}
                            </span>
                            <span className="text-oxblood">
                              {formatPrice(line.price * line.qty)}
                            </span>
                          </>
                        ) : (
                          formatPrice(line.price * line.qty)
                        )}
                      </p>
                    </div>
                  </div>
                </motion.li>
              ))}
              </AnimatePresence>
            </ul>

            {/* Footer */}
            <div className="border-t border-ink/10 px-5 py-5">
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold tracking-[0.14em] text-ink uppercase">
                  Subtotal
                </span>
                <span className="font-display text-xl font-semibold text-ink">
                  {formatPrice(subtotal)}
                </span>
              </div>
              <p className="mt-1 text-xs text-clay">
                Shipping and taxes calculated at checkout.
              </p>
              <Link
                href="/checkout"
                onClick={() => setCartOpen(false)}
                className="mt-4 block bg-ink py-3.5 text-center text-xs font-semibold tracking-[0.2em] text-ivory uppercase transition-all duration-300 hover:bg-bronze-deep active:scale-[0.99]"
              >
                Checkout
              </Link>
              <p className="mt-3 flex items-center justify-center gap-1.5 text-[11px] tracking-[0.08em] text-clay uppercase">
                <ShieldCheck size={14} className="text-bronze" />
                Complimentary returns · Secure checkout
              </p>
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}

export default CartDrawer;
