"use client";

import { use } from "react";
import { PaymentInfoPanel } from "@/components/orders/PaymentInfoPanel";
import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, PackageSearch, Printer, ShoppingBag } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { OrderTimeline } from "../../_components/OrderTimeline";
import { StatusPill } from "../../_components/StatusPill";
import { formatDate, formatPrice } from "@/lib/format";
import { useMounted } from "@/lib/hooks/use-mounted";
import { productBySlug } from "@/lib/data/products";
import { useStore } from "@/lib/store/use-store";

export default function AccountOrderDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const mounted = useMounted();
  const orders = useStore((s) => s.orders);
  const addToCart = useStore((s) => s.addToCart);
  const order = orders.find((o) => o.id === id);

  if (!mounted) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-56" />
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-72 w-full" />
      </div>
    );
  }

  if (!order) {
    return (
      <div className="flex flex-col items-center border border-ink/10 bg-cream px-6 py-14 text-center">
        <PackageSearch className="size-10 text-taupe" />
        <h1 className="mt-4 font-display text-3xl text-ink">
          We can&rsquo;t find that order
        </h1>
        <p className="mt-2 max-w-sm text-clay">
          This order reference does not match any order on your account. It may
          belong to a different account or device.
        </p>
        <Link
          href="/account/orders"
          className="mt-6 inline-flex h-11 items-center gap-2 bg-ink px-6 text-sm font-semibold text-ivory transition-colors hover:bg-ink-2"
        >
          <ArrowLeft className="size-4" /> Back to orders
        </Link>
      </div>
    );
  }

  function buyAgain() {
    if (!order) return;
    let added = 0;
    for (const item of order.items) {
      const product = productBySlug(item.slug);
      if (product) {
        addToCart(product, item.size, item.color, item.qty);
        added += 1;
      }
    }
    if (added > 0) {
      toast.success(
        `${added} ${added === 1 ? "piece" : "pieces"} added back to your bag.`,
      );
    } else {
      toast.error("Those pieces are no longer in the collection.");
    }
  }

  return (
    <div>
      <Link
        href="/account/orders"
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-clay transition-colors hover:text-ink"
      >
        <ArrowLeft className="size-4" /> All orders
      </Link>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-4xl text-ink">{order.id}</h1>
          <p className="mt-1 text-clay">Placed on {formatDate(order.date)}</p>
        </div>
        <StatusPill status={order.status} />
      </div>

      <div className="mt-8 border border-ink/10 bg-cream p-6">
        <OrderTimeline status={order.status} />
        <p className="mt-6 border-t border-ink/10 pt-4 text-sm text-clay">
          Carrier: <span className="font-semibold text-ink">{order.carrier}</span>
          {" · "}
          Tracking:{" "}
          <span className="font-semibold text-ink">{order.trackingNo}</span>
        </p>
      </div>

      <PaymentInfoPanel orderNumber={id} />

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="border border-ink/10 bg-cream">
          <h2 className="border-b border-ink/10 px-5 py-4 font-display text-lg text-ink">
            Pieces in this order
          </h2>
          <ul className="divide-y divide-ink/10">
            {order.items.map((item, i) => (
              <li key={`${item.slug}-${i}`} className="flex items-center gap-4 px-5 py-4">
                <span className="relative block h-[72px] w-14 shrink-0 overflow-hidden bg-parchment">
                  <Image
                    src={item.image}
                    alt={item.name}
                    fill
                    sizes="56px"
                    className="object-cover"
                  />
                </span>
                <span className="flex-1">
                  <Link
                    href={`/product/${item.slug}`}
                    className="font-semibold text-ink hover:underline"
                  >
                    {item.name}
                  </Link>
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
          <div className="flex flex-wrap gap-3 border-t border-ink/10 px-5 py-4">
            <Button
              type="button"
              onClick={buyAgain}
              className="h-11 rounded-none bg-ink text-ivory hover:bg-ink-2 lg:h-10"
            >
              <ShoppingBag className="size-4" /> Buy it again
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => window.print()}
              className="h-11 rounded-none lg:h-10"
            >
              <Printer className="size-4" /> Print invoice
            </Button>
          </div>
        </div>

        <div className="space-y-6">
          <div className="border border-ink/10 bg-cream p-5">
            <h2 className="font-display text-lg text-ink">Invoice summary</h2>
            <dl className="mt-4 space-y-2.5 text-sm">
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
          </div>

          <div className="border border-ink/10 bg-cream p-5">
            <h2 className="font-display text-lg text-ink">Delivered to</h2>
            <p className="mt-3 font-semibold text-ink">{order.address.fullName}</p>
            <p className="mt-1 text-sm text-clay">
              {order.address.line1}
              {order.address.line2 ? `, ${order.address.line2}` : ""}
              <br />
              {order.address.city}, {order.address.state} {order.address.zip}
              <br />
              {order.address.country}
              {order.address.phone ? (
                <>
                  <br />
                  {order.address.phone}
                </>
              ) : null}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
