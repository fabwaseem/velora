"use client";

import Image from "next/image";
import Link from "next/link";
import { motion, useReducedMotion } from "motion/react";
import { ArrowRight, PackageSearch, Truck } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { formatDate, formatPrice } from "@/lib/format";
import { useMounted } from "@/lib/hooks/use-mounted";
import { useStore } from "@/lib/store/use-store";
import { PaymentInfoPanel } from "@/components/orders/PaymentInfoPanel";

export function ConfirmationClient({ id }: { id: string }) {
  const mounted = useMounted();
  const reduceMotion = useReducedMotion();
  const orders = useStore((s) => s.orders);
  const order = orders.find((o) => o.id === id);

  if (!mounted) {
    return (
      <div className="mx-auto w-full max-w-3xl px-4 py-16 sm:px-6 lg:px-8">
        <Skeleton className="mx-auto size-20 rounded-full" />
        <Skeleton className="mx-auto mt-6 h-10 w-72" />
        <Skeleton className="mt-10 h-64 w-full" />
      </div>
    );
  }

  if (!order) {
    return (
      <div className="mx-auto flex w-full max-w-3xl flex-col items-center px-4 py-24 text-center sm:px-6 lg:px-8">
        <span className="flex size-16 items-center justify-center rounded-full bg-parchment">
          <PackageSearch className="size-7 text-clay" />
        </span>
        <h1 className="mt-6 font-display text-4xl text-ink">
          We can&rsquo;t find that order
        </h1>
        <p className="mt-3 max-w-md text-clay">
          The order reference in this link does not match an order on this
          device. It may have been placed in a different browser, or the link
          may be incomplete.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link
            href="/track-order"
            className="inline-flex h-11 items-center gap-2 bg-ink px-6 text-sm font-semibold text-ivory transition-colors hover:bg-ink-2"
          >
            Track an order
          </Link>
          <Link
            href="/shop"
            className="inline-flex h-11 items-center gap-2 border border-ink/15 px-6 text-sm font-semibold text-ink transition-colors hover:bg-parchment"
          >
            Continue shopping
          </Link>
        </div>
      </div>
    );
  }

  const deliveryDate = new Date(order.date);
  deliveryDate.setDate(deliveryDate.getDate() + 5);
  const estimatedDelivery = formatDate(deliveryDate.toISOString());

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-16 sm:px-6 lg:px-8">
      <div className="flex flex-col items-center text-center">
        <motion.span
          initial={{ scale: 0.6, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: "spring", stiffness: 260, damping: 16 }}
          className="relative flex size-20 items-center justify-center"
          aria-hidden="true"
        >
          <svg viewBox="0 0 80 80" className="size-20 -rotate-90">
            <circle
              cx="40"
              cy="40"
              r="36"
              fill="none"
              strokeWidth="2.5"
              style={{ stroke: "var(--color-parchment)" }}
            />
            <motion.circle
              cx="40"
              cy="40"
              r="36"
              fill="none"
              strokeWidth="2.5"
              strokeLinecap="round"
              style={{ stroke: "var(--color-bronze)" }}
              initial={{ pathLength: reduceMotion ? 1 : 0 }}
              animate={{ pathLength: 1 }}
              transition={{
                duration: reduceMotion ? 0 : 0.7,
                ease: [0.22, 1, 0.36, 1],
              }}
            />
          </svg>
          <svg viewBox="0 0 80 80" className="absolute inset-0 size-20">
            <motion.path
              d="M26 41.5 35.5 51 54 31"
              fill="none"
              strokeWidth="4"
              strokeLinecap="round"
              strokeLinejoin="round"
              style={{ stroke: "var(--color-bronze-deep)" }}
              initial={{ pathLength: reduceMotion ? 1 : 0 }}
              animate={{ pathLength: 1 }}
              transition={{
                duration: reduceMotion ? 0 : 0.35,
                delay: reduceMotion ? 0 : 0.55,
                ease: "easeOut",
              }}
            />
          </svg>
        </motion.span>
        <p className="kicker mt-8 text-bronze-deep">Thank you</p>
        <h1 className="mt-2 font-display text-4xl text-ink sm:text-5xl">
          Order confirmed
        </h1>
        <p className="mt-3 font-display text-2xl text-bronze-deep">{order.id}</p>
        <p className="mt-3 max-w-md text-clay">
          A confirmation was sent to {order.email}. We will email you again
          the moment your pieces leave the atelier.
        </p>
        <p className="mt-2 inline-flex items-center gap-2 text-sm text-clay">
          <Truck className="size-4 text-bronze-deep" /> Estimated delivery:{" "}
          <span className="font-semibold text-ink">{estimatedDelivery}</span>
        </p>
      </div>

      <div className="mt-10 border border-ink/10 bg-cream p-6">
        <h2 className="text-sm font-semibold tracking-[0.16em] text-ink uppercase">
          What you ordered
        </h2>
        <ul className="mt-4 divide-y divide-ink/10">
          {order.items.map((item, i) => (
            <li key={`${item.slug}-${i}`} className="flex items-center gap-4 py-3">
              <span className="relative block h-[72px] w-14 shrink-0 overflow-hidden bg-parchment">
                <Image
                  src={item.image}
                  alt={item.name}
                  fill
                  sizes="56px"
                  className="object-cover"
                />
              </span>
              <span className="flex-1 text-left">
                <span className="block font-semibold text-ink">{item.name}</span>
                <span className="block text-sm text-clay">
                  Size {item.size} · {item.color} · Qty {item.qty}
                </span>
              </span>
              <span className="font-semibold text-ink">
                {formatPrice(item.price * item.qty)}
              </span>
            </li>
          ))}
        </ul>
        <dl className="mt-4 space-y-2 border-t border-ink/10 pt-4 text-sm">
          <div className="flex justify-between">
            <dt className="text-clay">Subtotal</dt>
            <dd className="font-semibold">{formatPrice(order.subtotal)}</dd>
          </div>
          {order.discount > 0 && (
            <div className="flex justify-between">
              <dt className="text-clay">
                Discount{order.promoCode ? ` (${order.promoCode})` : ""}
              </dt>
              <dd className="font-semibold text-bronze-deep">
                −{formatPrice(order.discount)}
              </dd>
            </div>
          )}
          <div className="flex justify-between">
            <dt className="text-clay">Shipping</dt>
            <dd className="font-semibold">
              {order.shipping === 0 ? "Free" : formatPrice(order.shipping)}
            </dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-clay">Tax</dt>
            <dd className="font-semibold">{formatPrice(order.tax)}</dd>
          </div>
          <div className="flex justify-between border-t border-ink/10 pt-3 text-base">
            <dt className="font-semibold">Total</dt>
            <dd className="font-display text-xl">{formatPrice(order.total)}</dd>
          </div>
        </dl>
        <p className="mt-4 border-t border-ink/10 pt-4 text-xs text-clay">
          Demo order — nothing was charged. Carrier: {order.carrier} ·
          Tracking: {order.trackingNo}
        </p>
      </div>

      <PaymentInfoPanel orderNumber={order.id} />

      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Link
          href="/track-order"
          className="inline-flex h-11 items-center gap-2 bg-ink px-6 text-sm font-semibold text-ivory transition-colors hover:bg-ink-2"
        >
          Track your order <ArrowRight className="size-4" />
        </Link>
        <Link
          href="/shop"
          className="inline-flex h-11 items-center gap-2 border border-ink/15 px-6 text-sm font-semibold text-ink transition-colors hover:bg-parchment"
        >
          Continue shopping
        </Link>
      </div>
    </div>
  );
}
