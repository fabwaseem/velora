"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  Banknote,
  Package,
  ShoppingBag,
  Star,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Panel, PanelHeader, StatCard, StatusBadge } from "@/components/admin/bits";
import { BarList, DonutChart, RevenueChart } from "@/components/admin/charts";
import { useAdminQuery } from "@/components/admin/use-admin-query";
import {
  adminApi,
  formatCents,
  statusLabel,
  timeAgo,
} from "@/lib/services/admin";
import { cn } from "@/lib/utils";

const RANGES = [
  { days: 7, label: "7D" },
  { days: 30, label: "30D" },
  { days: 90, label: "90D" },
];

export default function AdminOverviewPage() {
  const [days, setDays] = useState(30);

  const stats = useAdminQuery(() => adminApi.stats());
  const revenue = useAdminQuery(() => adminApi.revenue(days * 2), [days]);
  const top = useAdminQuery(() => adminApi.topProducts(6));
  const recent = useAdminQuery(() => adminApi.orders({ page: 1, limit: 7 }));
  const lowStock = useAdminQuery(() => adminApi.lowStock(5));

  /** Split the doubled window: current period vs the previous one. */
  const comparison = useMemo(() => {
    if (!revenue.data) return null;
    const series = revenue.data.series;
    const current = series.slice(-days);
    const previous = series.slice(0, series.length - days);
    const sum = (pts: typeof series, key: "revenueCents" | "ordersCount") =>
      pts.reduce((s, p) => s + p[key], 0);
    const curRev = sum(current, "revenueCents");
    const prevRev = sum(previous, "revenueCents");
    const curOrd = sum(current, "ordersCount");
    const prevOrd = sum(previous, "ordersCount");
    const pct = (cur: number, prev: number) =>
      prev > 0 ? ((cur - prev) / prev) * 100 : null;
    return {
      current,
      curRev,
      curOrd,
      revDelta: pct(curRev, prevRev),
      ordDelta: pct(curOrd, prevOrd),
      aov: curOrd > 0 ? Math.round(curRev / curOrd) : 0,
      prevAov: prevOrd > 0 ? Math.round(prevRev / prevOrd) : 0,
      aovDelta: pct(curOrd > 0 ? curRev / curOrd : 0, prevOrd > 0 ? prevRev / prevOrd : 0),
    };
  }, [revenue.data, days]);

  const s = stats.data;
  const statusData = useMemo(() => {
    if (!s) return [];
    return Object.entries(s.ordersByStatus)
      .filter(([, v]) => v > 0)
      .sort((a, b) => b[1] - a[1])
      .map(([label, value]) => ({ label: statusLabel(label), value }));
  }, [s]);

  const conversion =
    s && s.ordersTotal > 0
      ? ((Object.entries(s.ordersByStatus)
          .filter(([k]) => ["PAID", "PROCESSING", "SHIPPED", "OUT_FOR_DELIVERY", "DELIVERED"].includes(k))
          .reduce((sum, [, v]) => sum + v, 0) /
          s.ordersTotal) *
          100)
      : 0;

  return (
    <div className="space-y-5">
      {/* Stat cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {s ? (
          <>
            <StatCard
              label="Revenue (period)"
              value={formatCents(comparison?.curRev ?? s.revenueCents)}
              sub={`vs previous ${days} days`}
              icon={Banknote}
              deltaPct={comparison?.revDelta ?? null}
            />
            <StatCard
              label="Orders (period)"
              value={(comparison?.curOrd ?? s.ordersCount).toLocaleString()}
              sub={`${s.ordersToday} placed today`}
              icon={ShoppingBag}
              deltaPct={comparison?.ordDelta ?? null}
            />
            <StatCard
              label="Avg. order value"
              value={formatCents(comparison?.aov ?? s.averageOrderValueCents)}
              sub="per paid order"
              icon={Package}
              deltaPct={comparison?.aovDelta ?? null}
            />
            <StatCard
              label="Customers"
              value={s.customersTotal.toLocaleString()}
              sub={`${conversion.toFixed(1)}% of orders reach paid states`}
              icon={Users}
            />
          </>
        ) : (
          Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-[132px] rounded-2xl dark:bg-white/6" />
          ))
        )}
      </div>

      {/* Alerts strip */}
      {s && (s.lowStockCount > 0 || s.pendingReviewsCount > 0) ? (
        <div className="flex flex-wrap gap-3">
          {s.lowStockCount > 0 ? (
            <Link
              href="/admin/inventory"
              className="flex min-w-0 flex-1 items-center gap-3 rounded-xl border border-amber-600/25 bg-amber-500/8 px-4 py-3 transition-colors hover:bg-amber-500/12"
            >
              <AlertTriangle className="size-5 shrink-0 text-amber-700 dark:text-amber-400" />
              <p className="flex-1 text-sm text-ink dark:text-zinc-200">
                <strong>{s.lowStockCount} variants</strong> are at or below 5 units in
                stock.
              </p>
              <ArrowRight className="size-4 text-amber-700 dark:text-amber-400" />
            </Link>
          ) : null}
          {s.pendingReviewsCount > 0 ? (
            <Link
              href="/admin/reviews?status=PENDING"
              className="flex min-w-0 flex-1 items-center gap-3 rounded-xl border border-sky-600/25 bg-sky-500/8 px-4 py-3 transition-colors hover:bg-sky-500/12"
            >
              <Star className="size-5 shrink-0 text-sky-700 dark:text-sky-400" />
              <p className="flex-1 text-sm text-ink dark:text-zinc-200">
                <strong>{s.pendingReviewsCount} reviews</strong> are waiting for
                moderation.
              </p>
              <ArrowRight className="size-4 text-sky-700 dark:text-sky-400" />
            </Link>
          ) : null}
        </div>
      ) : null}

      {/* Revenue + order mix */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <Panel className="xl:col-span-2">
          <PanelHeader
            title="Revenue"
            sub={`Daily revenue, last ${days} days`}
            action={
              <div className="flex rounded-lg border border-ink/10 p-0.5 dark:border-white/10">
                {RANGES.map((r) => (
                  <button
                    key={r.days}
                    onClick={() => setDays(r.days)}
                    className={cn(
                      "rounded-md px-3 py-1.5 text-xs font-bold transition-all",
                      days === r.days
                        ? "bg-ink text-ivory dark:bg-zinc-100 dark:text-zinc-900"
                        : "text-clay hover:text-ink dark:text-zinc-500 dark:hover:text-zinc-200",
                    )}
                  >
                    {r.label}
                  </button>
                ))}
              </div>
            }
          />
          <div className="px-3 pb-4">
            {revenue.loading || !comparison ? (
              <Skeleton className="h-[240px] w-full dark:bg-white/6" />
            ) : (
              <RevenueChart series={comparison.current} />
            )}
          </div>
        </Panel>

        <Panel>
          <PanelHeader title="Orders by status" sub="All time distribution" />
          <div className="px-5 pb-5">
            {stats.loading ? (
              <Skeleton className="h-[190px] w-full dark:bg-white/6" />
            ) : (
              <DonutChart data={statusData} />
            )}
          </div>
        </Panel>
      </div>

      {/* Recent orders + top products + low stock */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <Panel className="xl:col-span-2">
          <PanelHeader
            title="Recent orders"
            sub="Latest activity across the store"
            action={
              <Button
                variant="ghost"
                size="sm"
                className="rounded-lg text-bronze-deep hover:text-bronze-deep dark:text-bronze-soft"
                render={<Link href="/admin/orders" />}
              >
                View all <ArrowRight className="size-3.5" />
              </Button>
            }
          />
          {/* Stacked list on small screens (table takes over at md+) */}
          <div className="md:hidden">
            {recent.loading
              ? Array.from({ length: 5 }).map((_, i) => (
                  <div
                    key={i}
                    className="border-t border-ink/5 px-5 py-3.5 first:border-0 dark:border-white/5"
                  >
                    <Skeleton className="h-5 w-full dark:bg-white/6" />
                  </div>
                ))
              : (recent.data?.items ?? []).map((order) => (
                  <div
                    key={order.id}
                    className="flex items-center gap-3 border-t border-ink/5 px-5 py-3.5 first:border-0 dark:border-white/5"
                  >
                    <div className="min-w-0 flex-1">
                      <Link
                        href={`/admin/orders/${order.orderNumber}`}
                        className="font-semibold text-ink hover:text-bronze-deep dark:text-zinc-100"
                      >
                        {order.orderNumber}
                      </Link>
                      <p className="truncate text-xs text-clay dark:text-zinc-500">
                        {order.email}
                      </p>
                      <p className="text-xs text-clay dark:text-zinc-500">
                        {timeAgo(order.createdAt)}
                      </p>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1.5">
                      <span className="font-semibold whitespace-nowrap text-ink dark:text-zinc-100">
                        {formatCents(order.totals.totalCents)}
                      </span>
                      <StatusBadge status={order.status} />
                    </div>
                  </div>
                ))}
          </div>
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full min-w-[520px] text-sm">
              <tbody>
                {recent.loading
                  ? Array.from({ length: 5 }).map((_, i) => (
                      <tr key={i} className="border-t border-ink/5 dark:border-white/5">
                        <td className="px-5 py-3.5" colSpan={4}>
                          <Skeleton className="h-5 w-full dark:bg-white/6" />
                        </td>
                      </tr>
                    ))
                  : (recent.data?.items ?? []).map((order) => (
                      <tr
                        key={order.id}
                        className="border-t border-ink/5 transition-colors first:border-0 hover:bg-parchment/60 dark:border-white/5 dark:hover:bg-white/3"
                      >
                        <td className="px-5 py-3.5">
                          <Link
                            href={`/admin/orders/${order.orderNumber}`}
                            className="font-semibold text-ink hover:text-bronze-deep dark:text-zinc-100"
                          >
                            {order.orderNumber}
                          </Link>
                          <p className="text-xs text-clay dark:text-zinc-500">
                            {order.email}
                          </p>
                        </td>
                        <td className="px-3 py-3.5 whitespace-nowrap">
                          <StatusBadge status={order.status} />
                        </td>
                        <td className="px-3 py-3.5 whitespace-nowrap text-clay dark:text-zinc-500">
                          {timeAgo(order.createdAt)}
                        </td>
                        <td className="px-5 py-3.5 text-right font-semibold whitespace-nowrap text-ink dark:text-zinc-100">
                          {formatCents(order.totals.totalCents)}
                        </td>
                      </tr>
                    ))}
              </tbody>
            </table>
          </div>
        </Panel>

        <div className="space-y-4">
          <Panel>
            <PanelHeader title="Top products" sub="By units sold" />
            <div className="px-5 pb-5">
              {top.loading ? (
                <Skeleton className="h-40 w-full dark:bg-white/6" />
              ) : (
                <BarList
                  items={(top.data ?? []).map((p) => ({
                    label: p.name,
                    value: p.unitsSold,
                    display: formatCents(p.revenueCents),
                    sub: `${p.unitsSold} sold · ${p.ordersCount ?? 0} orders`,
                  }))}
                />
              )}
            </div>
          </Panel>

          <Panel>
            <PanelHeader
              title="Low stock"
              sub="Variants at 5 units or fewer"
              action={
                <Button
                  variant="ghost"
                  size="sm"
                  className="rounded-lg text-bronze-deep hover:text-bronze-deep dark:text-bronze-soft"
                  render={<Link href="/admin/inventory" />}
                >
                  Manage <ArrowRight className="size-3.5" />
                </Button>
              }
            />
            <ul className="divide-y divide-ink/5 px-5 pb-4 dark:divide-white/5">
              {(lowStock.data?.items ?? []).slice(0, 5).map((item) => (
                <li key={item.variantId} className="flex items-center gap-3 py-2.5 text-sm">
                  <span
                    className={cn(
                      "flex h-6 min-w-8 items-center justify-center rounded-md px-1.5 text-xs font-bold",
                      item.stock === 0
                        ? "bg-oxblood/12 text-oxblood dark:text-red-300"
                        : "bg-amber-600/12 text-amber-800 dark:text-amber-300",
                    )}
                  >
                    {item.stock}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium text-ink dark:text-zinc-200">
                      {item.productName}
                    </span>
                    <span className="block text-xs text-clay dark:text-zinc-500">
                      {item.size} · {item.colorName} · {item.sku}
                    </span>
                  </span>
                </li>
              ))}
              {lowStock.data?.items.length === 0 ? (
                <li className="py-3 text-sm text-clay dark:text-zinc-500">
                  Stock levels look healthy.
                </li>
              ) : null}
            </ul>
          </Panel>
        </div>
      </div>
    </div>
  );
}
