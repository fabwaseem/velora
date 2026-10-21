"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Ban, Search, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Input } from "@/components/ui/input";
import { ConfirmDialog, Panel, segmentOf } from "@/components/admin/bits";
import { DataTable, type Column } from "@/components/admin/DataTable";
import { useAdminQuery } from "@/components/admin/use-admin-query";
import { adminApi, formatCents, formatDateTime } from "@/lib/services/admin";
import { cn } from "@/lib/utils";
import type { CustomerDto } from "@repo/contracts";

type Row = CustomerDto & { disabled?: boolean };

const PAGE_LIMIT = 14;

function initials(name: string): string {
  return name
    .split(" ")
    .map((p) => p.charAt(0))
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

export default function AdminCustomersPage() {
  const router = useRouter();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [disableTarget, setDisableTarget] = useState<Row | null>(null);

  const list = useAdminQuery(
    () =>
      adminApi.customers({
        page,
        limit: PAGE_LIMIT,
        q: debouncedSearch || undefined,
      }),
    [page, debouncedSearch],
  );

  const onSearch = (value: string) => {
    setSearch(value);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      setDebouncedSearch(value.trim());
      setPage(1);
    }, 300);
  };

  const columns: Column<Row>[] = [
    {
      key: "customer",
      header: "Customer",
      sortable: true,
      sortValue: (c) => c.name.toLowerCase(),
      cell: (c) => (
        <span className="flex min-w-52 items-center gap-3">
          <Avatar className="size-9">
            <AvatarFallback className="bg-parchment text-[11px] font-bold text-bronze-deep dark:bg-white/8 dark:text-bronze-soft">
              {initials(c.name)}
            </AvatarFallback>
          </Avatar>
          <span className="min-w-0">
            <span className="flex items-center gap-2 font-semibold text-ink dark:text-zinc-100">
              <span className="max-w-44 truncate">{c.name}</span>
              {c.role === "ADMIN" ? (
                <span className="flex items-center gap-1 rounded-full bg-ink px-2 py-0.5 text-[10px] font-bold tracking-wide text-ivory uppercase dark:bg-zinc-100 dark:text-zinc-900">
                  <ShieldCheck className="size-3" /> Admin
                </span>
              ) : null}
              {c.disabled ? (
                <span className="rounded-full bg-oxblood/12 px-2 py-0.5 text-[10px] font-bold tracking-wide text-oxblood uppercase dark:text-red-300">
                  Disabled
                </span>
              ) : null}
            </span>
            <span className="block max-w-56 truncate text-xs text-clay dark:text-zinc-500">
              {c.email}
            </span>
          </span>
        </span>
      ),
    },
    {
      key: "segment",
      header: "Segment",
      cell: (c) => {
        const seg = segmentOf(c);
        return (
          <span className={cn("rounded-full px-2.5 py-1 text-[11px] font-bold", seg.tone)}>
            {seg.label}
          </span>
        );
      },
    },
    {
      key: "orders",
      header: "Orders",
      align: "right",
      sortable: true,
      sortValue: (c) => c.ordersCount,
      cell: (c) => c.ordersCount.toLocaleString(),
    },
    {
      key: "ltv",
      header: "Lifetime value",
      align: "right",
      sortable: true,
      sortValue: (c) => c.totalSpentCents,
      cell: (c) => (
        <span className="font-semibold whitespace-nowrap">
          {formatCents(c.totalSpentCents)}
        </span>
      ),
    },
    {
      key: "joined",
      header: "Joined",
      sortable: true,
      sortValue: (c) => c.createdAt,
      cell: (c) => (
        <span className="whitespace-nowrap text-clay dark:text-zinc-400">
          {formatDateTime(c.createdAt)}
        </span>
      ),
    },
    {
      key: "lastOrder",
      header: "Last order",
      cell: (c) => (
        <span className="whitespace-nowrap text-clay dark:text-zinc-400">
          {c.lastOrderAt ? formatDateTime(c.lastOrderAt) : "Never"}
        </span>
      ),
    },
    {
      key: "actions",
      header: "",
      align: "right",
      cell: (c) => (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setDisableTarget(c);
          }}
          className={cn(
            "flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors",
            c.disabled
              ? "text-emerald-800 hover:bg-emerald-700/10 dark:text-emerald-300"
              : "text-oxblood hover:bg-oxblood/8",
          )}
        >
          <Ban className="size-3.5" />
          {c.disabled ? "Re-enable" : "Disable"}
        </button>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <div className="relative max-w-xs">
        <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-clay" />
        <Input
          value={search}
          onChange={(e) => onSearch(e.target.value)}
          placeholder="Search name or email…"
          className="h-10 rounded-lg bg-white pl-9 dark:bg-zinc-900"
        />
      </div>

      <Panel>
        <DataTable
          rows={(list.data?.items ?? []) as Row[]}
          columns={columns}
          rowKey={(c) => c.id}
          loading={list.loading}
          error={list.error}
          onRetry={list.reload}
          emptyTitle="No customers found"
          emptySub="Try a different search."
          onRowClick={(c) => router.push(`/admin/customers/${c.id}`)}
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

      <ConfirmDialog
        open={disableTarget !== null}
        onOpenChange={(o) => !o && setDisableTarget(null)}
        title={disableTarget?.disabled ? "Re-enable account?" : "Disable account?"}
        description={
          disableTarget?.disabled ? (
            <>
              <strong>{disableTarget?.name}</strong> will be able to sign in again.
            </>
          ) : (
            <>
              <strong>{disableTarget?.name}</strong> will be signed out everywhere and
              blocked from signing in until re-enabled. Their orders and data are kept.
            </>
          )
        }
        confirmLabel={disableTarget?.disabled ? "Re-enable" : "Disable account"}
        onConfirm={async () => {
          if (!disableTarget) return;
          try {
            await adminApi.setCustomerDisabled(disableTarget.id, !disableTarget.disabled);
            toast.success(
              disableTarget.disabled ? "Account re-enabled" : "Account disabled",
            );
            setDisableTarget(null);
            list.reload();
          } catch (err) {
            toast.error(err instanceof Error ? err.message : "Action failed");
          }
        }}
      />
    </div>
  );
}
