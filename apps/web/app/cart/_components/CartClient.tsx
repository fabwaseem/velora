"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  Bookmark,
  Minus,
  Plus,
  RotateCcw,
  ShieldCheck,
  ShoppingBag,
  Tag,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { CartUpsells } from "@/components/cart/CartUpsells";
import { FreeShippingProgress } from "@/components/cart/FreeShippingProgress";
import { SavedForLaterList } from "@/components/cart/SavedForLaterList";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Price } from "@/components/product/Price";
import { formatPrice } from "@/lib/format";
import { useMounted } from "@/lib/hooks/use-mounted";
import { calcTotals, validatePromo } from "@/lib/services/checkout";
import { useStore } from "@/lib/store/use-store";

export function CartClient() {
  const mounted = useMounted();
  const cart = useStore((s) => s.cart);
  const savedForLater = useStore((s) => s.savedForLater);
  const promo = useStore((s) => s.promo);
  const setPromo = useStore((s) => s.setPromo);
  const updateQty = useStore((s) => s.updateQty);
  const removeLine = useStore((s) => s.removeLine);
  const moveToSaved = useStore((s) => s.moveToSaved);

  const [code, setCode] = useState("");
  const [promoError, setPromoError] = useState<string | null>(null);

  const subtotal = cart.reduce((sum, line) => sum + line.price * line.qty, 0);
  const totals = calcTotals(subtotal, promo);

  if (!mounted) {
    return (
      <div className="mx-auto w-full max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <Skeleton className="h-10 w-48" />
        <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_380px]">
          <div className="space-y-4">
            <Skeleton className="h-36 w-full" />
            <Skeleton className="h-36 w-full" />
          </div>
          <Skeleton className="h-72 w-full" />
        </div>
      </div>
    );
  }

  if (cart.length === 0 && savedForLater.length === 0) {
    return (
      <div className="mx-auto flex w-full max-w-7xl flex-col items-center px-4 py-24 text-center sm:px-6 lg:px-8">
        <span className="flex size-16 items-center justify-center rounded-full bg-parchment">
          <ShoppingBag className="size-7 text-clay" />
        </span>
        <h1 className="mt-6 font-display text-4xl text-ink">Your bag is empty</h1>
        <p className="mt-3 max-w-md text-clay">
          Beautiful things take a moment to find. Browse the permanent
          collection or catch the Atelier Event before it ends.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link
            href="/shop"
            className="inline-flex h-11 items-center gap-2 bg-ink px-6 text-sm font-semibold text-ivory transition-colors hover:bg-ink-2"
          >
            Shop the collection <ArrowRight className="size-4" />
          </Link>
          <Link
            href="/sale"
            className="inline-flex h-11 items-center gap-2 border border-ink/15 px-6 text-sm font-semibold text-ink transition-colors hover:bg-parchment"
          >
            Shop the sale
          </Link>
        </div>
      </div>
    );
  }

  if (cart.length === 0) {
    // Bag is empty but pieces are parked — they stay reachable (and out
    // of every total) until moved back.
    return (
      <div className="mx-auto w-full max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <p className="kicker text-bronze-deep">Your bag</p>
        <h1 className="mt-2 font-display text-4xl text-ink">
          Nothing in your bag — yet
        </h1>
        <p className="mt-3 max-w-md text-clay">
          Your bag is empty, but the pieces you set aside are waiting below.
        </p>
        <div className="mt-10 max-w-2xl border border-ink/10 bg-cream px-6 py-2">
          <SavedForLaterList />
        </div>
        <Link
          href="/shop"
          className="mt-8 inline-flex items-center gap-2 text-sm font-semibold text-ink underline-offset-4 hover:underline"
        >
          Continue shopping <ArrowRight className="size-4" />
        </Link>
      </div>
    );
  }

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
      toast.error(result.message);
    }
  }

  function handleRemove(key: string, name: string) {
    removeLine(key);
    toast.success(`${name} removed from your bag.`);
  }

  return (
    <div className="mx-auto w-full max-w-7xl px-4 pt-10 pb-[calc(9rem+env(safe-area-inset-bottom))] sm:px-6 lg:px-8 lg:pb-10">
      <p className="kicker text-bronze-deep">Your bag</p>
      <h1 className="mt-2 font-display text-4xl text-ink">
        {cart.length} {cart.length === 1 ? "piece" : "pieces"}, considered
      </h1>

      <div className="mt-10 grid gap-10 lg:grid-cols-[1fr_380px]">
        <div>
          <ul className="divide-y divide-ink/10 border-y border-ink/10">
            {cart.map((line) => (
              <li key={line.key} className="flex gap-4 py-5 sm:gap-6">
                <Link
                  href={`/product/${line.slug}`}
                  className="relative block h-20 w-16 shrink-0 overflow-hidden bg-parchment sm:h-[120px] sm:w-24"
                >
                  <Image
                    src={line.image}
                    alt={line.name}
                    fill
                    sizes="(max-width: 639px) 64px, 96px"
                    className="object-cover"
                  />
                </Link>
                <div className="flex min-w-0 flex-1 flex-col">
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0">
                      <p className="text-[11px] font-semibold tracking-[0.2em] text-clay uppercase">
                        {line.brandLine}
                      </p>
                      <Link
                        href={`/product/${line.slug}`}
                        className="mt-1 block font-display text-lg text-ink hover:underline"
                      >
                        {line.name}
                      </Link>
                      <p className="mt-1 text-sm text-clay">
                        Size {line.size} · {line.color}
                      </p>
                    </div>
                    <Price
                      price={line.price}
                      compareAtPrice={line.compareAtPrice}
                      className="shrink-0"
                    />
                  </div>
                  <div className="mt-auto flex flex-wrap items-center justify-between gap-x-4 gap-y-2 pt-4">
                    <div className="inline-flex items-center border border-ink/15">
                      <button
                        type="button"
                        aria-label="Decrease quantity"
                        disabled={line.qty <= 1}
                        onClick={() => updateQty(line.key, line.qty - 1)}
                        className="flex size-11 items-center justify-center text-ink transition-colors hover:bg-parchment disabled:opacity-40"
                      >
                        <Minus className="size-4" />
                      </button>
                      <span className="w-10 text-center text-sm font-semibold">
                        {line.qty}
                      </span>
                      <button
                        type="button"
                        aria-label="Increase quantity"
                        onClick={() => updateQty(line.key, line.qty + 1)}
                        className="flex size-11 items-center justify-center text-ink transition-colors hover:bg-parchment"
                      >
                        <Plus className="size-4" />
                      </button>
                    </div>
                    <span className="flex flex-wrap items-center gap-x-4 gap-y-1">
                      <button
                        type="button"
                        onClick={() => {
                          moveToSaved(line.key);
                          toast.success(`${line.name} saved for later.`);
                        }}
                        className="inline-flex items-center gap-1.5 py-2 text-sm text-clay transition-colors hover:text-bronze-deep"
                      >
                        <Bookmark className="size-4" /> Save for later
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRemove(line.key, line.name)}
                        className="inline-flex items-center gap-1.5 py-2 text-sm text-clay transition-colors hover:text-oxblood"
                      >
                        <Trash2 className="size-4" /> Remove
                      </button>
                    </span>
                  </div>
                </div>
              </li>
            ))}
          </ul>
          <SavedForLaterList className="mt-10" />
          <Link
            href="/shop"
            className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-ink underline-offset-4 hover:underline"
          >
            Continue shopping <ArrowRight className="size-4" />
          </Link>
        </div>

        <aside className="h-fit border border-ink/10 bg-cream p-6">
          <h2 className="font-display text-xl text-ink">Order summary</h2>

          <div className="mt-5">
            {promo ? (
              <div className="flex items-center justify-between border border-bronze/40 bg-bronze-soft/25 px-3 py-2.5">
                <span className="inline-flex items-center gap-2 text-sm font-semibold text-ink">
                  <Tag className="size-4 text-bronze-deep" /> {promo.code}
                  <span className="font-normal text-clay">
                    −{formatPrice(totals.discount)}
                  </span>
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
              <div>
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
                  <Button
                    type="button"
                    onClick={applyPromo}
                    className="h-10 rounded-none bg-ink text-ivory hover:bg-ink-2"
                  >
                    Apply
                  </Button>
                </div>
                {promoError && (
                  <p className="mt-2 text-xs text-oxblood">{promoError}</p>
                )}
                <p className="mt-2 text-xs text-clay">
                  Have a code from the Atelier Event? Apply it here and the
                  discount shows straight away.
                </p>
              </div>
            )}
          </div>

          <dl className="mt-6 space-y-3 text-sm">
            <div className="flex justify-between">
              <dt className="text-clay">Subtotal</dt>
              <dd className="font-semibold text-ink">{formatPrice(subtotal)}</dd>
            </div>
            {totals.discount > 0 && (
              <div className="flex justify-between">
                <dt className="text-clay">Discount</dt>
                <dd className="font-semibold text-bronze-deep">
                  −{formatPrice(totals.discount)}
                </dd>
              </div>
            )}
            <div className="flex justify-between">
              <dt className="text-clay">Shipping</dt>
              <dd className="font-semibold text-ink">
                {totals.shipping === 0 ? "Free" : formatPrice(totals.shipping)}
              </dd>
            </div>
            <div>
              <FreeShippingProgress />
            </div>
            <div className="flex justify-between">
              <dt className="text-clay">Estimated tax (8%)</dt>
              <dd className="font-semibold text-ink">{formatPrice(totals.tax)}</dd>
            </div>
            <div className="flex justify-between border-t border-ink/10 pt-3 text-base">
              <dt className="font-semibold text-ink">Total</dt>
              <dd className="font-display text-xl text-ink">
                {formatPrice(totals.total)}
              </dd>
            </div>
          </dl>

          <Link
            href="/checkout"
            className="mt-6 flex h-12 w-full items-center justify-center gap-2 bg-ink text-sm font-semibold tracking-wide text-ivory uppercase transition-all hover:bg-ink-2 active:scale-[0.99]"
          >
            Proceed to checkout <ArrowRight className="size-4" />
          </Link>

          <div className="mt-5 space-y-2 text-xs text-clay">
            <p className="flex items-center gap-2">
              <ShieldCheck className="size-4 text-bronze-deep" /> Secure checkout
              — your details stay private.
            </p>
            <p className="flex items-center gap-2">
              <RotateCcw className="size-4 text-bronze-deep" /> 60-day returns,
              no questions asked.
            </p>
          </div>
        </aside>
      </div>

      <CartUpsells />

      {/* Mobile sticky checkout bar — rides above the bottom nav
          (56px + safe-area) so the total and the way out are always
          in thumb reach; the aside stays the desktop pattern. */}
      <div className="fixed inset-x-0 bottom-[calc(3.5rem+env(safe-area-inset-bottom))] z-40 border-t border-ink/10 bg-ivory/95 backdrop-blur-md lg:hidden">
        <div className="mx-auto flex w-full max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <div className="min-w-0 text-sm">
            <p className="text-xs text-clay">
              Subtotal {formatPrice(subtotal)}
            </p>
            <p className="font-display text-lg leading-tight text-ink">
              Total {formatPrice(totals.total)}
            </p>
          </div>
          <Link
            href="/checkout"
            className="inline-flex h-11 shrink-0 items-center gap-2 bg-ink px-6 text-sm font-semibold tracking-wide text-ivory uppercase transition-all hover:bg-ink-2 active:scale-[0.99]"
          >
            Checkout <ArrowRight className="size-4" />
          </Link>
        </div>
      </div>
    </div>
  );
}
