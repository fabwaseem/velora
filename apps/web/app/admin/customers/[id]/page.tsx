"use client";

import { use, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Ban, Loader2, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ConfirmDialog, ErrorState, Panel, PanelHeader, StatCard, StatusBadge, segmentOf } from "@/components/admin/bits";
import { DataTable, type Column } from "@/components/admin/DataTable";
import { useAdminQuery } from "@/components/admin/use-admin-query";
import { adminApi, formatCents, formatDateTime } from "@/lib/services/admin";
import { Banknote, ShoppingBag, Wallet } from "lucide-react";
import type { OrderDto } from "@repo/contracts";

function initials(name: string): string {
  return name
    .split(" ")
    .map((p) => p.charAt(0))
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

export default function AdminCustomerDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const customer = useAdminQuery(() => adminApi.customer(id), [id]);
  const c = customer.data;
  const orders = useAdminQuery(
    () => (c ? adminApi.orders({ email: c.email, limit: 25 }) : Promise.resolve(null)),
    [c?.email],
  );

  const [role, setRole] = useState<string>("");
  const [roleBusy, setRoleBusy] = useState(false);
  const [confirmDisable, setConfirmDisable] = useState(false);

  if (customer.loading) {
    return <p className="py-10 text-center text-sm text-clay">Loading customer…</p>;
  }
  if (customer.error || !c) {
    return (
      <ErrorState message={customer.error ?? "Customer not found"} onRetry={customer.reload} />
    );
  }

  const effectiveRole = role || c.role;
  const seg = segmentOf(c);
  const orderRows = orders.data?.items ?? [];
  const aov =
    orderRows.length > 0
      ? Math.round(
          orderRows.reduce((s, o) => s + o.totals.totalCents, 0) / orderRows.length,
        )
      : 0;

  const orderColumns: Column<OrderDto>[] = [
    {
      key: "order",
      header: "Order",
      cell: (o) => (
        <Link
          href={`/admin/orders/${o.orderNumber}`}
          className="font-semibold text-ink hover:text-bronze-deep dark:text-zinc-100"
        >
          {o.orderNumber}
        </Link>
      ),
    },
    {
      key: "date",
      header: "Date",
      cell: (o) => (
        <span className="whitespace-nowrap text-clay dark:text-zinc-400">
          {formatDateTime(o.createdAt)}
        </span>
      ),
    },
    { key: "status", header: "Status", cell: (o) => <StatusBadge status={o.status} /> },
    {
      key: "payment",
      header: "Payment",
      cell: (o) =>
        o.paymentStatus ? (
          <StatusBadge status={o.paymentStatus} kind="payment" />
        ) : (
          "—"
        ),
    },
    {
      key: "total",
      header: "Total",
      align: "right",
      cell: (o) => (
        <span className="font-semibold">{formatCents(o.totals.totalCents)}</span>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <Link
          href="/admin/customers"
          className="flex items-center gap-1.5 text-sm font-medium text-clay transition-colors hover:text-ink dark:hover:text-zinc-100"
        >
          <ArrowLeft className="size-4" /> Customers
        </Link>
        <span className="text-clay">/</span>
        <span className="text-sm font-semibold text-ink dark:text-zinc-100">{c.name}</span>
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <Panel className="p-5">
          <div className="flex items-center gap-4">
            <Avatar className="size-14">
              <AvatarFallback className="bg-parchment text-base font-bold text-bronze-deep dark:bg-white/8 dark:text-bronze-soft">
                {initials(c.name)}
              </AvatarFallback>
            </Avatar>
            <div className="min-w-0">
              <p className="truncate font-display text-xl font-semibold text-ink dark:text-zinc-50">
                {c.name}
              </p>
              <p className="truncate text-sm text-clay dark:text-zinc-500">{c.email}</p>
              <p className="mt-1 flex flex-wrap gap-1.5">
                <span className="rounded-full bg-ink/6 px-2 py-0.5 text-[11px] font-bold dark:bg-white/8">
                  {seg.label} segment
                </span>
                {c.disabled ? (
                  <span className="rounded-full bg-oxblood/12 px-2 py-0.5 text-[11px] font-bold text-oxblood dark:text-red-300">
                    Disabled
                  </span>
                ) : null}
              </p>
            </div>
          </div>
          <dl className="mt-5 space-y-2 border-t border-ink/8 pt-4 text-sm dark:border-white/8">
            <div className="flex justify-between">
              <dt className="text-clay dark:text-zinc-500">Joined</dt>
              <dd className="font-medium">{formatDateTime(c.createdAt)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-clay dark:text-zinc-500">Last order</dt>
              <dd className="font-medium">
                {c.lastOrderAt ? formatDateTime(c.lastOrderAt) : "Never"}
              </dd>
            </div>
            {c.phone ? (
              <div className="flex justify-between">
                <dt className="text-clay dark:text-zinc-500">Phone</dt>
                <dd className="font-medium">{c.phone}</dd>
              </div>
            ) : null}
          </dl>

          <div className="mt-5 space-y-3 border-t border-ink/8 pt-4 dark:border-white/8">
            <p className="flex items-center gap-2 text-[11px] font-bold tracking-[0.16em] text-clay uppercase dark:text-zinc-500">
              <ShieldCheck className="size-4" /> Access controls
            </p>
            <div className="flex items-center gap-2">
              <Select
                items={[
                  { value: "CUSTOMER", label: "Customer" },
                  { value: "ADMIN", label: "Admin" },
                ]}
                value={effectiveRole}
                onValueChange={(v) => setRole(v ?? c.role)}
              >
                <SelectTrigger className="h-10 flex-1 rounded-lg bg-white dark:bg-zinc-900">
                  <SelectValue>
                    {effectiveRole === "ADMIN" ? "Admin" : "Customer"}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="CUSTOMER">Customer</SelectItem>
                  <SelectItem value="ADMIN">Admin</SelectItem>
                </SelectContent>
              </Select>
              <Button
                disabled={roleBusy || effectiveRole === c.role}
                onClick={async () => {
                  setRoleBusy(true);
                  try {
                    await adminApi.setCustomerRole(
                      id,
                      effectiveRole as "CUSTOMER" | "ADMIN",
                    );
                    toast.success(`Role updated to ${effectiveRole}`);
                    setRole("");
                    customer.reload();
                  } catch (err) {
                    toast.error(err instanceof Error ? err.message : "Role change failed");
                  } finally {
                    setRoleBusy(false);
                  }
                }}
                className="h-10 rounded-lg"
              >
                {roleBusy ? <Loader2 className="size-4 animate-spin" /> : "Save role"}
              </Button>
            </div>
            <Button
              variant="outline"
              onClick={() => setConfirmDisable(true)}
              className={
                c.disabled
                  ? "h-10 w-full rounded-lg border-emerald-700/30 text-emerald-800 hover:bg-emerald-700/5 dark:text-emerald-300"
                  : "h-10 w-full rounded-lg border-oxblood/30 text-oxblood hover:bg-oxblood/5 hover:text-oxblood"
              }
            >
              <Ban className="size-4" />
              {c.disabled ? "Re-enable account" : "Disable account"}
            </Button>
            <p className="text-xs leading-relaxed text-clay dark:text-zinc-500">
              Disabling signs the customer out everywhere immediately. You cannot change
              your own role or disable your own account — the API rejects it.
            </p>
          </div>
        </Panel>

        <div className="space-y-4 xl:col-span-2">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <StatCard label="Lifetime value" value={formatCents(c.totalSpentCents)} icon={Banknote} />
            <StatCard label="Orders" value={c.ordersCount.toLocaleString()} icon={ShoppingBag} />
            <StatCard label="Avg. order (recent)" value={formatCents(aov)} icon={Wallet} />
          </div>

          <Panel>
            <PanelHeader
              title="Order history"
              sub="Recent orders for this email address"
            />
            <DataTable
              rows={orderRows}
              columns={orderColumns}
              rowKey={(o) => o.id}
              loading={orders.loading}
              error={orders.error}
              onRetry={orders.reload}
              emptyTitle="No orders yet"
              emptySub="This customer has not placed an order."
            />
          </Panel>

          <Panel className="p-5">
            <h3 className="text-[11px] font-bold tracking-[0.16em] text-clay uppercase dark:text-zinc-500">
              Addresses
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-clay dark:text-zinc-500">
              Saved address-book entries are managed by the customer in their account.
              Delivery addresses used for each order are snapshotted on the order itself —
              open any order above to see the address it shipped to.
            </p>
          </Panel>
        </div>
      </div>

      <ConfirmDialog
        open={confirmDisable}
        onOpenChange={setConfirmDisable}
        title={c.disabled ? "Re-enable account?" : "Disable account?"}
        description={
          c.disabled
            ? `${c.name} will be able to sign in again.`
            : `${c.name} will be signed out everywhere and blocked from signing in until re-enabled.`
        }
        confirmLabel={c.disabled ? "Re-enable" : "Disable account"}
        onConfirm={async () => {
          try {
            await adminApi.setCustomerDisabled(id, !c.disabled);
            toast.success(c.disabled ? "Account re-enabled" : "Account disabled");
            setConfirmDisable(false);
            customer.reload();
          } catch (err) {
            toast.error(err instanceof Error ? err.message : "Action failed");
          }
        }}
      />
    </div>
  );
}
