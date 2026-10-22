import type { Metadata } from "next";
import Link from "next/link";
import {
  EditorialHeader,
  EditorialSection,
} from "@/components/layout/EditorialPage";
import { formatPrice } from "@/lib/format";
import {
  fetchPaymentMethods,
  fetchStoreSettings,
} from "@/lib/services/storefront";

export const metadata: Metadata = {
  title: "Terms of Service",
  description:
    "The plain terms that govern shopping with VELORA — orders, payment, shipping, returns and repairs.",
};

const LAST_UPDATED = "22 October 2026";

export default async function TermsPage() {
  const [settings, paymentMethods] = await Promise.all([
    fetchStoreSettings(),
    fetchPaymentMethods(),
  ]);

  const storeName = settings?.storeName || "VELORA";
  const contactEmail = settings?.contactEmail || "care@velora.example";
  const currency = settings?.currency || "USD";
  const returnsDays = settings?.returnsWindowDays ?? 60;
  // fetchPaymentMethods is empty only when the API is unreachable (mock
  // mode) — fall back to the three methods the checkout itself offers.
  const methods =
    paymentMethods.length > 0
      ? paymentMethods
      : [
          { kind: "card" as const, label: "Card" },
          { kind: "bank" as const, label: "Direct Bank Deposit" },
          { kind: "cod" as const, label: "Cash on Delivery", cod: undefined },
        ];
  const cod = methods.find((m) => m.kind === "cod");
  const hasBank = methods.some((m) => m.kind === "bank");
  const hasCard = methods.some((m) => m.kind === "card");
  const methodLabels = methods.map((m) => m.label);

  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
      <EditorialHeader
        kicker="Terms of service"
        title="The agreement between you and the atelier"
        intro={
          <p>
            Plain terms for shopping with {storeName}. By placing an order
            you accept them; if anything here is unclear, ask us before you
            buy — we would rather explain than surprise you.
          </p>
        }
        lastUpdated={LAST_UPDATED}
      />

      <div className="mt-12 max-w-3xl space-y-10">
        <EditorialSection title="Products & pricing">
          <p>
            Every piece is described and photographed as honestly as we can
            manage; natural fibres vary slightly in texture and tone, and
            that variation is part of their character, not a defect. Prices
            are shown in {currency}. Applicable taxes are calculated at
            checkout, so the total you confirm is the total you pay. If a
            price is ever listed in error, we will contact you before
            dispatch and offer a full refund if you prefer.
          </p>
        </EditorialSection>

        <EditorialSection title="Orders & acceptance">
          <p>
            Your order is an offer to buy. It is accepted when we email your
            order confirmation, and the pieces are dispatched within 1–2
            business days of acceptance. We may decline or cancel an order —
            for example if a piece is out of stock or a payment cannot be
            verified — in which case any payment taken is refunded in full.
          </p>
        </EditorialSection>

        <EditorialSection title="Payment">
          <p>
            {methodLabels.length > 0 ? (
              <>
                We currently accept {methodLabels.join(", ")}.{" "}
              </>
            ) : null}
            {hasCard ? (
              <>
                Card payments are processed securely by our payment
                provider; we never store full card numbers.{" "}
              </>
            ) : null}
            {hasBank ? (
              <>
                For direct bank deposit, your order is held as
                pending-payment until our team verifies your transfer — your
                pieces are reserved while we check, and the order proceeds
                the moment payment is approved.{" "}
              </>
            ) : null}
            {cod ? (
              <>
                With cash on delivery, you pay when your order arrives
                {cod.cod && cod.cod.feeCents > 0
                  ? `; a ${formatPrice(cod.cod.feeCents / 100)} cash-on-delivery fee applies`
                  : ""}
                . Please keep the amount ready for the courier.
              </>
            ) : null}
          </p>
        </EditorialSection>

        <EditorialSection title="Shipping & returns">
          <p>
            Shipping methods, costs and delivery estimates are set out on
            our{" "}
            <Link
              href="/shipping-returns"
              className="font-semibold text-ink underline-offset-4 hover:underline"
            >
              Shipping & Returns
            </Link>{" "}
            page and form part of these terms. You have {returnsDays} days
            from delivery to return unworn pieces with tags attached for a
            full refund, and exchanges ship free both ways.
          </p>
        </EditorialSection>

        <EditorialSection title="Repairs for life">
          <p>
            Every {storeName} piece carries our repairs-for-life promise:
            send it back at any age and we repair honest wear and
            construction faults free of charge. The promise covers the
            garment, not accidental damage or alterations made elsewhere —
            and if we cannot repair a piece, we will tell you plainly and
            discuss the fairest way forward.
          </p>
        </EditorialSection>

        <EditorialSection title="Your account">
          <p>
            You are responsible for keeping your account credentials
            confidential and for the orders placed through your account.
            Tell us promptly at {contactEmail} if you believe your account
            has been used without your permission.
          </p>
        </EditorialSection>

        <EditorialSection title="Liability">
          <p>
            Nothing in these terms limits your statutory consumer rights, or
            our liability for anything the law does not allow us to limit.
            Beyond that, our liability arising from an order is limited to
            the amount you paid for the pieces concerned. The store is
            provided in good faith, and we work to keep it accurate and
            available, but we do not promise it will be uninterrupted.
          </p>
        </EditorialSection>

        <EditorialSection title="Changes & contact">
          <p>
            We may update these terms from time to time; the version on this
            page, with its date, is the one that governs orders placed after
            it is published. Questions about these terms — or about an
            order — are welcome at {contactEmail} or via our{" "}
            <Link
              href="/support"
              className="font-semibold text-ink underline-offset-4 hover:underline"
            >
              support page
            </Link>
            .
          </p>
        </EditorialSection>
      </div>
    </div>
  );
}
