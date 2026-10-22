"use client";

import { useState } from "react";
import Image from "next/image";
import { Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { ConfirmDialog, Panel } from "@/components/admin/bits";
import { DataTable, type Column } from "@/components/admin/DataTable";
import { useAdminQuery } from "@/components/admin/use-admin-query";
import { adminApi } from "@/lib/services/admin";

type Kind = "categories" | "collections" | "brands";

interface Entity {
  id: string;
  slug: string;
  name: string;
  description?: string;
  image?: string;
  productCount?: number;
  [key: string]: unknown;
}

const KIND_META: Record<
  Kind,
  { singular: string; extraFields: { key: string; label: string; placeholder?: string }[] }
> = {
  categories: {
    singular: "Category",
    extraFields: [
      { key: "tagline", label: "Tagline", placeholder: "Considered essentials" },
      { key: "image", label: "Image URL", placeholder: "https://…" },
      { key: "sortOrder", label: "Sort order", placeholder: "0" },
    ],
  },
  collections: {
    singular: "Collection",
    extraFields: [
      { key: "tagline", label: "Tagline", placeholder: "The Autumn Edit" },
      { key: "season", label: "Season", placeholder: "AW26" },
      { key: "image", label: "Image URL", placeholder: "https://…" },
    ],
  },
  brands: { singular: "Brand", extraFields: [] },
};

function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

function EntityManager({ kind }: { kind: Kind }) {
  const meta = KIND_META[kind];
  const list = useAdminQuery(
    () =>
      kind === "categories"
        ? adminApi.categories()
        : kind === "collections"
          ? adminApi.collections()
          : adminApi.brands(),
    [kind],
  );

  const [editorOpen, setEditorOpen] = useState(false);
  const [editing, setEditing] = useState<Entity | null>(null);
  const [form, setForm] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Entity | null>(null);

  const create =
    kind === "categories"
      ? adminApi.createCategory
      : kind === "collections"
        ? adminApi.createCollection
        : adminApi.createBrand;
  const update =
    kind === "categories"
      ? adminApi.updateCategory
      : kind === "collections"
        ? adminApi.updateCollection
        : adminApi.updateBrand;
  const remove =
    kind === "categories"
      ? adminApi.deleteCategory
      : kind === "collections"
        ? adminApi.deleteCollection
        : adminApi.deleteBrand;

  const openCreate = () => {
    setEditing(null);
    setForm({ name: "", slug: "", description: "" });
    setFormError(null);
    setEditorOpen(true);
  };

  const openEdit = (e: Entity) => {
    setEditing(e);
    const next: Record<string, string> = {
      name: e.name,
      slug: e.slug,
      description: e.description ?? "",
    };
    for (const f of meta.extraFields) {
      next[f.key] = e[f.key] !== undefined ? String(e[f.key]) : "";
    }
    setForm(next);
    setFormError(null);
    setEditorOpen(true);
  };

  const save = async () => {
    if (!form.name?.trim()) {
      setFormError("Name is required.");
      return;
    }
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(form.slug ?? "")) {
      setFormError("Slug must be lowercase letters, numbers and hyphens.");
      return;
    }
    const body: Record<string, unknown> = {
      name: form.name.trim(),
      slug: (form.slug ?? "").trim(),
    };
    if (form.description?.trim()) body.description = form.description.trim();
    for (const f of meta.extraFields) {
      const v = form[f.key];
      if (v !== undefined && v !== "") {
        body[f.key] = f.key === "sortOrder" ? parseInt(v, 10) || 0 : v;
      }
    }
    setSaving(true);
    try {
      if (editing) {
        // PATCH accepts partial bodies; slug immutable in practice, send editable fields only
        const patch = { ...body };
        delete patch.slug;
        await update(editing.id, patch);
        toast.success(`${meta.singular} updated`);
      } else {
        await create(body);
        toast.success(`${meta.singular} created`);
      }
      setEditorOpen(false);
      list.reload();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Save failed");
    } finally {
      setSaving(false);
    }
  };

  const rows = (list.data ?? []) as Entity[];

  const columns: Column<Entity>[] = [
    {
      key: "entity",
      header: meta.singular,
      sortable: true,
      sortValue: (e) => e.name.toLowerCase(),
      cell: (e) => (
        <span className="flex items-center gap-3">
          {e.image ? (
            <span className="relative block size-10 shrink-0 overflow-hidden rounded-lg bg-linen dark:bg-white/6">
              <Image src={e.image} alt="" fill sizes="40px" className="object-cover" />
            </span>
          ) : null}
          <span>
            <span className="block font-semibold text-ink dark:text-zinc-100">{e.name}</span>
            <span className="block text-xs text-clay dark:text-zinc-500">/{e.slug}</span>
          </span>
        </span>
      ),
    },
    {
      key: "description",
      header: "Description",
      cell: (e) => (
        <span className="block max-w-md truncate text-clay dark:text-zinc-400">
          {e.description ?? "—"}
        </span>
      ),
    },
    ...(kind !== "brands"
      ? [
          {
            key: "products",
            header: "Products",
            align: "right" as const,
            sortable: true,
            sortValue: (e: Entity) => e.productCount ?? 0,
            cell: (e: Entity) => (e.productCount ?? 0).toLocaleString(),
          },
        ]
      : []),
    {
      key: "actions",
      header: "",
      align: "right",
      cell: (e) => (
        <span className="flex items-center justify-end gap-1">
          <button
            type="button"
            onClick={() => openEdit(e)}
            aria-label={`Edit ${e.name}`}
            className="rounded-lg p-2 text-clay transition-colors hover:bg-parchment hover:text-ink dark:hover:bg-white/8 dark:hover:text-zinc-100"
          >
            <Pencil className="size-4" />
          </button>
          <button
            type="button"
            onClick={() => setDeleteTarget(e)}
            aria-label={`Delete ${e.name}`}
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
      <div className="flex justify-end">
        <Button
          onClick={openCreate}
          className="h-10 rounded-lg bg-ink text-ivory hover:bg-bronze-deep dark:bg-zinc-100 dark:text-zinc-900"
        >
          <Plus className="size-4" /> New {meta.singular.toLowerCase()}
        </Button>
      </div>
      <Panel>
        <DataTable
          rows={rows}
          columns={columns}
          rowKey={(e) => e.id}
          loading={list.loading}
          error={list.error}
          onRetry={list.reload}
          emptyTitle={`No ${kind} yet`}
          emptySub={`Create the first ${meta.singular.toLowerCase()} to organise the catalogue.`}
        />
      </Panel>

      <Dialog open={editorOpen} onOpenChange={setEditorOpen}>
        <DialogContent className="max-w-lg rounded-2xl dark:bg-zinc-900">
          <DialogHeader>
            <DialogTitle className="font-display text-xl">
              {editing ? `Edit ${editing.name}` : `New ${meta.singular.toLowerCase()}`}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3.5">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label className="text-[13px] font-semibold">Name</Label>
                <Input
                  value={form.name ?? ""}
                  onChange={(e) => {
                    const name = e.target.value;
                    setForm((f) => ({
                      ...f,
                      name,
                      slug: editing ? (f.slug ?? "") : slugify(name),
                    }));
                  }}
                  className={fieldCls}
                  placeholder="Women"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-[13px] font-semibold">Slug</Label>
                <Input
                  value={form.slug ?? ""}
                  onChange={(e) => setForm((f) => ({ ...f, slug: e.target.value }))}
                  className={fieldCls}
                  placeholder="women"
                  disabled={editing !== null}
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label className="text-[13px] font-semibold">Description</Label>
              <Textarea
                value={form.description ?? ""}
                onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                rows={3}
                className="rounded-lg bg-white dark:bg-zinc-900"
              />
            </div>
            {meta.extraFields.map((f) => (
              <div key={f.key} className="space-y-1.5">
                <Label className="text-[13px] font-semibold">{f.label}</Label>
                <Input
                  value={form[f.key] ?? ""}
                  onChange={(e) => setForm((prev) => ({ ...prev, [f.key]: e.target.value }))}
                  placeholder={f.placeholder}
                  className={fieldCls}
                />
              </div>
            ))}
            {formError ? (
              <p className="rounded-lg bg-oxblood/8 px-3 py-2 text-[13px] font-medium text-oxblood dark:text-red-300">
                {formError}
              </p>
            ) : null}
          </div>
          <DialogFooter>
            <Button variant="outline" className="rounded-lg" onClick={() => setEditorOpen(false)} disabled={saving}>
              Cancel
            </Button>
            <Button onClick={save} disabled={saving} className="rounded-lg">
              {saving ? <Loader2 className="size-4 animate-spin" /> : null}
              {editing ? "Save changes" : `Create ${meta.singular.toLowerCase()}`}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(o) => !o && setDeleteTarget(null)}
        title={`Delete ${meta.singular.toLowerCase()}?`}
        description={
          <>
            <strong>{deleteTarget?.name}</strong> will be removed. The API refuses to
            delete entries that products still reference.
          </>
        }
        confirmLabel={`Delete ${meta.singular.toLowerCase()}`}
        onConfirm={async () => {
          if (!deleteTarget) return;
          try {
            await remove(deleteTarget.id);
            toast.success(`${meta.singular} deleted`);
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

export default function AdminCatalogPage() {
  return (
    <Tabs defaultValue="categories">
      <TabsList className="rounded-xl bg-white p-1 dark:bg-zinc-900">
        <TabsTrigger value="categories" className="rounded-lg px-4">
          Categories
        </TabsTrigger>
        <TabsTrigger value="collections" className="rounded-lg px-4">
          Collections
        </TabsTrigger>
        <TabsTrigger value="brands" className="rounded-lg px-4">
          Brands
        </TabsTrigger>
      </TabsList>
      <TabsContent value="categories" className="mt-4">
        <EntityManager kind="categories" />
      </TabsContent>
      <TabsContent value="collections" className="mt-4">
        <EntityManager kind="collections" />
      </TabsContent>
      <TabsContent value="brands" className="mt-4">
        <EntityManager kind="brands" />
      </TabsContent>
    </Tabs>
  );
}
