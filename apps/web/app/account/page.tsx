"use client";

import Link from "next/link";
import { ArrowRight, Gem, Heart, MapPin, Package } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { ProductCard } from "@/components/product/ProductCard";
import { StatusPill } from "./_components/StatusPill";
import { formatDate, formatPrice } from "@/lib/format";
import { useMounted } from "@/lib/hooks/use-mounted";
import { productBySlug } from "@/lib/data/products";
import type { Product } from "@/lib/data/types";
import { useStore } from "@/lib/store/use-store";

function greeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

export default function AccountOverviewPage() {
  const mounted = useMounted();
  const user = useStore((s) => s.user);
  const orders = useStore((s) => s.orders);
  const wishlist = useStore((s) => s.wishlist);
  const addresses = useStore((s) => s.addresses);

  if (!mounted || !user) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-10 w-64" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-28 w-full" />
          ))}
        </div>
        <Skeleton className="h-56 w-full" />
      </div>
    );
  }

  const firstName = user.name.split(" ")[0] ?? user.name;
  const wishlistProducts = wishlist
    .map((slug) => productBySlug(slug))
    .filter((p): p is Product => Boolean(p))
    .slice(0, 4);
  const defaultAddress =
    addresses.find((a) => a.isDefault) ?? addresses[0] ?? null;

  const memberSinceLabel = /^\d{4}$/.test(user.memberSince.trim())
    ? user.memberSince.trim()
    : formatDate(user.memberSince);
  const latestOrder = orders.reduce<(typeof orders)[number] | undefined>(
    (latest, order) =>
      !latest || order.date > latest.date ? order : latest,
    undefined,
  );
  const stats = [
    {
      label: "Orders",
      value: String(orders.length),
      sub: latestOrder
        ? `Latest ${latestOrder.id} · ${formatDate(latestOrder.date)}`
        : undefined,
      Icon: Package,
      href: "/account/orders",
    },
    { label: "Wishlist pieces", value: String(wishlist.length), Icon: Heart, href: "/account/wishlist" },
    { label: "Saved addresses", value: String(addresses.length), Icon: MapPin, href: "/account/addresses" },
    {
      label: "Membership tier",
      value: user.tier,
      sub: `Member since ${memberSinceLabel}`,
      Icon: Gem,
      href: "/account/settings",
    },
  ];

  return (
    <div>
      <p className="kicker text-bronze-deep">Your account</p>
      <h1 className="mt-2 font-display text-4xl text-ink">
        {greeting()}, {firstName}
      </h1>
      <p className="mt-2 text-clay">
        Everything about your pieces, orders and repairs — in one place.
      </p>

      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map(({ label, value, sub, Icon, href }) => (
          <Link
            key={label}
            href={href}
            className="border border-ink/10 bg-cream p-5 transition-colors hover:bg-parchment/60"
          >
            <Icon className="size-5 text-bronze-deep" />
            <p className="mt-3 font-display text-3xl text-ink">{value}</p>
            <p className="mt-1 text-sm text-clay">{label}</p>
            {sub ? <p className="mt-0.5 text-xs text-taupe">{sub}</p> : null}
          </Link>
        ))}
      </div>

      <section className="mt-10">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-2xl text-ink">Recent orders</h2>
          <Link
            href="/account/orders"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink underline-offset-4 hover:underline"
          >
            All orders <ArrowRight className="size-4" />
          </Link>
        </div>
        {orders.length === 0 ? (
          <p className="mt-4 border border-ink/10 bg-cream px-5 py-8 text-center text-clay">
            No orders yet — your first piece is waiting in the collection.
          </p>
        ) : (
          <ul className="mt-4 divide-y divide-ink/10 border border-ink/10 bg-cream">
            {orders.slice(0, 3).map((order) => (
              <li key={order.id}>
                <Link
                  href={`/account/orders/${order.id}`}
                  className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 transition-colors hover:bg-parchment/50"
                >
                  <span>
                    <span className="block font-semibold text-ink">{order.id}</span>
                    <span className="block text-sm text-clay">
                      {formatDate(order.date)} · {order.items.length}{" "}
                      {order.items.length === 1 ? "piece" : "pieces"}
                    </span>
                  </span>
                  <span className="flex items-center gap-4">
                    <StatusPill status={order.status} />
                    <span className="font-semibold text-ink">
                      {formatPrice(order.total)}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      {wishlistProducts.length > 0 && (
        <section className="mt-10">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-2xl text-ink">From your wishlist</h2>
            <Link
              href="/account/wishlist"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink underline-offset-4 hover:underline"
            >
              Full wishlist <ArrowRight className="size-4" />
            </Link>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-5 lg:grid-cols-4">
            {wishlistProducts.map((product) => (
              <ProductCard key={product.slug} product={product} />
            ))}
          </div>
        </section>
      )}

      <section className="mt-10">
        <h2 className="font-display text-2xl text-ink">Default address</h2>
        {defaultAddress ? (
          <div className="mt-4 border border-ink/10 bg-cream p-5">
            <p className="font-semibold text-ink">{defaultAddress.fullName}</p>
            <p className="mt-1 text-sm text-clay">
              {defaultAddress.line1}
              {defaultAddress.line2 ? `, ${defaultAddress.line2}` : ""}
              <br />
              {defaultAddress.city}, {defaultAddress.state} {defaultAddress.zip}
              <br />
              {defaultAddress.country}
            </p>
            <Link
              href="/account/addresses"
              className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-bronze-deep underline-offset-4 hover:underline"
            >
              Manage addresses <ArrowRight className="size-4" />
            </Link>
          </div>
        ) : (
          <p className="mt-4 border border-ink/10 bg-cream px-5 py-8 text-center text-clay">
            No address saved yet.{" "}
            <Link href="/account/addresses" className="font-semibold text-ink underline">
              Add one now
            </Link>{" "}
            to speed up checkout.
          </p>
        )}
      </section>
    </div>
  );
}
