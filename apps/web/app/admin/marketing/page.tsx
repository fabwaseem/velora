"use client";

import { useState } from "react";
import { Loader2, Pencil, Plus, Ticket, Trash2 } from "lucide-react";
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
import { Switch } from "@/components/ui/switch";
import { ConfirmDialog, Panel } from "@/components/admin/bits";
import { DataTable, type Column } from "@/components/admin/DataTable";
import { useAdminQuery } from "@/components/admin/use-admin-query";
import { adminApi, formatCents, formatDateTime } from "@/lib/services/admin";
import { cn } from "@/lib/utils";
import type { PromotionDto } from "@repo/contracts";

const PAGE_LIMIT = 12;

interface PromoForm {
  code: string;
  percentOff: string;
  minSubtotal: string;
  startsAt: string;
  endsAt: string;
  maxUses: string;
  perUserLimit: string;
  active: boolean;
}

const EMPTY: PromoForm = {
  code: "",
  percentOff: "10",
  minSubtotal: "0",
  startsAt: "",
  endsAt: "",
  maxUses: "",
  perUserLimit: "",
  active: true,
};

function toForm(p: PromotionDto): PromoForm {
  const toInputDate = (iso?: string | null) =>
    iso ? new Date(iso).toISOString().slice(0, 10) : "";
  return {
    code: p.code,
    percentOff: String(p.percentOff),
    minSubtotal: (p.minSubtotalCents / 100).toString(),
    startsAt: toInputDate(p.startsAt),
    endsAt: toInputDate(p.endsAt),
    maxUses: p.maxUses ? String(p.maxUses) : "",
    perUserLimit: p.perUserLimit ? String(p.perUserLimit) : "",
    active: p.active,
  };
}

function scheduleLabel(p: PromotionDto): string {
  const now = Date.now();
  if (p.startsAt && new Date(p.startsAt).getTime() > now) return "Scheduled";
  if (p.endsAt && new Date(p.endsAt).getTime() < now) return "Expired";
  return "Live";
}

export default function AdminMarketingPage() {
  const [page, setPage] = useState(1);
  const list = useAdminQuery(
    () => adminApi.promotions({ page, limit: PAGE_LIMIT }),
    [page],
  );

  const [editorOpen, setEditorOpen] = useState(false);
  const [editing, setEditing] = useState<PromotionDto | null>(null);
  const [form, setForm] = useState<PromoForm>(EMPTY);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<PromotionDto | null>(null);

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY);
    setFormError(null);
    setEditorOpen(true);
  };

  const openEdit = (p: PromotionDto) => {
    setEditing(p);
    setForm(toForm(p));
    setFormError(null);
    setEditorOpen(true);
  };

  const set = <K extends keyof PromoForm>(key: K, value: PromoForm[K]) =>
    setForm((f) => ({ ...f, [key]: value }));

  const save = async () => {
    const percent = parseInt(form.percentOff, 10);
    if (!/^[A-Za-z0-9_-]{3,32}$/.test(form.code.trim())) {
      setFormError("Code must be 3–32 characters (letters, numbers, - or _).");
      return;
    }
    if (Number.isNaN(percent) || percent < 1 || percent > 90) {
      setFormError("Percent off must be between 1 and 90.");
      return;
    }
    const minSubtotal = parseFloat(form.minSubtotal);
    if (Number.isNaN(minSubtotal) || minSubtotal < 0) {
      setFormError("Minimum subtotal must be 0 or more.");
      return;
    }
    if (form.startsAt && form.endsAt && form.endsAt < form.startsAt) {
      setFormError("End date must be after the start date.");
      return;
    }
    setSaving(true);
    const body: Record<string, unknown> = {
      code: form.code.trim().toUpperCase(),
      percentOff: percent,
      minSubtotalCents: Math.round(minSubtotal * 100),
      active: form.active,
    };
    if (form.startsAt) body.startsAt = new Date(form.startsAt).toISOString();
    if (form.endsAt) body.endsAt = new Date(form.endsAt).toISOString();
    if (form.maxUses) body.maxUses = parseInt(form.maxUses, 10);
    if (form.perUserLimit) body.perUserLimit = parseInt(form.perUserLimit, 10);
    try {
      if (editing) {
        await adminApi.updatePromotion(editing.id, body);
        toast.success(`Promotion ${body.code} updated`);
      } else {
        await adminApi.createPromotion(body);
        toast.success(`Promotion ${body.code} created`);
      }
      setEditorOpen(false);
      list.reload();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Save failed");
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (p: PromotionDto) => {
    try {
      await adminApi.setPromotionActive(p.id, !p.active);
      toast.success(`${p.code} ${p.active ? "deactivated" : "activated"}`);
      list.reload();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Toggle failed");
    }
  };

  const columns: Column<PromotionDto>[] = [
    {
      key: "code",
      header: "Code",
      sortable: true,
      sortValue: (p) => p.code,
      cell: (p) => (
        <span className="flex items-center gap-2.5">
          <span className="flex size-9 items-center justify-center rounded-lg bg-bronze/12 text-bronze-deep dark:text-bronze-soft">
            <Ticket className="size-4" />
          </span>
          <span className="font-mono text-[13.5px] font-bold tracking-wide text-ink dark:text-zinc-100">
            {p.code}
          </span>
        </span>
      ),
    },
    {
      key: "discount",
      header: "Discount",
      align: "right",
      sortable: true,
      sortValue: (p) => p.percentOff,
      cell: (p) => <span className="font-semibold">{p.percentOff}% off</span>,
    },
    {
      key: "min",
      header: "Min. spend",
      align: "right",
      cell: (p) =>
        p.minSubtotalCents > 0 ? formatCents(p.minSubtotalCents) : "No minimum",
    },
    {
      key: "window",
      header: "Window",
      cell: (p) => (
        <span className="whitespace-nowrap text-clay dark:text-zinc-400">
          {p.startsAt ? formatDateTime(p.startsAt) : "Immediately"}
          {" → "}
          {p.endsAt ? formatDateTime(p.endsAt) : "No expiry"}
        </span>
      ),
    },
    {
      key: "usage",
      header: "Used",
      align: "right",
      sortable: true,
      sortValue: (p) => p.usedCount ?? 0,
      cell: (p) => (
        <span>
          {(p.usedCount ?? 0).toLocaleString()}
          {p.maxUses ? <span className="text-clay dark:text-zinc-500"> / {p.maxUses}</span> : null}
        </span>
      ),
    },
    {
      key: "state",
      header: "State",
      cell: (p) => (
        <span
          className={cn(
            "inline-flex rounded-full px-2.5 py-1 text-[11px] font-bold",
            !p.active && "bg-ink/8 text-clay dark:bg-white/8 dark:text-zinc-400",
            p.active &&
              scheduleLabel(p) === "Live" &&
              "bg-emerald-700/12 text-emerald-800 dark:text-emerald-300",
            p.active &&
              scheduleLabel(p) === "Scheduled" &&
              "bg-sky-700/12 text-sky-800 dark:text-sky-300",
            p.active &&
              scheduleLabel(p) === "Expired" &&
              "bg-oxblood/10 text-oxblood dark:text-red-300",
          )}
        >
          {p.active ? scheduleLabel(p) : "Inactive"}
        </span>
      ),
    },
    {
      key: "active",
      header: "Active",
      cell: (p) => (
        <span onClick={(e) => e.stopPropagation()}>
          <Switch checked={p.active} onCheckedChange={() => toggleActive(p)} />
        </span>
      ),
    },
    {
      key: "actions",
      header: "",
      align: "right",
      cell: (p) => (
        <span className="flex items-center justify-end gap-1">
          <button
            type="button"
            onClick={() => openEdit(p)}
            aria-label={`Edit ${p.code}`}
            className="rounded-lg p-2 text-clay transition-colors hover:bg-parchment hover:text-ink dark:hover:bg-white/8 dark:hover:text-zinc-100"
          >
            <Pencil className="size-4" />
          </button>
          <button
            type="button"
            onClick={() => setDeleteTarget(p)}
            aria-label={`Delete ${p.code}`}
            className="rounded-lg p-2 text-clay transition-colors hover:bg-oxblood/10 hover:text-oxblood"
          >
            <Trash2 className="size-4" />
          </button>
        </span>
      ),
    },
  ];

  const fieldCls = "h-10 rounded-lg bg-white dark:bg-zinc-900";

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <p className="max-w-xl text-sm text-clay dark:text-zinc-500">
          Percent-off coupon codes, validated at checkout. Scheduling windows and usage
          caps are enforced by the API.
        </p>
        <Button
          onClick={openCreate}
          className="h-10 shrink-0 rounded-lg bg-ink text-ivory hover:bg-bronze-deep dark:bg-zinc-100 dark:text-zinc-900"
        >
          <Plus className="size-4" /> New promotion
        </Button>
      </div>

      <Panel>
        <DataTable
          rows={list.data?.items ?? []}
          columns={columns}
          rowKey={(p) => p.id}
          loading={list.loading}
          error={list.error}
          onRetry={list.reload}
          emptyTitle="No promotions yet"
          emptySub="Create the first coupon code for your customers."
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

      {/* Editor dialog */}
      <Dialog open={editorOpen} onOpenChange={setEditorOpen}>
        <DialogContent className="max-w-lg rounded-2xl dark:bg-zinc-900">
          <DialogHeader>
            <DialogTitle className="font-display text-xl">
              {editing ? `Edit ${editing.code}` : "New promotion"}
            </DialogTitle>
            <DialogDescription>
              Codes are matched case-insensitively at checkout.
            </DialogDescription>
          </DialogHeader>
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label className="text-[13px] font-semibold">Code</Label>
              <Input
                value={form.code}
                onChange={(e) => set("code", e.target.value)}
                placeholder="AUTUMN20"
                className={cn(fieldCls, "font-mono uppercase")}
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-[13px] font-semibold">Percent off (1–90)</Label>
              <Input
                value={form.percentOff}
                onChange={(e) => set("percentOff", e.target.value)}
                inputMode="numeric"
                className={fieldCls}
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-[13px] font-semibold">Min. subtotal (USD)</Label>
              <Input
                value={form.minSubtotal}
                onChange={(e) => set("minSubtotal", e.target.value)}
                inputMode="decimal"
                className={fieldCls}
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-[13px] font-semibold">Per-customer limit</Label>
              <Input
                value={form.perUserLimit}
                onChange={(e) => set("perUserLimit", e.target.value)}
                inputMode="numeric"
                placeholder="Unlimited"
                className={fieldCls}
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-[13px] font-semibold">Starts</Label>
              <Input
                type="date"
                value={form.startsAt}
                onChange={(e) => set("startsAt", e.target.value)}
                className={fieldCls}
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-[13px] font-semibold">Ends</Label>
              <Input
                type="date"
                value={form.endsAt}
                onChange={(e) => set("endsAt", e.target.value)}
                className={fieldCls}
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-[13px] font-semibold">Max total uses</Label>
              <Input
                value={form.maxUses}
                onChange={(e) => set("maxUses", e.target.value)}
                inputMode="numeric"
                placeholder="Unlimited"
                className={fieldCls}
              />
            </div>
            <div className="flex items-end justify-between pb-1">
              <span className="text-[13px] font-semibold">Active</span>
              <Switch checked={form.active} onCheckedChange={(v) => set("active", v)} />
            </div>
          </div>
          {formError ? (
            <p className="rounded-lg bg-oxblood/8 px-3 py-2 text-[13px] font-medium text-oxblood dark:text-red-300">
              {formError}
            </p>
          ) : null}
          <DialogFooter>
            <Button variant="outline" className="rounded-lg" onClick={() => setEditorOpen(false)} disabled={saving}>
              Cancel
            </Button>
            <Button onClick={save} disabled={saving} className="rounded-lg">
              {saving ? <Loader2 className="size-4 animate-spin" /> : null}
              {editing ? "Save changes" : "Create promotion"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(o) => !o && setDeleteTarget(null)}
        title="Delete promotion?"
        description={
          <>
            <strong>{deleteTarget?.code}</strong> will stop working at checkout
            immediately. Past redemptions are kept for reporting.
          </>
        }
        confirmLabel="Delete promotion"
        onConfirm={async () => {
          if (!deleteTarget) return;
          try {
            await adminApi.deletePromotion(deleteTarget.id);
            toast.success("Promotion deleted");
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
