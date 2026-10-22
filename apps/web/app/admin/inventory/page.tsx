"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowDownUp, Loader2, Search } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Panel, PanelHeader } from "@/components/admin/bits";
import { DataTable, type Column } from "@/components/admin/DataTable";
import { useAdminQuery } from "@/components/admin/use-admin-query";
import {
  adminApi,
  type LowStockItem,
} from "@/lib/services/admin";
import { cn } from "@/lib/utils";

interface AdjustTarget {
  variantId: string;
  label: string;
  sku: string;
  stock: number;
}

export default function AdminInventoryPage() {
  const [threshold, setThreshold] = useState("5");
  const lowStock = useAdminQuery(
    () => adminApi.lowStock(parseInt(threshold, 10)),
    [threshold],
  );

  const [target, setTarget] = useState<AdjustTarget | null>(null);
  const [delta, setDelta] = useState("");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);

  // Variant finder: search products, expand to their variants.
  const [search, setSearch] = useState("");
  const [productId, setProductId] = useState<string | null>(null);
  const searchResults = useAdminQuery(
    () =>
      search.trim().length >= 2
        ? adminApi.products({ q: search.trim(), limit: 6 })
        : Promise.resolve(null),
    [search],
  );
  const productDetail = useAdminQuery(
    () => (productId ? adminApi.product(productId) : Promise.resolve(null)),
    [productId],
  );

  const doAdjust = async () => {
    const d = parseInt(delta, 10);
    if (!target || Number.isNaN(d) || d === 0) {
      toast.error("Enter a non-zero adjustment (e.g. +20 or -3)");
      return;
    }
    if (!reason.trim()) {
      toast.error("A reason is required — it goes into the audit trail");
      return;
    }
    setBusy(true);
    try {
      await adminApi.adjustInventory({
        variantId: target.variantId,
        delta: d,
        reason: reason.trim(),
      });
      toast.success(`Stock adjusted by ${d > 0 ? "+" : ""}${d} for ${target.sku}`);
      setTarget(null);
      setDelta("");
      setReason("");
      lowStock.reload();
      productDetail.reload();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Adjustment failed");
    } finally {
      setBusy(false);
    }
  };

  const openAdjust = (t: AdjustTarget) => {
    setTarget(t);
    setDelta("");
    setReason("");
  };

  const lowColumns: Column<LowStockItem>[] = [
    {
      key: "product",
      header: "Product",
      cell: (r) => (
        <span>
          <Link
            href={`/admin/products/${r.productId}`}
            className="font-semibold text-ink hover:text-bronze-deep dark:text-zinc-100"
          >
            {r.productName}
          </Link>
          <span className="block text-xs text-clay dark:text-zinc-500">{r.productSlug}</span>
        </span>
      ),
    },
    {
      key: "variant",
      header: "Variant",
      cell: (r) => `${r.size} · ${r.colorName}`,
    },
    { key: "sku", header: "SKU", cell: (r) => <span className="font-mono text-[13px]">{r.sku}</span> },
    {
      key: "stock",
      header: "Stock",
      align: "center",
      sortable: true,
      sortValue: (r) => r.stock,
      cell: (r) => (
        <span
          className={cn(
            "inline-flex min-w-9 items-center justify-center rounded-md px-2 py-1 text-[13px] font-bold",
            r.stock === 0
              ? "bg-oxblood/12 text-oxblood dark:text-red-300"
              : "bg-amber-600/12 text-amber-800 dark:text-amber-300",
          )}
        >
          {r.stock}
        </span>
      ),
    },
    {
      key: "actions",
      header: "",
      align: "right",
      cell: (r) => (
        <Button
          size="sm"
          variant="outline"
          className="rounded-lg"
          onClick={() =>
            openAdjust({
              variantId: r.variantId,
              label: `${r.productName} — ${r.size} · ${r.colorName}`,
              sku: r.sku,
              stock: r.stock,
            })
          }
        >
          <ArrowDownUp className="size-3.5" /> Adjust
        </Button>
      ),
    },
  ];

  const foundProducts = searchResults.data?.items ?? [];
  const detail = productDetail.data;

  return (
    <div className="space-y-4">
      <Panel>
        <PanelHeader
          title="Low stock alerts"
          sub="Variants at or below the threshold — restock before they sell out. Adjustments can never drive stock below zero; the API rejects them."
          action={
            <div className="flex items-center gap-2">
              <Label className="text-[13px] font-medium text-clay dark:text-zinc-500">
                Threshold
              </Label>
              <Select value={threshold} onValueChange={(v) => setThreshold(v ?? "5")}>
                <SelectTrigger className="h-9 w-20 rounded-lg bg-white dark:bg-zinc-900">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {["3", "5", "10", "20", "50"].map((t) => (
                    <SelectItem key={t} value={t}>
                      ≤ {t}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          }
        />
        <DataTable
          rows={lowStock.data?.items ?? []}
          columns={lowColumns}
          rowKey={(r) => r.variantId}
          loading={lowStock.loading}
          error={lowStock.error}
          onRetry={lowStock.reload}
          emptyTitle="No low-stock variants"
          emptySub={`Nothing is at or below ${threshold} units. Healthy shelves.`}
        />
      </Panel>

      <Panel>
        <PanelHeader
          title="Find a variant"
          sub="Search any product to review and adjust every variant's stock."
        />
        <div className="px-5 pb-5">
          <div className="relative max-w-md">
            <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-clay" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search products…"
              className="h-10 rounded-lg bg-white pl-9 dark:bg-zinc-900"
            />
          </div>

          {search.trim().length >= 2 && foundProducts.length > 0 ? (
            <div className="mt-3 flex flex-wrap gap-1.5">
              {foundProducts.map((p) => (
                <button
                  key={p.id}
                  onClick={() => setProductId(p.id)}
                  className={cn(
                    "rounded-full border px-3 py-1.5 text-xs font-semibold transition-all",
                    productId === p.id
                      ? "border-ink bg-ink text-ivory dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-900"
                      : "border-ink/15 hover:border-ink/40 dark:border-white/15",
                  )}
                >
                  {p.name}
                </button>
              ))}
            </div>
          ) : null}

          {productDetail.loading && productId ? (
            <p className="flex items-center gap-2 pt-4 text-sm text-clay">
              <Loader2 className="size-4 animate-spin" /> Loading variants…
            </p>
          ) : detail ? (
            <>
            {/* Stacked variant rows on small screens */}
            <div className="mt-4 space-y-2.5 md:hidden">
              {detail.variants.map((v) => (
                <div
                  key={v.id}
                  className="rounded-xl border border-ink/8 p-3.5 dark:border-white/8"
                >
                  <div className="flex items-center justify-between gap-3">
                    <p className="min-w-0 font-medium">
                      {v.size} · {v.colorName}
                    </p>
                    <span
                      className={cn(
                        "inline-flex min-w-9 shrink-0 items-center justify-center rounded-md px-2 py-1 text-[13px] font-bold",
                        v.stock === 0
                          ? "bg-oxblood/12 text-oxblood dark:text-red-300"
                          : v.stock <= 5
                            ? "bg-amber-600/12 text-amber-800 dark:text-amber-300"
                            : "bg-emerald-700/10 text-emerald-800 dark:text-emerald-300",
                      )}
                    >
                      {v.stock}
                    </span>
                  </div>
                  <p className="mt-0.5 font-mono text-xs text-clay dark:text-zinc-500">
                    {v.sku}
                  </p>
                  <Button
                    size="sm"
                    variant="outline"
                    className="mt-3 h-10 w-full rounded-lg"
                    onClick={() =>
                      openAdjust({
                        variantId: v.id,
                        label: `${detail.name} — ${v.size} · ${v.colorName}`,
                        sku: v.sku,
                        stock: v.stock,
                      })
                    }
                  >
                    <ArrowDownUp className="size-3.5" /> Adjust stock
                  </Button>
                </div>
              ))}
            </div>
            <div className="mt-4 hidden overflow-x-auto md:block">
              <table className="w-full min-w-[560px] text-sm">
                <thead>
                  <tr className="border-b border-ink/8 text-left text-[11px] font-bold tracking-[0.12em] text-clay uppercase dark:border-white/8 dark:text-zinc-500">
                    <th className="py-2.5 pr-4">Variant</th>
                    <th className="py-2.5 pr-4">SKU</th>
                    <th className="py-2.5 pr-4 text-center">Stock</th>
                    <th className="py-2.5 text-right">Adjust</th>
                  </tr>
                </thead>
                <tbody>
                  {detail.variants.map((v) => (
                    <tr key={v.id} className="border-b border-ink/5 last:border-0 dark:border-white/5">
                      <td className="py-3 pr-4 font-medium">
                        {v.size} · {v.colorName}
                      </td>
                      <td className="py-3 pr-4 font-mono text-[13px]">{v.sku}</td>
                      <td className="py-3 pr-4 text-center">
                        <span
                          className={cn(
                            "inline-flex min-w-9 items-center justify-center rounded-md px-2 py-1 text-[13px] font-bold",
                            v.stock === 0
                              ? "bg-oxblood/12 text-oxblood dark:text-red-300"
                              : v.stock <= 5
                                ? "bg-amber-600/12 text-amber-800 dark:text-amber-300"
                                : "bg-emerald-700/10 text-emerald-800 dark:text-emerald-300",
                          )}
                        >
                          {v.stock}
                        </span>
                      </td>
                      <td className="py-3 text-right">
                        <Button
                          size="sm"
                          variant="outline"
                          className="rounded-lg"
                          onClick={() =>
                            openAdjust({
                              variantId: v.id,
                              label: `${detail.name} — ${v.size} · ${v.colorName}`,
                              sku: v.sku,
                              stock: v.stock,
                            })
                          }
                        >
                          <ArrowDownUp className="size-3.5" /> Adjust
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            </>
          ) : null}
        </div>
      </Panel>

      {/* Adjust dialog */}
      <Dialog open={target !== null} onOpenChange={(o) => !o && setTarget(null)}>
        <DialogContent className="max-w-md rounded-2xl dark:bg-zinc-900">
          <DialogHeader>
            <DialogTitle className="font-display text-xl">Adjust stock</DialogTitle>
            <DialogDescription>
              {target?.label} · SKU {target?.sku} · currently{" "}
              <strong>{target?.stock} in stock</strong>
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label className="text-[13px] font-semibold">Adjustment (units)</Label>
              <Input
                value={delta}
                onChange={(e) => setDelta(e.target.value)}
                placeholder="+20 restock, −3 write-off"
                inputMode="numeric"
                className="h-10 rounded-lg bg-white dark:bg-zinc-900"
              />
              {delta && !Number.isNaN(parseInt(delta, 10)) && target ? (
                <p className="text-xs text-clay dark:text-zinc-500">
                  New level will be{" "}
                  <strong className="text-ink dark:text-zinc-200">
                    {target.stock + parseInt(delta, 10)}
                  </strong>
                  {target.stock + parseInt(delta, 10) < 0
                    ? " — below zero, the API will reject this."
                    : ""}
                </p>
              ) : null}
            </div>
            <div className="space-y-1.5">
              <Label className="text-[13px] font-semibold">Reason (required)</Label>
              <Input
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="e.g. Weekly restock delivery #412"
                className="h-10 rounded-lg bg-white dark:bg-zinc-900"
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              className="rounded-lg"
              onClick={() => setTarget(null)}
              disabled={busy}
            >
              Cancel
            </Button>
            <Button onClick={doAdjust} disabled={busy} className="rounded-lg">
              {busy ? <Loader2 className="size-4 animate-spin" /> : null}
              Apply adjustment
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
