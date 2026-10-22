import type { Metadata } from "next";
import Link from "next/link";
import {
  EditorialHeader,
  EditorialSection,
} from "@/components/layout/EditorialPage";
import { fetchStoreSettings } from "@/lib/services/storefront";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description:
    "What VELORA collects, why, and the choices you have — in plain language.",
};

const LAST_UPDATED = "22 October 2026";

export default async function PrivacyPage() {
  const settings = await fetchStoreSettings();
  const storeName = settings?.storeName || "VELORA";
  const contactEmail = settings?.contactEmail || "care@velora.example";

  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
      <EditorialHeader
        kicker="Privacy policy"
        title="Your information, treated with the same care as your clothes"
        intro={
          <p>
            This policy explains what {storeName} collects when you shop with
            us, what we do with it, and the control you keep over it. No dark
            patterns, no selling your data — ever.
          </p>
        }
        lastUpdated={LAST_UPDATED}
      />

      <div className="mt-12 max-w-3xl space-y-10">
        <EditorialSection title="What we collect">
          <p>
            <strong className="text-ink">Account details.</strong> Your name,
            email address and password (held by our authentication provider —
            we never see it in plain text), plus your saved addresses and
            wishlist.
          </p>
          <p>
            <strong className="text-ink">Order details.</strong> What you
            bought, where it was delivered, and its order history, so we can
            fulfil, track, repair and — if you ask — refund your pieces.
          </p>
          <p>
            <strong className="text-ink">Payment information.</strong> Card
            payments are processed by our payment provider over encrypted
            connections; we never store full card numbers. If you pay by
            direct bank deposit, we receive the transfer proof you choose to
            upload so we can verify your payment — it is visible only to you
            and our team. Cash-on-delivery orders involve no payment data at
            all until your pieces arrive.
          </p>
          <p>
            <strong className="text-ink">How you use the store.</strong> The
            pieces you view and save, kept on your device and — when you are
            signed in — with your account, so features like your wishlist and
            recently viewed pieces work.
          </p>
        </EditorialSection>

        <EditorialSection title="How we use it">
          <p>
            To run the store: fulfilling orders, arranging delivery and
            returns, verifying payments, preventing fraud, and answering your
            messages. If you join the Atelier Circle, we use your email to
            send the newsletter you asked for — every message carries an
            unsubscribe link, and unsubscribing takes effect immediately.
          </p>
          <p>
            We do not use your information for advertising profiling, and we
            never sell or rent it to anyone.
          </p>
        </EditorialSection>

        <EditorialSection title="Cookies">
          <p>
            We use the cookies the store cannot work without — keeping your
            bag, wishlist and sign-in session intact as you move between
            pages. They are first-party only, and the store works the same
            whether or not your browser accepts anything beyond them.
          </p>
        </EditorialSection>

        <EditorialSection title="Who we share it with">
          <p>
            Only the partners an order cannot travel without: delivery
            carriers receive your name, address and phone number so they can
            reach you; payment providers receive what they need to process
            or verify your payment; and our repair ateliers receive the piece
            — never your payment details. Each partner receives the minimum
            your order requires.
          </p>
        </EditorialSection>

        <EditorialSection title="How long we keep it">
          <p>
            Order records are kept for as long as our repairs-for-life
            promise and accounting obligations require them. Account details
            are kept while your account is open. Transfer proofs are retained
            with the order they verified, as part of its payment record.
          </p>
        </EditorialSection>

        <EditorialSection title="Your rights">
          <p>
            Your information belongs to you. You may ask us at any time to
            show you what we hold, correct it, export it, or delete your
            account and the personal information attached to it (order
            records we must keep by law are the only exception, and we will
            tell you exactly what and why). Write to {contactEmail} and a
            real person will handle it.
          </p>
        </EditorialSection>

        <EditorialSection title="Security">
          <p>
            Connections to the store are encrypted, account sessions are
            managed by our authentication provider, and access to order
            information inside {storeName} is limited to the team members
            who need it to serve you.
          </p>
        </EditorialSection>

        <EditorialSection title="Changes & contact">
          <p>
            If this policy changes in any material way, we will note it here
            with a new date and, where the change affects your account, email
            you first. Questions about privacy — or anything else — are
            welcome at {contactEmail} or via our{" "}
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
