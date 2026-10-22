"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Panel, StatusBadge } from "@/components/admin/bits";
import { DataTable, type Column } from "@/components/admin/DataTable";
import { useAdminQuery } from "@/components/admin/use-admin-query";
import { adminApi, formatCents, formatDateTime, statusLabel } from "@/lib/services/admin";
import { cn } from "@/lib/utils";
import type { OrderDto } from "@repo/contracts";

const PAGE_LIMIT = 14;
const STATUS_FILTERS = [
  "ALL",
  "PENDING_PAYMENT",
  "PAID",
  "PROCESSING",
  "SHIPPED",
  "OUT_FOR_DELIVERY",
  "DELIVERED",
  "RETURN_REQUESTED",
  "RETURNED",
  "REFUNDED",
  "CANCELLED",
];

export default function AdminOrdersPage() {
  const router = useRouter();
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState("ALL");
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const stats = useAdminQuery(() => adminApi.stats());
  const list = useAdminQuery(
    () =>
      adminApi.orders({
        page,
        limit: PAGE_LIMIT,
        status: status === "ALL" ? undefined : status,
        q: debouncedSearch || undefined,
        from: from || undefined,
        to: to || undefined,
      }),
    [page, status, debouncedSearch, from, to],
  );

  const onSearch = (value: string) => {
    setSearch(value);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      setDebouncedSearch(value.trim());
      setPage(1);
    }, 300);
  };

  const columns: Column<OrderDto>[] = [
    {
      key: "order",
      header: "Order",
      sortable: true,
      sortValue: (o) => o.orderNumber,
      cell: (o) => (
        <span>
          <span className="block font-semibold text-ink dark:text-zinc-100">
            {o.orderNumber}
          </span>
          <span className="block max-w-52 truncate text-xs text-clay dark:text-zinc-500">
            {o.email}
          </span>
        </span>
      ),
    },
    {
      key: "date",
      header: "Date",
      sortable: true,
      sortValue: (o) => o.createdAt,
      cell: (o) => (
        <span className="whitespace-nowrap text-clay dark:text-zinc-400">
          {formatDateTime(o.createdAt)}
        </span>
      ),
    },
    {
      key: "items",
      header: "Items",
      align: "center",
      sortable: true,
      sortValue: (o) => o.items.reduce((s, i) => s + i.qty, 0),
      cell: (o) => o.items.reduce((s, i) => s + i.qty, 0),
    },
    {
      key: "payment",
      header: "Payment",
      cell: (o) =>
        o.paymentStatus ? (
          <StatusBadge status={o.paymentStatus} kind="payment" />
        ) : (
          <span className="text-clay">—</span>
        ),
    },
    {
      key: "status",
      header: "Fulfilment",
      cell: (o) => <StatusBadge status={o.status} />,
    },
    {
      key: "total",
      header: "Total",
      align: "right",
      sortable: true,
      sortValue: (o) => o.totals.totalCents,
      cell: (o) => (
        <span className="font-semibold whitespace-nowrap">{formatCents(o.totals.totalCents)}</span>
      ),
    },
  ];

  const counts = stats.data?.ordersByStatus ?? {};
  const totalAll = Object.values(counts).reduce((s, v) => s + v, 0);

  return (
    <div className="space-y-4">
      <div className="flex gap-1.5 overflow-x-auto pb-1">
        {STATUS_FILTERS.map((s) => {
          const count = s === "ALL" ? totalAll : (counts[s] ?? 0);
          const active = status === s;
          return (
            <button
              key={s}
              onClick={() => {
                setStatus(s);
                setPage(1);
              }}
              className={cn(
                "flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-2.5 text-[12.5px] font-semibold whitespace-nowrap transition-all",
                active
                  ? "border-ink bg-ink text-ivory dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-900"
                  : "border-ink/12 bg-white text-ink hover:border-ink/35 dark:border-white/12 dark:bg-zinc-900 dark:text-zinc-300",
              )}
            >
              {s === "ALL" ? "All orders" : statusLabel(s)}
              <span
                className={cn(
                  "rounded-full px-1.5 text-[11px]",
                  active ? "bg-white/20 dark:bg-zinc-900/10" : "bg-ink/6 dark:bg-white/8",
                )}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center gap-2.5">
        <div className="relative min-w-0 flex-1 basis-52 sm:max-w-xs">
          <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-clay" />
          <Input
            value={search}
            onChange={(e) => onSearch(e.target.value)}
            placeholder="Search order number or email…"
            className="h-10 rounded-lg bg-white pl-9 dark:bg-zinc-900"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2 text-sm text-clay sm:flex-nowrap dark:text-zinc-500">
          <Input
            type="date"
            value={from}
            onChange={(e) => {
              setFrom(e.target.value);
              setPage(1);
            }}
            className="h-10 w-40 min-w-[140px] flex-1 rounded-lg bg-white sm:flex-none dark:bg-zinc-900"
            aria-label="From date"
          />
          <span>→</span>
          <Input
            type="date"
            value={to}
            onChange={(e) => {
              setTo(e.target.value);
              setPage(1);
            }}
            className="h-10 w-40 min-w-[140px] flex-1 rounded-lg bg-white sm:flex-none dark:bg-zinc-900"
            aria-label="To date"
          />
          {(from || to) && (
            <button
              onClick={() => {
                setFrom("");
                setTo("");
              }}
              className="font-semibold text-bronze-deep hover:underline dark:text-bronze-soft"
            >
              Clear
            </button>
          )}
        </div>
      </div>

      <Panel>
        <DataTable
          rows={list.data?.items ?? []}
          columns={columns}
          rowKey={(o) => o.id}
          loading={list.loading}
          error={list.error}
          onRetry={list.reload}
          emptyTitle="No orders match"
          emptySub="Adjust the status filter, search, or date range."
          onRowClick={(o) => router.push(`/admin/orders/${o.orderNumber}`)}
          pagination={
            list.data
              ? {
                  page: list.data.page,
                  totalPages: list.data.totalPages,
                  total: list.data.total,
                  limit: list.data.limit,
                  onPageChange: setPage,
                }
              : undefined
          }
        />
      </Panel>
    </div>
  );
}
