"use client";

import { useState } from "react";
import Link from "next/link";
import { ExternalLink, PackageCheck } from "lucide-react";
import { toast } from "sonner";
import { Panel } from "@/components/admin/bits";
import { DataTable, type Column } from "@/components/admin/DataTable";
import { useAdminQuery } from "@/components/admin/use-admin-query";
import {
  adminApi,
  formatCents,
  formatDateTime,
  statusLabel,
  type ReturnRequestDto,
} from "@/lib/services/admin";
import { cn } from "@/lib/utils";

const PAGE_LIMIT = 14;
const STATUS_TABS = ["REQUESTED", "APPROVED", "RECEIVED", "REFUNDED", "REJECTED"];

function itemsSummary(items: unknown): string {
  if (Array.isArray(items)) {
    if (items.length === 0) return "—";
    const names = items
      .map((i) =>
        typeof i === "object" && i !== null && "name" in i
          ? String((i as { name: unknown }).name)
          : null,
      )
      .filter(Boolean);
    return names.length > 0
      ? `${names.slice(0, 2).join(", ")}${names.length > 2 ? ` +${names.length - 2}` : ""}`
      : `${items.length} item(s)`;
  }
  return "—";
}

export default function AdminReturnsPage() {
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState("REQUESTED");
  const [busyId, setBusyId] = useState<string | null>(null);

  const list = useAdminQuery(
    () => adminApi.returns({ page, limit: PAGE_LIMIT, status }),
    [page, status],
  );

  const completeReturn = async (row: ReturnRequestDto) => {
    setBusyId(row.id);
    try {
      await adminApi.completeReturn(row.orderNumber);
      toast.success(`Return for ${row.orderNumber} completed — ready to refund`);
      list.reload();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not complete return");
    } finally {
      setBusyId(null);
    }
  };

  const columns: Column<ReturnRequestDto>[] = [
    {
      key: "order",
      header: "Order",
      cell: (r) => (
        <span>
          <Link
            href={`/admin/orders/${r.orderNumber}`}
            className="font-semibold text-ink hover:text-bronze-deep dark:text-zinc-100"
          >
            {r.orderNumber}
          </Link>
          <span className="block text-xs text-clay dark:text-zinc-500">
            {formatDateTime(r.createdAt)}
          </span>
        </span>
      ),
    },
    {
      key: "customer",
      header: "Customer",
      cell: (r) => (
        <span>
          <span className="block font-medium text-ink dark:text-zinc-200">{r.customerName}</span>
          <span className="block max-w-48 truncate text-xs text-clay dark:text-zinc-500">
            {r.customerEmail}
          </span>
        </span>
      ),
    },
    {
      key: "items",
      header: "Items",
      cell: (r) => (
        <span className="block max-w-64 truncate text-clay dark:text-zinc-400">
          {itemsSummary(r.items)}
        </span>
      ),
    },
    {
      key: "reason",
      header: "Reason",
      cell: (r) => (
        <span className="block max-w-56 truncate text-clay dark:text-zinc-400" title={r.reason}>
          {r.reason}
        </span>
      ),
    },
    {
      key: "refund",
      header: "Refund",
      align: "right",
      cell: (r) =>
        r.refundCents ? (
          <span className="font-semibold">{formatCents(r.refundCents)}</span>
        ) : (
          <span className="text-clay">—</span>
        ),
    },
    {
      key: "status",
      header: "Status",
      cell: (r) => (
        <span className="inline-flex rounded-full bg-orange-600/12 px-2.5 py-1 text-[11px] font-bold text-orange-800 dark:text-orange-300">
          {statusLabel(r.status)}
        </span>
      ),
    },
    {
      key: "actions",
      header: "",
      align: "right",
      cell: (r) => (
        <span className="flex items-center justify-end gap-1.5">
          {r.orderStatus === "RETURN_REQUESTED" ? (
            <button
              type="button"
              disabled={busyId === r.id}
              onClick={() => completeReturn(r)}
              className="flex items-center gap-1.5 rounded-lg bg-ink px-2.5 py-1.5 text-xs font-semibold text-ivory transition-colors hover:bg-bronze-deep disabled:opacity-50 dark:bg-zinc-100 dark:text-zinc-900"
            >
              <PackageCheck className="size-3.5" />
              {busyId === r.id ? "Working…" : "Complete return"}
            </button>
          ) : null}
          {r.orderStatus === "RETURNED" ? (
            <Link
              href={`/admin/orders/${r.orderNumber}`}
              className="flex items-center gap-1.5 rounded-lg bg-oxblood px-2.5 py-1.5 text-xs font-semibold text-ivory transition-opacity hover:opacity-90"
            >
              Issue refund
            </Link>
          ) : null}
          <Link
            href={`/admin/orders/${r.orderNumber}`}
            aria-label="Open order"
            className="rounded-lg p-2 text-clay transition-colors hover:bg-parchment hover:text-ink dark:hover:bg-white/8 dark:hover:text-zinc-100"
          >
            <ExternalLink className="size-4" />
          </Link>
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex gap-1.5 overflow-x-auto">
          {STATUS_TABS.map((s) => (
            <button
              key={s}
              onClick={() => {
                setStatus(s);
                setPage(1);
              }}
              className={cn(
                "shrink-0 rounded-full border px-3 py-1.5 text-[12.5px] font-semibold whitespace-nowrap transition-all",
                status === s
                  ? "border-ink bg-ink text-ivory dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-900"
                  : "border-ink/12 bg-white text-ink hover:border-ink/35 dark:border-white/12 dark:bg-zinc-900 dark:text-zinc-300",
              )}
            >
              {statusLabel(s)}
            </button>
          ))}
        </div>
        <p className="ml-auto hidden text-[13px] text-clay lg:block dark:text-zinc-500">
          Completing a return moves the order to Returned; refunds are issued from the
          order page.
        </p>
      </div>

      <Panel>
        <DataTable
          rows={list.data?.items ?? []}
          columns={columns}
          rowKey={(r) => r.id}
          loading={list.loading}
          error={list.error}
          onRetry={list.reload}
          emptyTitle={`No ${statusLabel(status).toLowerCase()} returns`}
          emptySub="Return requests in this state will appear here."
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
