"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowRight, PackageOpen } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { StatusPill } from "../_components/StatusPill";
import { formatDate, formatPrice } from "@/lib/format";
import { useMounted } from "@/lib/hooks/use-mounted";
import { useStore } from "@/lib/store/use-store";

export default function AccountOrdersPage() {
  const mounted = useMounted();
  const orders = useStore((s) => s.orders);

  if (!mounted) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-48" />
        <Skeleton className="h-40 w-full" />
        <Skeleton className="h-40 w-full" />
      </div>
    );
  }

  return (
    <div>
      <p className="kicker text-bronze-deep">Your account</p>
      <h1 className="mt-2 font-display text-4xl text-ink">Orders</h1>

      {orders.length === 0 ? (
        <div className="mt-8 flex flex-col items-center border border-ink/10 bg-cream px-6 py-14 text-center">
          <PackageOpen className="size-10 text-taupe" />
          <h2 className="mt-4 font-display text-2xl text-ink">No orders yet</h2>
          <p className="mt-2 max-w-sm text-clay">
            When you place an order it will appear here with its tracking and
            repair record.
          </p>
          <Link
            href="/shop"
            className="mt-6 inline-flex h-11 items-center gap-2 bg-ink px-6 text-sm font-semibold text-ivory transition-colors hover:bg-ink-2"
          >
            Shop the collection <ArrowRight className="size-4" />
          </Link>
        </div>
      ) : (
        <ul className="mt-8 space-y-4">
          {orders.map((order) => (
            <li key={order.id} className="border border-ink/10 bg-cream p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                  <span className="font-display text-lg text-ink">{order.id}</span>
                  <span className="text-sm text-clay">{formatDate(order.date)}</span>
                  <StatusPill status={order.status} />
                </div>
                <span className="font-semibold text-ink">
                  {formatPrice(order.total)}
                </span>
              </div>
              <div className="mt-4 flex items-center gap-3 overflow-x-auto no-scrollbar">
                {order.items.map((item, i) => (
                  <span
                    key={`${item.slug}-${i}`}
                    className="relative block h-[72px] w-14 shrink-0 overflow-hidden bg-parchment"
                    title={item.name}
                  >
                    <Image
                      src={item.image}
                      alt={item.name}
                      fill
                      sizes="56px"
                      className="object-cover"
                    />
                  </span>
                ))}
                <span className="min-w-0 text-sm text-clay">
                  {order.items.map((item) => item.name).join(", ")}
                </span>
              </div>
              <div className="mt-4 border-t border-ink/10 pt-4">
                <Link
                  href={`/account/orders/${order.id}`}
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-bronze-deep underline-offset-4 hover:underline"
                >
                  View details <ArrowRight className="size-4" />
                </Link>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
