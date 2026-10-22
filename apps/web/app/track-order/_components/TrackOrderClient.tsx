"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Info, PackageSearch, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { OrderTimeline } from "@/app/account/_components/OrderTimeline";
import { StatusPill } from "@/app/account/_components/StatusPill";
import { formatDate, formatPrice } from "@/lib/format";
import { useMounted } from "@/lib/hooks/use-mounted";
import { SEED_ORDERS } from "@/lib/data/user";
import type { Order } from "@/lib/data/types";
import { useStore } from "@/lib/store/use-store";

const trackSchema = z.object({
  orderId: z.string().min(3, "Please enter your order number, for example VLR-2517"),
  email: z.string().email("Please enter the email used for the order"),
});

type TrackValues = z.infer<typeof trackSchema>;

export function TrackOrderClient() {
  const mounted = useMounted();
  const storeOrders = useStore((s) => s.orders);
  const [found, setFound] = useState<Order | null>(null);
  const [searched, setSearched] = useState(false);

  const form = useForm<TrackValues>({
    resolver: zodResolver(trackSchema),
    defaultValues: { orderId: "", email: "" },
  });
  const errors = form.formState.errors;
  const demoOrder = SEED_ORDERS[1] ?? SEED_ORDERS[0];

  function onSubmit(values: TrackValues) {
    const id = values.orderId.trim().toLowerCase();
    const email = values.email.trim().toLowerCase();
    const byId = new Map<string, Order>();
    for (const order of [...storeOrders, ...SEED_ORDERS]) {
      if (!byId.has(order.id.toLowerCase())) {
        byId.set(order.id.toLowerCase(), order);
      }
    }
    const match = byId.get(id);
    if (match && match.email.trim().toLowerCase() === email) {
      setFound(match);
    } else {
      setFound(null);
    }
    setSearched(true);
  }

  if (!mounted) {
    return (
      <div className="mx-auto w-full max-w-3xl px-4 py-14 sm:px-6 lg:px-8">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="mt-8 h-56 w-full" />
      </div>
    );
  }

  const deliveryDate = found ? new Date(found.date) : null;
  if (deliveryDate) deliveryDate.setDate(deliveryDate.getDate() + 5);

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-14 sm:px-6 lg:px-8">
      <p className="kicker text-bronze-deep">Track order</p>
      <h1 className="mt-2 font-display text-4xl text-ink">Where is my order?</h1>
      <p className="mt-3 max-w-lg text-clay">
        Enter the order number from your confirmation email and the email
        address you ordered with — we will show you exactly where things stand.
      </p>

      <form
        onSubmit={form.handleSubmit(onSubmit)}
        noValidate
        className="mt-8 border border-ink/10 bg-cream p-6"
      >
        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <Label htmlFor="track-id">Order number</Label>
            <Input
              id="track-id"
              placeholder="VLR-2517"
              className="mt-2 h-11 rounded-none bg-ivory"
              {...form.register("orderId")}
            />
            {errors.orderId && (
              <p className="mt-1.5 text-xs text-oxblood">{errors.orderId.message}</p>
            )}
          </div>
          <div>
            <Label htmlFor="track-email">Email address</Label>
            <Input
              id="track-email"
              type="email"
              inputMode="email"
              placeholder="you@example.com"
              className="mt-2 h-11 rounded-none bg-ivory"
              {...form.register("email")}
            />
            {errors.email && (
              <p className="mt-1.5 text-xs text-oxblood">{errors.email.message}</p>
            )}
          </div>
        </div>
        <Button
          type="submit"
          className="mt-6 h-11 rounded-none bg-ink px-6 text-ivory hover:bg-ink-2"
        >
          <Search className="size-4" /> Track my order
        </Button>
        {demoOrder && (
          <p className="mt-4 flex items-start gap-2 border border-bronze/40 bg-bronze-soft/20 px-3 py-2.5 text-sm text-ink">
            <Info className="mt-0.5 size-4 shrink-0 text-bronze-deep" />
            Just looking around? Try {demoOrder.id} with {demoOrder.email} to
            see a live demo order.
          </p>
        )}
      </form>

      {searched && !found && (
        <div className="mt-8 flex flex-col items-center border border-ink/10 bg-cream px-6 py-10 text-center">
          <PackageSearch className="size-10 text-taupe" />
          <h2 className="mt-4 font-display text-2xl text-ink">
            We couldn&rsquo;t find an order with those details
          </h2>
          <p className="mt-2 max-w-md text-sm text-clay">
            A few things to check: the order number starts with VLR- and appears
            in your confirmation email; the email must be the one used at
            checkout; and orders placed on another device or browser will not
            appear here.
          </p>
          <Link
            href="/support"
            className="mt-5 text-sm font-semibold text-bronze-deep underline-offset-4 hover:underline"
          >
            Still stuck? Talk to our support team
          </Link>
        </div>
      )}

      {found && (
        <div className="mt-8 border border-ink/10 bg-cream p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="font-display text-2xl text-ink">{found.id}</p>
              <p className="mt-1 text-sm text-clay">
                Placed on {formatDate(found.date)} · {formatPrice(found.total)}
              </p>
            </div>
            <StatusPill status={found.status} />
          </div>

          <div className="mt-8">
            <OrderTimeline status={found.status} />
          </div>

          <dl className="mt-8 grid gap-4 border-t border-ink/10 pt-5 text-sm sm:grid-cols-3">
            <div>
              <dt className="text-[11px] font-semibold tracking-[0.16em] text-clay uppercase">Carrier</dt>
              <dd className="mt-1 font-semibold text-ink">{found.carrier}</dd>
            </div>
            <div>
              <dt className="text-[11px] font-semibold tracking-[0.16em] text-clay uppercase">Tracking number</dt>
              <dd className="mt-1 font-semibold text-ink">{found.trackingNo}</dd>
            </div>
            <div>
              <dt className="text-[11px] font-semibold tracking-[0.16em] text-clay uppercase">Estimated delivery</dt>
              <dd className="mt-1 font-semibold text-ink">
                {deliveryDate ? formatDate(deliveryDate.toISOString()) : "—"}
              </dd>
            </div>
          </dl>

          <p className="mt-6 border-t border-ink/10 pt-5 text-sm text-clay">
            Questions about this order?{" "}
            <Link
              href="/support"
              className="font-semibold text-bronze-deep underline-offset-4 hover:underline"
            >
              Talk to our support team
            </Link>{" "}
            — and for delivery problems, our{" "}
            <Link
              href="/shipping-returns"
              className="font-semibold text-bronze-deep underline-offset-4 hover:underline"
            >
              shipping & returns
            </Link>{" "}
            page explains every option.
          </p>

          <div className="mt-6 border-t border-ink/10 pt-5">
            <p className="text-[11px] font-semibold tracking-[0.16em] text-clay uppercase">
              In this order
            </p>
            <ul className="mt-3 flex flex-wrap gap-3">
              {found.items.map((item, i) => (
                <li key={`${item.slug}-${i}`} className="flex items-center gap-3 border border-ink/10 bg-ivory px-3 py-2">
                  <span className="relative block h-12 w-10 shrink-0 overflow-hidden bg-parchment">
                    <Image
                      src={item.image}
                      alt={item.name}
                      fill
                      sizes="40px"
                      className="object-cover"
                    />
                  </span>
                  <span className="text-sm">
                    <span className="block font-semibold text-ink">{item.name}</span>
                    <span className="block text-xs text-clay">
                      Size {item.size} · Qty {item.qty}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}
