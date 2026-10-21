"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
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
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Price } from "@/components/product/Price";
import { formatPrice } from "@/lib/format";
import { useMounted } from "@/lib/hooks/use-mounted";
import {
  FREE_SHIPPING_THRESHOLD,
  calcTotals,
  validatePromo,
} from "@/lib/services/checkout";
import { useStore } from "@/lib/store/use-store";

export function CartClient() {
  const mounted = useMounted();
  const cart = useStore((s) => s.cart);
  const promo = useStore((s) => s.promo);
  const setPromo = useStore((s) => s.setPromo);
  const updateQty = useStore((s) => s.updateQty);
  const removeLine = useStore((s) => s.removeLine);

  const [code, setCode] = useState("");
  const [promoError, setPromoError] = useState<string | null>(null);

  const subtotal = cart.reduce((sum, line) => sum + line.price * line.qty, 0);
  const totals = calcTotals(subtotal, promo);
  const afterDiscount = subtotal - totals.discount;
  const remainingForFree = Math.max(
    0,
    FREE_SHIPPING_THRESHOLD - afterDiscount,
  );
  const progress = Math.min(
    100,
    Math.round((afterDiscount / FREE_SHIPPING_THRESHOLD) * 100),
  );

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

  if (cart.length === 0) {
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
    <div className="mx-auto w-full max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <p className="kicker text-bronze-deep">Your bag</p>
      <h1 className="mt-3 font-display text-5xl font-medium tracking-tight text-ink sm:text-6xl">
        {cart.length} {cart.length === 1 ? "piece" : "pieces"}, considered
      </h1>

      <div className="mt-10 grid gap-10 lg:grid-cols-[1fr_380px]">
        <div>
          <ul className="divide-y divide-ink/10 border-y border-ink/10">
            {cart.map((line) => (
              <li key={line.key} className="flex gap-4 py-5 sm:gap-6">
                <Link
                  href={`/product/${line.slug}`}
                  className="relative block h-[120px] w-24 shrink-0 overflow-hidden bg-parchment"
                >
                  <Image
                    src={line.image}
                    alt={line.name}
                    fill
                    sizes="96px"
                    className="object-cover"
                  />
                </Link>
                <div className="flex flex-1 flex-col">
                  <div className="flex items-start justify-between gap-4">
                    <div>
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
                    />
                  </div>
                  <div className="mt-auto flex items-center justify-between pt-4">
                    <div className="inline-flex items-center border border-ink/15">
                      <button
                        type="button"
                        aria-label="Decrease quantity"
                        disabled={line.qty <= 1}
                        onClick={() => updateQty(line.key, line.qty - 1)}
                        className="flex size-9 items-center justify-center text-ink transition-colors hover:bg-parchment disabled:opacity-40"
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
                        className="flex size-9 items-center justify-center text-ink transition-colors hover:bg-parchment"
                      >
                        <Plus className="size-4" />
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRemove(line.key, line.name)}
                      className="inline-flex items-center gap-1.5 text-sm text-clay transition-colors hover:text-oxblood"
                    >
                      <Trash2 className="size-4" /> Remove
                    </button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
          <Link
            href="/shop"
            className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-ink underline-offset-4 hover:underline"
          >
            Continue shopping <ArrowRight className="size-4" />
          </Link>
        </div>

        <aside className="h-fit border border-gold/30 bg-noir p-7 text-ivory shadow-[0_30px_60px_-25px_rgba(12,10,7,0.55)]">
          <h2 className="font-display text-2xl text-ivory">Order summary</h2>
          <div aria-hidden="true" className="mt-3 h-px bg-gradient-to-r from-gold/80 to-transparent" />

          <div className="mt-5">
            {promo ? (
              <div className="flex items-center justify-between border border-gold/40 bg-gold/10 px-3 py-2.5">
                <span className="inline-flex items-center gap-2 text-sm font-semibold text-ivory">
                  <Tag className="size-4 text-gold" /> {promo.code}
                  <span className="font-normal text-ivory/60">
                    −{formatPrice(totals.discount)}
                  </span>
                </span>
                <button
                  type="button"
                  aria-label="Remove promo code"
                  onClick={() => setPromo(null)}
                  className="text-ivory/60 transition-colors hover:text-champagne"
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
                    className="bg-gold-grad h-10 rounded-none font-bold text-noir hover:brightness-105"
                  >
                    Apply
                  </Button>
                </div>
                {promoError && (
                  <p className="mt-2 text-xs text-champagne">{promoError}</p>
                )}
                <p className="mt-2 text-xs text-ivory/60">
                  Have a code from the Atelier Event? Apply it here and the
                  discount shows straight away.
                </p>
              </div>
            )}
          </div>

          <dl className="mt-6 space-y-3 text-sm">
            <div className="flex justify-between">
              <dt className="text-ivory/60">Subtotal</dt>
              <dd className="font-semibold text-ivory">{formatPrice(subtotal)}</dd>
            </div>
            {totals.discount > 0 && (
              <div className="flex justify-between">
                <dt className="text-ivory/60">Discount</dt>
                <dd className="font-semibold text-gold">
                  −{formatPrice(totals.discount)}
                </dd>
              </div>
            )}
            <div className="flex justify-between">
              <dt className="text-ivory/60">Shipping</dt>
              <dd className="font-semibold text-ivory">
                {totals.shipping === 0 ? "Free" : formatPrice(totals.shipping)}
              </dd>
            </div>
            {totals.shipping > 0 && (
              <div>
                <div className="h-1.5 w-full bg-ivory/10">
                  <div
                    className="h-full bg-bronze transition-all"
                    style={{ width: `${progress}%` }}
                  />
                </div>
                <p className="mt-2 text-xs text-ivory/60">
                  You are {formatPrice(remainingForFree)} away from free
                  shipping (orders over {formatPrice(FREE_SHIPPING_THRESHOLD)}).
                </p>
              </div>
            )}
            <div className="flex justify-between">
              <dt className="text-ivory/60">Estimated tax (8%)</dt>
              <dd className="font-semibold text-ivory">{formatPrice(totals.tax)}</dd>
            </div>
            <div className="flex justify-between border-t border-ivory/15 pt-3 text-base">
              <dt className="font-semibold text-ivory">Total</dt>
              <dd className="font-display text-xl text-ivory">
                {formatPrice(totals.total)}
              </dd>
            </div>
          </dl>

          <Link
            href="/checkout"
            className="bg-gold-grad mt-6 flex h-12 w-full items-center justify-center gap-2 text-xs font-bold tracking-[0.22em] text-noir uppercase transition hover:brightness-105"
          >
            Proceed to checkout <ArrowRight className="size-4" />
          </Link>

          <div className="mt-5 space-y-2 text-xs text-ivory/60">
            <p className="flex items-center gap-2">
              <ShieldCheck className="size-4 text-gold" /> Secure checkout
              — your details stay private.
            </p>
            <p className="flex items-center gap-2">
              <RotateCcw className="size-4 text-gold" /> 60-day returns,
              no questions asked.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
