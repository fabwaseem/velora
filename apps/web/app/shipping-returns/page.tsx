import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  Hammer,
  MessageCircle,
  PackageCheck,
  RotateCcw,
  Truck,
} from "lucide-react";
import {
  EditorialHeader,
  EditorialSection,
} from "@/components/layout/EditorialPage";
import { formatPrice } from "@/lib/format";
import { estimateDeliveryWindow } from "@/lib/delivery-estimate";
import {
  fetchPublicShippingMethods,
  fetchStoreSettings,
} from "@/lib/services/storefront";
import { FREE_SHIPPING_THRESHOLD } from "@/lib/services/checkout";

export const metadata: Metadata = {
  title: "Shipping & Returns",
  description:
    "How VELORA ships — methods, delivery estimates and free-shipping thresholds — and how returns, exchanges and refunds work.",
};

export default async function ShippingReturnsPage() {
  const [settings, methods] = await Promise.all([
    fetchStoreSettings(),
    fetchPublicShippingMethods(),
  ]);

  const storeName = settings?.storeName || "VELORA";
  const contactEmail = settings?.contactEmail || "care@velora.example";
  const freeShipThreshold = settings
    ? settings.freeShipThresholdCents / 100
    : FREE_SHIPPING_THRESHOLD;
  // Settings govern when the API is reachable; the fallback mirrors the
  // returns promise in the store's FAQ copy.
  const returnsDays = settings?.returnsWindowDays ?? 60;

  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
      <EditorialHeader
        kicker="Shipping & returns"
        title="Delivered with care, returned without fuss"
        intro={
          <p>
            Every {storeName} piece is checked by hand before it leaves the
            atelier. Here is exactly how shipping works, what it costs, and
            how to send something back if it is not right.
          </p>
        }
      />

      <div className="mt-12 grid gap-10 lg:grid-cols-[1fr_320px]">
        <div className="space-y-10">
          <section className="border-t border-ink/10 pt-8">
            <h2 className="flex items-center gap-3 font-display text-2xl text-ink">
              <Truck className="size-6 text-bronze-deep" /> Shipping methods
            </h2>
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              {methods.map((method) => {
                const window = estimateDeliveryWindow(method.etaText);
                return (
                  <article
                    key={method.id}
                    className="border border-ink/10 bg-cream p-6"
                  >
                    <div className="flex items-baseline justify-between gap-3">
                      <h3 className="font-display text-xl text-ink">
                        {method.name}
                      </h3>
                      <p className="font-semibold text-ink">
                        {formatPrice(method.priceCents / 100)}
                      </p>
                    </div>
                    <p className="mt-2 text-sm text-clay">{method.etaText}</p>
                    {window ? (
                      <p className="mt-3 border-t border-ink/10 pt-3 text-sm text-clay">
                        Order today, estimated delivery{" "}
                        <span className="font-semibold text-ink">{window}</span>
                      </p>
                    ) : null}
                    {method.code === "standard" ? (
                      <p className="mt-2 text-sm text-clay">
                        Free on orders over {formatPrice(freeShipThreshold)}.
                      </p>
                    ) : null}
                  </article>
                );
              })}
            </div>
            <div className="mt-5 space-y-4 leading-relaxed text-clay">
              <p>
                Orders are dispatched within 1–2 business days, and the
                delivery estimates above count from dispatch. As soon as your
                order ships you will receive a tracking link by email — you
                can also follow it any time on our{" "}
                <Link
                  href="/track-order"
                  className="font-semibold text-ink underline-offset-4 hover:underline"
                >
                  track order
                </Link>{" "}
                page.
              </p>
            </div>
          </section>

          <EditorialSection title={`Returns — ${returnsDays} days, no fuss`}>
            <p>
              You have {returnsDays} days from delivery to return any unworn
              item with its tags attached for a full refund. Returns are free
              within the US and EU. To start one:
            </p>
            <ol className="list-none space-y-3">
              {[
                `Sign in and open the order under Account → Orders, so you have your order number to hand.`,
                `Email us at ${contactEmail} (or message us via Support) quoting your order number and the pieces you are sending back — we confirm your return and send the prepaid label and packing instructions.`,
                "Pack the pieces unworn, with tags attached, and drop the parcel off with the carrier on the label.",
                "We email you when your return arrives. Once it passes inspection, your refund or exchange is on its way.",
              ].map((step, i) => (
                <li key={i} className="flex gap-3">
                  <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-ink font-display text-sm text-ivory">
                    {i + 1}
                  </span>
                  <span className="pt-0.5">{step}</span>
                </li>
              ))}
            </ol>
            <p>
              Prefer a different size or colour? Exchanges ship free both
              ways, and the replacement is reserved the moment your return is
              scanned, so popular sizes do not sell out while you wait.
            </p>
          </EditorialSection>

          <EditorialSection title="Refunds">
            <p>
              Refunds are issued to your original payment method once your
              return arrives and passes inspection. Card refunds typically
              appear within 5–10 business days depending on your bank. For
              cash-on-delivery and bank-transfer orders, our team arranges the
              refund with you directly — just reply to your confirmation
              email or contact us at {contactEmail}.
            </p>
          </EditorialSection>

          <section className="border border-ink/10 bg-parchment/60 p-6">
            <h2 className="flex items-center gap-3 font-display text-2xl text-ink">
              <Hammer className="size-6 text-bronze-deep" /> Before you return
              it — we repair for life
            </h2>
            <p className="mt-3 leading-relaxed text-clay">
              If a piece has failed you — a seam, a button, a zip — send it
              back at any age and we will repair it free rather than replace
              it. A garment that lasts decades is the only honest
              sustainability claim.{" "}
              <Link
                href="/support"
                className="font-semibold text-ink underline-offset-4 hover:underline"
              >
                Arrange a repair
              </Link>
              .
            </p>
          </section>
        </div>

        <aside className="h-fit border border-ink/10 bg-cream p-6 lg:sticky lg:top-24">
          <RotateCcw className="size-6 text-bronze-deep" />
          <h2 className="mt-3 font-display text-xl text-ink">
            {returnsDays}-day returns
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-clay">
            Unworn, tags attached, full refund — and free within the US and
            EU.
          </p>
          <div className="mt-5 border-t border-ink/10 pt-4">
            <PackageCheck className="size-6 text-bronze-deep" />
            <h3 className="mt-3 font-display text-xl text-ink">
              Track a delivery
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-clay">
              Follow your order from the atelier to your door.
            </p>
            <Link
              href="/track-order"
              className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-bronze-deep underline-offset-4 hover:underline"
            >
              Track order <ArrowRight className="size-4" />
            </Link>
          </div>
          <div className="mt-5 border-t border-ink/10 pt-4">
            <MessageCircle className="size-6 text-bronze-deep" />
            <h3 className="mt-3 font-display text-xl text-ink">Still unsure?</h3>
            <p className="mt-2 text-sm leading-relaxed text-clay">
              A real person from the atelier team replies within one working
              day.
            </p>
            <Link
              href="/support"
              className="mt-4 inline-flex h-11 items-center gap-2 bg-ink px-5 text-sm font-semibold text-ivory transition-colors hover:bg-ink-2"
            >
              Contact support <ArrowRight className="size-4" />
            </Link>
          </div>
        </aside>
      </div>
    </div>
  );
}
