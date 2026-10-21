"use client";

import Link from "next/link";
import {
  CreditCard,
  Globe,
  Mail,
  ServerCog,
  Store,
  Truck,
} from "lucide-react";
import { Panel, PanelHeader } from "@/components/admin/bits";
import { DataTable, type Column } from "@/components/admin/DataTable";
import { useAdminQuery } from "@/components/admin/use-admin-query";
import { apiFetch, API_URL } from "@/lib/services/api-client";
import { formatCents } from "@/lib/services/admin";

interface ShippingMethodRow {
  code: string;
  name: string;
  description?: string;
  priceCents?: number;
  amountCents?: number;
  freeAboveCents?: number | null;
  etaText?: string;
  etaLabel?: string;
  estimatedDays?: string;
  [key: string]: unknown;
}

function InfoRow({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-4 py-2.5 text-sm">
      <span className="text-clay dark:text-zinc-500">{label}</span>
      <span className={mono ? "font-mono text-[13px] font-medium" : "font-medium"}>
        {value}
      </span>
    </div>
  );
}

function ManagedNote({ children }: { children: React.ReactNode }) {
  return (
    <p className="mt-3 rounded-lg bg-parchment/70 px-3 py-2 text-xs leading-relaxed text-clay dark:bg-white/5 dark:text-zinc-500">
      {children}
    </p>
  );
}

export default function AdminSettingsPage() {
  const shipping = useAdminQuery(
    () =>
      apiFetch<{ items?: ShippingMethodRow[] } | ShippingMethodRow[]>(
        "/checkout/shipping-methods",
      ),
    [],
  );
  const shippingRows: ShippingMethodRow[] = Array.isArray(shipping.data)
    ? shipping.data
    : (shipping.data?.items ?? []);

  const shippingColumns: Column<ShippingMethodRow>[] = [
    {
      key: "name",
      header: "Method",
      cell: (m) => (
        <span>
          <span className="block font-semibold text-ink dark:text-zinc-100">{m.name}</span>
          <span className="block text-xs text-clay dark:text-zinc-500">{m.code}</span>
        </span>
      ),
    },
    {
      key: "price",
      header: "Price",
      align: "right",
      cell: (m) =>
        typeof m.priceCents === "number"
          ? m.priceCents === 0
            ? "Free"
            : formatCents(m.priceCents)
          : typeof m.amountCents === "number"
            ? formatCents(m.amountCents)
            : "—",
    },
    {
      key: "freeAbove",
      header: "Free above",
      align: "right",
      cell: (m) =>
        typeof m.freeAboveCents === "number" ? formatCents(m.freeAboveCents) : "—",
    },
    {
      key: "eta",
      header: "Estimate",
      cell: (m) => m.etaText ?? m.etaLabel ?? m.estimatedDays ?? "—",
    },
  ];

  let apiHost = "—";
  try {
    apiHost = API_URL ? new URL(API_URL).host : "—";
  } catch {
    apiHost = API_URL ?? "—";
  }

  return (
    <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
      <Panel className="p-5">
        <h3 className="flex items-center gap-2 text-[11px] font-bold tracking-[0.16em] text-clay uppercase dark:text-zinc-500">
          <Store className="size-4" /> Store profile
        </h3>
        <div className="mt-2 divide-y divide-ink/5 dark:divide-white/5">
          <InfoRow label="Store name" value="VELORA" />
          <InfoRow label="Storefront" value="velora.fabwaseem.com" mono />
          <InfoRow label="API" value={apiHost} mono />
          <InfoRow label="Currency" value="USD ($)" />
          <InfoRow label="Free shipping threshold" value="$250" />
          <InfoRow label="Returns window" value="30 days" />
        </div>
        <ManagedNote>
          Identity, domains and currency live in the codebase and deployment config
          (Next metadata + API environment), so they stay consistent across environments.
          Storefront copy and announcement content are edited in the web app content
          files.
        </ManagedNote>
      </Panel>

      <Panel>
        <PanelHeader
          title="Shipping methods"
          sub="Live from the checkout API — exactly what customers are offered"
          action={<Truck className="size-5 text-clay" />}
        />
        <DataTable
          rows={shippingRows}
          columns={shippingColumns}
          rowKey={(m) => m.code}
          loading={shipping.loading}
          error={shipping.error}
          onRetry={shipping.reload}
          emptyTitle="No shipping methods returned"
          emptySub="The checkout API did not return any shipping methods."
        />
        <div className="px-5 pb-5">
          <ManagedNote>
            Shipping zones, rates and tax rules are defined in the API's shipping
            configuration (seeded ShippingMethod records + pricing module). A write API
            for these is on the backend gap list in the admin handover doc.
          </ManagedNote>
        </div>
      </Panel>

      <Panel className="p-5">
        <h3 className="flex items-center gap-2 text-[11px] font-bold tracking-[0.16em] text-clay uppercase dark:text-zinc-500">
          <CreditCard className="size-4" /> Payments
        </h3>
        <div className="mt-2 divide-y divide-ink/5 dark:divide-white/5">
          <InfoRow label="Provider" value="Stripe (Payment Intents)" />
          <InfoRow label="Refunds" value="Issued from the order page" />
          <InfoRow label="Webhooks" value="Verified server-side" />
        </div>
        <ManagedNote>
          Payment keys are environment secrets on the API server (Coolify) and are never
          exposed to this console. Rotate them in the deployment environment, not here.
        </ManagedNote>
      </Panel>

      <Panel className="p-5">
        <h3 className="flex items-center gap-2 text-[11px] font-bold tracking-[0.16em] text-clay uppercase dark:text-zinc-500">
          <ServerCog className="size-4" /> Integrations & email
        </h3>
        <div className="mt-2 divide-y divide-ink/5 dark:divide-white/5">
          <InfoRow label="Transactional email" value="Resend (API env)" />
          <InfoRow label="Order confirmations" value="Sent by the API queue" />
          <InfoRow label="Sessions" value="Better Auth (database sessions)" />
          <InfoRow label="Audit logging" value="On — all admin actions" />
        </div>
        <ManagedNote>
          <Mail className="mr-1 inline size-3.5" />
          Email provider keys live with the API deployment. Every admin mutation in this
          console is written to the audit log — review it under{" "}
          <Link href="/admin/administration" className="font-semibold text-bronze-deep hover:underline dark:text-bronze-soft">
            Administration
          </Link>
          .
        </ManagedNote>
        <ManagedNote>
          <Globe className="mr-1 inline size-3.5" />
          Looking for something that is not here? The handover doc lists the settings
          endpoints that still need backend implementation (tax rules, shipping zone
          editor, store profile persistence).
        </ManagedNote>
      </Panel>
    </div>
  );
}
