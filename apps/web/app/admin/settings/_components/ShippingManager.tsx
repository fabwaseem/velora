"use client";

import { useEffect, useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  ConfirmDialog,
  EmptyState,
  ErrorState,
  Panel,
  PanelHeader,
  TableSkeleton,
} from "@/components/admin/bits";
import { useAdminQuery } from "@/components/admin/use-admin-query";
import {
  adminApi,
  formatCents,
  type ShippingMethodAdmin,
} from "@/lib/services/admin";

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs font-medium tracking-wide text-zinc-500 uppercase">
        {label}
      </span>
      {children}
    </label>
  );
}

const EMPTY: Omit<ShippingMethodAdmin, "id"> = {
  code: "",
  name: "",
  priceCents: 1200,
  etaText: "3–5 business days",
  zone: "Nationwide",
  active: true,
};

export function ShippingManager() {
  const methods = useAdminQuery(() => adminApi.shippingMethods());
  const [editing, setEditing] = useState<ShippingMethodAdmin | null>(null);
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState<ShippingMethodAdmin | null>(null);

  useEffect(() => {
    if (editing) {
      const { id: _id, ...rest } = editing;
      void _id;
      setForm(rest);
    } else if (creating) {
      setForm(EMPTY);
    }
  }, [editing, creating]);

  async function save() {
    if (!form.code.trim() || !form.name.trim()) {
      toast.error("Code and name are required.");
      return;
    }
    setSaving(true);
    try {
      if (editing) {
        await adminApi.updateShippingMethod(editing.id, form);
        toast.success("Shipping method updated.");
      } else {
        await adminApi.createShippingMethod(form);
        toast.success("Shipping method created.");
      }
      setEditing(null);
      setCreating(false);
      methods.reload();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Save failed.");
    } finally {
      setSaving(false);
    }
  }

  async function toggleActive(m: ShippingMethodAdmin) {
    try {
      const { id: _id, ...rest } = m;
      void _id;
      await adminApi.updateShippingMethod(m.id, {
        ...rest,
        active: !m.active,
      });
      methods.reload();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Update failed.");
    }
  }

  return (
    <Panel>
      <PanelHeader
        title="Shipping methods"
        sub="Rates are charged at checkout. Orders at or above the free-shipping threshold ship free."
        action={
          <Button
            className="h-9 rounded-lg bg-zinc-900 text-white hover:bg-zinc-800 dark:bg-white dark:text-zinc-900"
            onClick={() => setCreating(true)}
          >
            <Plus className="mr-1.5 h-4 w-4" /> Add method
          </Button>
        }
      />
      {methods.loading ? (
        <TableSkeleton />
      ) : methods.error ? (
        <ErrorState message={methods.error} onRetry={methods.reload} />
      ) : (methods.data ?? []).length === 0 ? (
        <EmptyState
          title="No shipping methods"
          sub="Add at least one method — checkout cannot complete without one."
        />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-zinc-200 text-left text-xs tracking-wide text-zinc-500 uppercase dark:border-zinc-800">
                <th className="px-4 py-2.5 font-medium">Method</th>
                <th className="px-4 py-2.5 font-medium">Price</th>
                <th className="px-4 py-2.5 font-medium">Estimate</th>
                <th className="px-4 py-2.5 font-medium">Zone</th>
                <th className="px-4 py-2.5 font-medium">Active</th>
                <th className="px-4 py-2.5" />
              </tr>
            </thead>
            <tbody>
              {(methods.data ?? []).map((m) => (
                <tr
                  key={m.id}
                  className="border-b border-zinc-100 last:border-0 dark:border-zinc-800/60"
                >
                  <td className="px-4 py-3">
                    <span className="font-medium">{m.name}</span>{" "}
                    <span className="text-zinc-500">({m.code})</span>
                  </td>
                  <td className="px-4 py-3">{formatCents(m.priceCents)}</td>
                  <td className="px-4 py-3">{m.etaText}</td>
                  <td className="px-4 py-3">{m.zone}</td>
                  <td className="px-4 py-3">
                    <Switch
                      checked={m.active}
                      onCheckedChange={() => void toggleActive(m)}
                    />
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-1">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setEditing(m)}
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setDeleting(m)}
                      >
                        <Trash2 className="h-4 w-4 text-red-600" />
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Dialog
        open={creating || editing !== null}
        onOpenChange={(open) => {
          if (!open) {
            setCreating(false);
            setEditing(null);
          }
        }}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>
              {editing ? "Edit shipping method" : "New shipping method"}
            </DialogTitle>
          </DialogHeader>
          <div className="grid gap-4 py-2">
            <Field label="Name">
              <Input
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="h-10 rounded-lg"
                placeholder="Standard delivery"
              />
            </Field>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="Code">
                <Input
                  value={form.code}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      code: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""),
                    })
                  }
                  className="h-10 rounded-lg"
                  placeholder="standard"
                />
              </Field>
              <Field label="Price (USD)">
                <Input
                  type="number"
                  inputMode="decimal"
                  min={0}
                  step="0.01"
                  value={form.priceCents / 100}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      priceCents: Math.round(Number(e.target.value) * 100) || 0,
                    })
                  }
                  className="h-10 rounded-lg"
                />
              </Field>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="Delivery estimate">
                <Input
                  value={form.etaText}
                  onChange={(e) => setForm({ ...form, etaText: e.target.value })}
                  className="h-10 rounded-lg"
                  placeholder="3–5 business days"
                />
              </Field>
              <Field label="Zone">
                <Input
                  value={form.zone}
                  onChange={(e) => setForm({ ...form, zone: e.target.value })}
                  className="h-10 rounded-lg"
                  placeholder="Nationwide"
                />
              </Field>
            </div>
            <label className="flex items-center justify-between text-sm">
              <span>Active at checkout</span>
              <Switch
                checked={form.active}
                onCheckedChange={(v) => setForm({ ...form, active: v })}
              />
            </label>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              className="rounded-lg"
              onClick={() => {
                setCreating(false);
                setEditing(null);
              }}
            >
              Cancel
            </Button>
            <Button
              className="rounded-lg bg-zinc-900 text-white hover:bg-zinc-800 dark:bg-white dark:text-zinc-900"
              disabled={saving}
              onClick={() => void save()}
            >
              {saving ? "Saving…" : "Save method"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(open) => !open && setDeleting(null)}
        title={`Delete ${deleting?.name ?? "method"}?`}
        description="Orders already placed keep their recorded rate. This method will no longer be offered at checkout."
        confirmLabel="Delete method"
        onConfirm={async () => {
          if (!deleting) return;
          await adminApi.deleteShippingMethod(deleting.id);
          toast.success("Shipping method deleted.");
          setDeleting(null);
          methods.reload();
        }}
      />
    </Panel>
  );
}
