"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Download,
  ExternalLink,
  Loader2,
  Pencil,
  Plus,
  Search,
  Trash2,
  Upload,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ConfirmDialog, Panel, RatingStars } from "@/components/admin/bits";
import { DataTable, type Column } from "@/components/admin/DataTable";
import { useAdminQuery } from "@/components/admin/use-admin-query";
import { adminApi, formatCents } from "@/lib/services/admin";
import type { ProductListItemDto } from "@repo/contracts";

type Row = ProductListItemDto & { active?: boolean };

const PAGE_LIMIT = 12;

function downloadCsv(filename: string, rows: string[][]) {
  const csv = rows
    .map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(","))
    .join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

/** Tiny CSV parser (handles quoted cells + commas inside quotes). */
function parseCsv(text: string): Record<string, string>[] {
  const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length < 2) return [];
  const splitLine = (line: string): string[] => {
    const cells: string[] = [];
    let cur = "";
    let quoted = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (quoted) {
        if (ch === '"' && line[i + 1] === '"') {
          cur += '"';
          i++;
        } else if (ch === '"') quoted = false;
        else cur += ch;
      } else if (ch === '"') quoted = true;
      else if (ch === ",") {
        cells.push(cur.trim());
        cur = "";
      } else cur += ch;
    }
    cells.push(cur.trim());
    return cells;
  };
  const headers = splitLine(lines[0] ?? "").map((h) => h.toLowerCase());
  return lines.slice(1).map((line) => {
    const cells = splitLine(line);
    const row: Record<string, string> = {};
    headers.forEach((h, i) => {
      row[h] = cells[i] ?? "";
    });
    return row;
  });
}

const STATUS_FILTERS = [
  { value: "active", label: "Active" },
  { value: "inactive", label: "Inactive" },
  { value: "all", label: "All" },
] as const;

export default function AdminProductsPage() {
  const router = useRouter();
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState<string>("active");
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [deleteTarget, setDeleteTarget] = useState<{
    row: Row;
    permanent: boolean;
  } | null>(null);
  const [bulkBusy, setBulkBusy] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [importing, setImporting] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const list = useAdminQuery(
    () =>
      adminApi.products({
        page,
        limit: PAGE_LIMIT,
        q: debouncedSearch || undefined,
        status: statusFilter,
      }),
    [page, debouncedSearch, statusFilter],
  );

  const restore = async (row: Row) => {
    try {
      await adminApi.updateProduct(row.id, { active: true });
      toast.success(`${row.name} restored to the storefront`);
      list.reload();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Restore failed");
    }
  };

  const onSearch = (value: string) => {
    setSearch(value);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      setDebouncedSearch(value.trim());
      setPage(1);
    }, 300);
  };

  const runBulk = async (action: "delete" | "activate" | "deactivate") => {
    const ids = [...selected];
    if (ids.length === 0) return;
    setBulkBusy(true);
    const results = await Promise.allSettled(
      ids.map((id) =>
        action === "delete"
          ? adminApi.deleteProduct(id)
          : adminApi.updateProduct(id, { active: action === "activate" }),
      ),
    );
    const failed = results.filter((r) => r.status === "rejected").length;
    setBulkBusy(false);
    setSelected(new Set());
    if (failed === 0) {
      toast.success(
        action === "delete"
          ? `${ids.length} products deactivated (hidden from store)`
          : `${ids.length} products ${action}d`,
      );
    } else {
      toast.error(`${failed} of ${ids.length} actions failed`);
    }
    list.reload();
  };

  const onExport = async () => {
    setExporting(true);
    try {
      const all: Row[] = [];
      let p = 1;
      for (;;) {
        const res = await adminApi.products({
          page: p,
          limit: 100,
          q: debouncedSearch || undefined,
        });
        all.push(...(res.items as Row[]));
        if (p >= res.totalPages || res.items.length === 0) break;
        p++;
      }
      downloadCsv("velora-products.csv", [
        ["name", "slug", "category", "price", "compare_at_price", "rating", "sold", "in_stock", "created_at"],
        ...all.map((p) => [
          p.name,
          p.slug,
          p.categorySlug,
          (p.priceCents / 100).toFixed(2),
          p.compareAtPriceCents ? (p.compareAtPriceCents / 100).toFixed(2) : "",
          String(p.ratingAvg),
          String(p.soldCount),
          p.inStock ? "yes" : "no",
          p.createdAt,
        ]),
      ]);
      toast.success(`Exported ${all.length} products`);
    } catch {
      toast.error("Export failed");
    } finally {
      setExporting(false);
    }
  };

  const onImport = async (file: File) => {
    setImporting(true);
    try {
      const rows = parseCsv(await file.text());
      let ok = 0;
      const failures: string[] = [];
      for (const row of rows) {
        try {
          if (!row.slug || !row.name || !row.categoryslug || !row.price) {
            throw new Error("missing slug/name/categorySlug/price");
          }
          await adminApi.createProduct({
            slug: row.slug,
            name: row.name,
            categorySlug: row.categoryslug,
            priceCents: Math.round(parseFloat(row.price) * 100),
            brandLine: row.brandline ?? "",
            description: row.description ?? "",
          });
          ok++;
        } catch (err) {
          failures.push(row.slug || row.name || "row");
        }
      }
      if (ok > 0) toast.success(`Imported ${ok} products`);
      if (failures.length > 0) {
        toast.error(`Failed: ${failures.slice(0, 4).join(", ")}${failures.length > 4 ? "…" : ""}`);
      }
      if (ok > 0) list.reload();
    } finally {
      setImporting(false);
    }
  };

  const columns: Column<Row>[] = [
    {
      key: "product",
      header: "Product",
      sortable: true,
      sortValue: (r) => r.name.toLowerCase(),
      cell: (r) => (
        <div className="flex min-w-56 items-center gap-3">
          <span className="relative block size-11 shrink-0 overflow-hidden rounded-lg bg-linen dark:bg-white/8">
            {r.images[0] ? (
              <Image src={r.images[0].url} alt="" fill sizes="44px" className="object-cover" />
            ) : null}
          </span>
          <span className="min-w-0">
            <span className="flex items-center gap-2 font-semibold text-ink dark:text-zinc-100">
              <span className="max-w-56 truncate">{r.name}</span>
              {r.active === false ? (
                <span className="shrink-0 rounded-full bg-ink/8 px-2 py-0.5 text-[10px] font-bold tracking-wide text-clay uppercase dark:bg-white/10 dark:text-zinc-400">
                  Inactive
                </span>
              ) : null}
            </span>
            <span className="block text-xs text-clay dark:text-zinc-500">
              {r.brandLine || r.slug}
            </span>
          </span>
        </div>
      ),
    },
    {
      key: "category",
      header: "Category",
      sortable: true,
      sortValue: (r) => r.categorySlug,
      cell: (r) => <span className="capitalize">{r.categorySlug}</span>,
    },
    {
      key: "price",
      header: "Price",
      align: "right",
      sortable: true,
      sortValue: (r) => r.priceCents,
      cell: (r) => (
        <span className="whitespace-nowrap">
          <span className="font-semibold">{formatCents(r.priceCents)}</span>
          {r.compareAtPriceCents ? (
            <span className="ml-1.5 text-xs text-clay line-through dark:text-zinc-500">
              {formatCents(r.compareAtPriceCents)}
            </span>
          ) : null}
        </span>
      ),
    },
    {
      key: "rating",
      header: "Rating",
      sortable: true,
      sortValue: (r) => r.ratingAvg,
      cell: (r) => (
        <span className="flex items-center gap-2 whitespace-nowrap">
          <RatingStars rating={r.ratingAvg} />
          <span className="text-xs text-clay dark:text-zinc-500">({r.ratingCount})</span>
        </span>
      ),
    },
    {
      key: "sold",
      header: "Sold",
      align: "right",
      sortable: true,
      sortValue: (r) => r.soldCount,
      cell: (r) => r.soldCount.toLocaleString(),
    },
    {
      key: "stock",
      header: "Stock",
      cell: (r) => (
        <span
          className={
            r.inStock
              ? "inline-flex rounded-full bg-emerald-700/10 px-2 py-0.5 text-[11px] font-bold text-emerald-800 dark:text-emerald-300"
              : "inline-flex rounded-full bg-oxblood/10 px-2 py-0.5 text-[11px] font-bold text-oxblood dark:text-red-300"
          }
        >
          {r.inStock ? "In stock" : "Out of stock"}
        </span>
      ),
    },
    {
      key: "actions",
      header: "",
      align: "right",
      cell: (r) => (
        <span className="flex items-center justify-end gap-1" onClick={(e) => e.stopPropagation()}>
          {r.active === false ? (
            <>
              <button
                type="button"
                onClick={() => restore(r)}
                className="rounded-lg bg-emerald-700 px-2.5 py-1.5 text-xs font-semibold text-white transition-opacity hover:opacity-90"
              >
                Restore
              </button>
              <button
                type="button"
                onClick={() => setDeleteTarget({ row: r, permanent: true })}
                aria-label={`Permanently delete ${r.name}`}
                className="rounded-lg p-2 text-oxblood transition-colors hover:bg-oxblood/10"
              >
                <Trash2 className="size-4" />
              </button>
            </>
          ) : (
            <>
              <Link
                href={`/product/${r.slug}`}
                target="_blank"
                aria-label={`View ${r.name} on storefront`}
                className="rounded-lg p-2 text-clay transition-colors hover:bg-parchment hover:text-ink dark:hover:bg-white/8 dark:hover:text-zinc-100"
              >
                <ExternalLink className="size-4" />
              </Link>
              <Link
                href={`/admin/products/${r.id}`}
                aria-label={`Edit ${r.name}`}
                className="rounded-lg p-2 text-clay transition-colors hover:bg-parchment hover:text-ink dark:hover:bg-white/8 dark:hover:text-zinc-100"
              >
                <Pencil className="size-4" />
              </Link>
              <button
                type="button"
                onClick={() => setDeleteTarget({ row: r, permanent: false })}
                aria-label={`Delete ${r.name}`}
                className="rounded-lg p-2 text-clay transition-colors hover:bg-oxblood/10 hover:text-oxblood"
              >
                <Trash2 className="size-4" />
              </button>
            </>
          )}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <div className="flex gap-1.5">
        {STATUS_FILTERS.map((f) => (
          <button
            key={f.value}
            onClick={() => {
              setStatusFilter(f.value);
              setPage(1);
              setSelected(new Set());
            }}
            className={
              statusFilter === f.value
                ? "rounded-full border border-ink bg-ink px-3.5 py-2.5 text-[12.5px] font-semibold text-ivory transition-all dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-900"
                : "rounded-full border border-ink/12 bg-white px-3.5 py-2.5 text-[12.5px] font-semibold text-ink transition-all hover:border-ink/35 dark:border-white/12 dark:bg-zinc-900 dark:text-zinc-300"
            }
          >
            {f.label}
          </button>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2.5">
        <div className="relative min-w-0 flex-1 basis-52 sm:max-w-xs">
          <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-clay" />
          <Input
            value={search}
            onChange={(e) => onSearch(e.target.value)}
            placeholder="Search name, slug, brand…"
            className="h-10 rounded-lg bg-white pl-9 dark:bg-zinc-900"
          />
        </div>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <input
            ref={fileRef}
            type="file"
            accept=".csv"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void onImport(f);
              e.target.value = "";
            }}
          />
          <Button
            variant="outline"
            className="h-10 rounded-lg bg-white dark:bg-zinc-900"
            onClick={() => fileRef.current?.click()}
            disabled={importing}
          >
            {importing ? <Loader2 className="size-4 animate-spin" /> : <Upload className="size-4" />}
            Import CSV
          </Button>
          <Button
            variant="outline"
            className="h-10 rounded-lg bg-white dark:bg-zinc-900"
            onClick={onExport}
            disabled={exporting}
          >
            {exporting ? <Loader2 className="size-4 animate-spin" /> : <Download className="size-4" />}
            Export
          </Button>
          <Button
            className="h-10 rounded-lg bg-ink text-ivory hover:bg-bronze-deep dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-white"
            onClick={() => router.push("/admin/products/new")}
          >
            <Plus className="size-4" /> New product
          </Button>
        </div>
      </div>

      <p className="text-xs text-clay dark:text-zinc-500">
        Import format: CSV with headers{" "}
        <code className="rounded bg-parchment px-1 break-all dark:bg-white/8">slug,name,categorySlug,price,brandLine,description</code>{" "}
        (price in dollars).
      </p>

      {selected.size > 0 ? (
        <div className="flex flex-wrap items-center gap-2 rounded-xl bg-ink px-4 py-2.5 text-ivory dark:bg-zinc-100 dark:text-zinc-900">
          <span className="text-sm font-semibold">{selected.size} selected</span>
          <span className="mx-1 h-4 w-px bg-current opacity-25" />
          <button
            onClick={() => runBulk("activate")}
            disabled={bulkBusy}
            className="rounded-md px-3 py-2 text-[13px] font-medium transition-colors hover:bg-white/10 dark:hover:bg-zinc-900/10"
          >
            Activate
          </button>
          <button
            onClick={() => runBulk("deactivate")}
            disabled={bulkBusy}
            className="rounded-md px-3 py-2 text-[13px] font-medium transition-colors hover:bg-white/10 dark:hover:bg-zinc-900/10"
          >
            Deactivate
          </button>
          <span className="mx-1 h-4 w-px bg-current opacity-25" />
          <button
            onClick={() => runBulk("delete")}
            disabled={bulkBusy}
            className="rounded-md px-3 py-2 text-[13px] font-medium text-red-300 transition-colors hover:bg-white/10 dark:text-red-700 dark:hover:bg-zinc-900/10"
          >
            Delete
          </button>
          {bulkBusy ? <Loader2 className="size-4 animate-spin" /> : null}
          <button
            onClick={() => setSelected(new Set())}
            className="ml-auto px-2 py-2 text-[13px] opacity-70 transition-opacity hover:opacity-100"
          >
            Clear
          </button>
        </div>
      ) : null}

      <Panel>
        <DataTable
          rows={(list.data?.items ?? []) as Row[]}
          columns={columns}
          rowKey={(r) => r.id}
          loading={list.loading}
          error={list.error}
          onRetry={list.reload}
          emptyTitle="No products found"
          emptySub="Try a different search, import a CSV, or create the first product."
          selection={{ selected, onChange: setSelected }}
          onRowClick={(r) => router.push(`/admin/products/${r.id}`)}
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
        open={deleteTarget !== null}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title={deleteTarget?.permanent ? "Permanently delete product?" : "Delete product?"}
        description={
          deleteTarget?.permanent ? (
            <>
              <strong>{deleteTarget.row.name}</strong> will be destroyed forever,
              including its images, variants and reviews. Order history keeps its own
              snapshots, so past orders still display correctly. This cannot be undone.
            </>
          ) : (
            <>
              <strong>{deleteTarget?.row.name}</strong> will be deactivated: it
              disappears from the storefront and this list immediately. You can restore
              it any time from the <em>Inactive</em> filter, or permanently delete it
              from there.
            </>
          )
        }
        confirmLabel={
          deleteTarget?.permanent ? "Delete permanently" : "Delete product"
        }
        onConfirm={async () => {
          if (!deleteTarget) return;
          try {
            if (deleteTarget.permanent) {
              await adminApi.deleteProductPermanent(deleteTarget.row.id);
              toast.success("Product permanently deleted");
            } else {
              await adminApi.deleteProduct(deleteTarget.row.id);
              toast.success("Product deactivated — hidden from the store");
            }
            setDeleteTarget(null);
            list.reload();
          } catch (err) {
            toast.error(err instanceof Error ? err.message : "Delete failed");
          }
        }}
      />
    </div>
  );
}
