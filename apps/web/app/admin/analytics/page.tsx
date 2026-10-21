"use client";

import { useMemo, useState } from "react";
import { Download, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Panel, PanelHeader, StatCard } from "@/components/admin/bits";
import { DataTable, type Column } from "@/components/admin/DataTable";
import { DonutChart, RevenueChart } from "@/components/admin/charts";
import { useAdminQuery } from "@/components/admin/use-admin-query";
import { adminApi, formatCents, statusLabel } from "@/lib/services/admin";
import { Banknote, ShoppingBag, Undo2, Wallet } from "lucide-react";
import { cn } from "@/lib/utils";
import type { TopProduct } from "@/lib/services/admin";

const RANGES = [
  { days: 7, label: "7 days" },
  { days: 30, label: "30 days" },
  { days: 90, label: "90 days" },
  { days: 365, label: "12 months" },
];

export default function AdminAnalyticsPage() {
  const [days, setDays] = useState(30);
  const [exporting, setExporting] = useState(false);

  const revenue = useAdminQuery(() => adminApi.revenue(days * 2), [days]);
  const top = useAdminQuery(() => adminApi.topProducts(15));
  const stats = useAdminQuery(() => adminApi.stats());

  const view = useMemo(() => {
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
      aov: curOrd > 0 ? Math.round(curRev / curOrd) : 0,
      revDelta: pct(curRev, prevRev),
      ordDelta: pct(curOrd, prevOrd),
      aovDelta: pct(
        curOrd > 0 ? curRev / curOrd : 0,
        prevOrd > 0 ? prevRev / prevOrd : 0,
      ),
      bestDay: current.reduce(
        (best, p) => (p.revenueCents > (best?.revenueCents ?? -1) ? p : best),
        current[0],
      ),
    };
  }, [revenue.data, days]);

  const statusData = useMemo(() => {
    if (!stats.data) return [];
    return Object.entries(stats.data.ordersByStatus)
      .filter(([, v]) => v > 0)
      .sort((a, b) => b[1] - a[1])
      .map(([label, value]) => ({ label: statusLabel(label), value }));
  }, [stats.data]);

  const returnRate = useMemo(() => {
    if (!stats.data) return null;
    const by = stats.data.ordersByStatus;
    const total = Object.values(by).reduce((s, v) => s + v, 0);
    const returns =
      (by["RETURN_REQUESTED"] ?? 0) + (by["RETURNED"] ?? 0) + (by["REFUNDED"] ?? 0);
    return total > 0 ? (returns / total) * 100 : 0;
  }, [stats.data]);

  const exportCsv = () => {
    if (!view) return;
    setExporting(true);
    const rows = [
      ["date", "revenue_usd", "orders"],
      ...view.current.map((p) => [
        p.date,
        (p.revenueCents / 100).toFixed(2),
        String(p.ordersCount),
      ]),
    ];
    const csv = rows.map((r) => r.join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `velora-revenue-${days}d.csv`;
    a.click();
    URL.revokeObjectURL(url);
    setExporting(false);
    toast.success("Report exported");
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex rounded-lg border border-ink/10 bg-white p-0.5 dark:border-white/10 dark:bg-zinc-900">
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
        <p className="text-[13px] text-clay dark:text-zinc-500">
          Deltas compare against the previous {days} days.
        </p>
        <Button
          variant="outline"
          onClick={exportCsv}
          disabled={exporting || !view}
          className="ml-auto h-9 rounded-lg bg-white dark:bg-zinc-900"
        >
          {exporting ? <Loader2 className="size-4 animate-spin" /> : <Download className="size-4" />}
          Export revenue CSV
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {view ? (
          <>
            <StatCard label="Revenue" value={formatCents(view.curRev)} icon={Banknote} deltaPct={view.revDelta} sub={`last ${days} days`} />
            <StatCard label="Orders" value={view.curOrd.toLocaleString()} icon={ShoppingBag} deltaPct={view.ordDelta} sub={`last ${days} days`} />
            <StatCard label="Avg. order value" value={formatCents(view.aov)} icon={Wallet} deltaPct={view.aovDelta} sub="per paid order" />
            <StatCard
              label="Return rate"
              value={returnRate !== null ? `${returnRate.toFixed(1)}%` : "—"}
              icon={Undo2}
              sub="of all orders, all time"
            />
          </>
        ) : (
          Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-[132px] rounded-2xl dark:bg-white/6" />
          ))
        )}
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <Panel className="xl:col-span-2">
          <PanelHeader
            title="Revenue trend"
            sub={
              view?.bestDay
                ? `Best day: ${view.bestDay.date} · ${formatCents(view.bestDay.revenueCents)}`
                : undefined
            }
          />
          <div className="px-3 pb-4">
            {revenue.loading || !view ? (
              <Skeleton className="h-[240px] w-full dark:bg-white/6" />
            ) : (
              <RevenueChart series={view.current} />
            )}
          </div>
        </Panel>
        <Panel>
          <PanelHeader title="Order mix" sub="All-time by status" />
          <div className="px-5 pb-5">
            {stats.loading ? (
              <Skeleton className="h-[190px] w-full dark:bg-white/6" />
            ) : (
              <DonutChart data={statusData} />
            )}
          </div>
        </Panel>
      </div>

      <Panel>
        <PanelHeader title="Top products" sub="Ranked by units sold across paid orders" />
        <DataTable
          rows={(top.data ?? []).map((p, i) => ({ ...p, rank: i + 1 }))}
          columns={
            [
              {
                key: "rank",
                header: "#",
                cell: (p) => (
                  <span className="font-display text-base font-semibold text-clay dark:text-zinc-500">
                    {p.rank}
                  </span>
                ),
              },
              {
                key: "product",
                header: "Product",
                cell: (p) => (
                  <span>
                    <span className="block font-semibold text-ink dark:text-zinc-100">{p.name}</span>
                    <span className="block text-xs text-clay dark:text-zinc-500">{p.productSlug}</span>
                  </span>
                ),
              },
              {
                key: "units",
                header: "Units sold",
                align: "right",
                sortable: true,
                sortValue: (p) => p.unitsSold,
                cell: (p) => p.unitsSold.toLocaleString(),
              },
              {
                key: "orders",
                header: "Orders",
                align: "right",
                sortable: true,
                sortValue: (p) => p.ordersCount ?? 0,
                cell: (p) => (p.ordersCount ?? 0).toLocaleString(),
              },
              {
                key: "revenue",
                header: "Revenue",
                align: "right",
                sortable: true,
                sortValue: (p) => p.revenueCents,
                cell: (p) => <span className="font-semibold">{formatCents(p.revenueCents)}</span>,
              },
            ] as Column<TopProduct & { rank: number }>[]
          }
          rowKey={(p) => p.productSlug}
          loading={top.loading}
          error={top.error}
          onRetry={top.reload}
          emptyTitle="No sales yet"
          emptySub="Top products will appear once paid orders come in."
        />
      </Panel>
    </div>
  );
}
