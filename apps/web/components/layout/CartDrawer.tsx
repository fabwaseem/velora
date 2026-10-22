"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Bookmark, Minus, Plus, ShieldCheck, ShoppingBag, Tag, Trash2, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { toast } from "sonner";

import { FreeShippingProgress } from "@/components/cart/FreeShippingProgress";
import { SavedForLaterList } from "@/components/cart/SavedForLaterList";
import { Input } from "@/components/ui/input";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetTitle,
} from "@/components/ui/sheet";
import { formatPrice } from "@/lib/format";
import { useMounted } from "@/lib/hooks/use-mounted";
import { calcTotals, validatePromo } from "@/lib/services/checkout";
import { cartCount, cartSubtotal, useStore } from "@/lib/store/use-store";

export function CartDrawer() {
  const cart = useStore((s) => s.cart);
  const cartOpen = useStore((s) => s.cartOpen);
  const setCartOpen = useStore((s) => s.setCartOpen);
  const updateQty = useStore((s) => s.updateQty);
  const removeLine = useStore((s) => s.removeLine);
  const moveToSaved = useStore((s) => s.moveToSaved);
  // Promo lives in the shared store (same slice the cart page and
  // checkout read) — the drawer applies/removes it through setPromo.
  const promo = useStore((s) => s.promo);
  const setPromo = useStore((s) => s.setPromo);

  const [code, setCode] = useState("");
  const [promoError, setPromoError] = useState<string | null>(null);

  const mounted = useMounted();
  const count = mounted ? cartCount(cart) : 0;
  const subtotal = mounted ? cartSubtotal(cart) : 0;
  const discount = mounted ? calcTotals(subtotal, promo).discount : 0;

  function applyPromo() {
    const trimmed = code.trim();
    if (!trimmed) {
      setPromoError("Please enter a code first.");
      return;
    }
    const result = validatePromo(trimmed, subtotal);
    if (result.ok) {
      setPromo(result.promo);
      setPromoError(null);
      setCode("");
      toast.success(`Code ${result.promo.code} applied to your bag.`);
    } else {
      setPromoError(result.message);
    }
  }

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
          <div className="flex flex-1 flex-col items-center justify-center gap-3 overflow-y-auto px-8 py-16 text-center">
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
            <SavedForLaterList compact className="mt-10 w-full text-left" />
          </div>
        ) : (
          <>
            {/* Free shipping progress */}
            <FreeShippingProgress className="border-b border-ink/10 px-5 py-4" />

            {/* Lines + saved */}
            <div className="flex-1 overflow-y-auto pb-2">
            <ul className="divide-y divide-ink/10 px-5">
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
                      <span className="flex shrink-0 items-start gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            moveToSaved(line.key);
                            toast.success(`${line.name} saved for later.`);
                          }}
                          aria-label={`Save ${line.name} for later`}
                          className="p-3 text-clay transition-colors hover:text-bronze-deep"
                        >
                          <Bookmark size={16} strokeWidth={1.8} />
                        </button>
                        <button
                          type="button"
                          onClick={() => removeLine(line.key)}
                          aria-label={`Remove ${line.name} from bag`}
                          className="p-3 text-clay transition-colors hover:text-oxblood"
                        >
                          <Trash2 size={16} strokeWidth={1.8} />
                        </button>
                      </span>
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
                          className="flex size-11 items-center justify-center text-ink transition-colors hover:bg-parchment disabled:opacity-40"
                        >
                          <Minus size={14} />
                        </button>
                        <motion.span
                          key={line.qty}
                          initial={{ scale: 1.35 }}
                          animate={{ scale: 1 }}
                          transition={{ duration: 0.3, ease: "easeOut" }}
                          className="w-10 text-center text-sm font-semibold"
                          aria-label={`Quantity ${line.qty}`}
                        >
                          {line.qty}
                        </motion.span>
                        <button
                          type="button"
                          onClick={() => updateQty(line.key, line.qty + 1)}
                          aria-label={`Increase quantity of ${line.name}`}
                          className="flex size-11 items-center justify-center text-ink transition-colors hover:bg-parchment"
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
            <SavedForLaterList
              compact
              className="border-t border-ink/10 px-5 py-4"
            />
            </div>

            {/* Footer — bottom padding never drops below 20px but grows
                to clear the iPhone gesture bar (pb-safe alone would
                replace the padding with the raw inset, so use max()). */}
            <div className="border-t border-ink/10 px-5 pt-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
              {promo ? (
                <div className="mb-4 flex items-center justify-between border border-bronze/40 bg-bronze-soft/25 px-3 py-2.5">
                  <span className="inline-flex items-center gap-2 text-sm font-semibold text-ink">
                    <Tag className="size-4 text-bronze-deep" /> {promo.code}
                    {discount > 0 && (
                      <span className="font-normal text-clay">
                        −{formatPrice(discount)}
                      </span>
                    )}
                  </span>
                  <button
                    type="button"
                    aria-label="Remove promo code"
                    onClick={() => setPromo(null)}
                    className="-m-2 p-2 text-clay transition-colors hover:text-oxblood"
                  >
                    <X className="size-4" />
                  </button>
                </div>
              ) : (
                <div className="mb-4">
                  <div className="flex gap-2">
                    <Input
                      value={code}
                      onChange={(e) => {
                        setCode(e.target.value);
                        setPromoError(null);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") applyPromo();
                      }}
                      placeholder="Promo code"
                      className="h-10 rounded-none bg-ivory"
                      aria-label="Promo code"
                    />
                    <button
                      type="button"
                      onClick={applyPromo}
                      className="h-10 shrink-0 bg-ink px-4 text-xs font-semibold tracking-[0.14em] text-ivory uppercase transition-colors hover:bg-bronze-deep"
                    >
                      Apply
                    </button>
                  </div>
                  {promoError && (
                    <p className="mt-2 text-xs text-oxblood">{promoError}</p>
                  )}
                </div>
              )}
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold tracking-[0.14em] text-ink uppercase">
                  Subtotal
                </span>
                <span className="font-display text-xl font-semibold text-ink">
                  {formatPrice(subtotal)}
                </span>
              </div>
              {discount > 0 && (
                <div className="mt-1.5 flex items-center justify-between">
                  <span className="text-sm text-clay">
                    Discount{promo ? ` (${promo.code})` : ""}
                  </span>
                  <span className="text-sm font-semibold text-bronze-deep">
                    −{formatPrice(discount)}
                  </span>
                </div>
              )}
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
