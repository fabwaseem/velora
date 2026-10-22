"use client";

import { use, useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ImagePlus,
  Loader2,
  Plus,
  Save,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { ConfirmDialog, ErrorState, Panel, PanelHeader } from "@/components/admin/bits";
import { useAdminQuery } from "@/components/admin/use-admin-query";
import { adminApi } from "@/lib/services/admin";
import { cn } from "@/lib/utils";
import type { ProductVariantDto } from "@repo/contracts";

const BADGE_OPTIONS = ["bestseller", "new-in", "limited", "editors-pick", "back-in-stock"];

interface FormState {
  name: string;
  slug: string;
  brandLine: string;
  categorySlug: string;
  brandSlug: string;
  collectionSlugs: string[];
  price: string;
  compareAt: string;
  badges: string[];
  isNew: boolean;
  active: boolean;
  description: string;
  details: string;
  fabric: string;
}

const EMPTY_FORM: FormState = {
  name: "",
  slug: "",
  brandLine: "",
  categorySlug: "",
  brandSlug: "",
  collectionSlugs: [],
  price: "",
  compareAt: "",
  badges: [],
  isNew: false,
  active: true,
  description: "",
  details: "",
  fabric: "",
};

function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

function Field({
  label,
  children,
  error,
  hint,
}: {
  label: string;
  children: React.ReactNode;
  error?: string;
  hint?: string;
}) {
  return (
    <div className="space-y-1.5">
      <Label className="text-[13px] font-semibold text-ink dark:text-zinc-200">
        {label}
      </Label>
      {children}
      {error ? (
        <p className="text-xs font-medium text-oxblood">{error}</p>
      ) : hint ? (
        <p className="text-xs text-clay dark:text-zinc-500">{hint}</p>
      ) : null}
    </div>
  );
}

const inputCls = "h-10 rounded-lg bg-white dark:bg-zinc-900";

export default function AdminProductEditorPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const router = useRouter();
  const isNew = id === "new";

  const detail = useAdminQuery(
    () => (isNew ? Promise.resolve(null) : adminApi.product(id)),
    [id],
  );
  const categories = useAdminQuery(() => adminApi.categories());
  const collections = useAdminQuery(() => adminApi.collections());
  const brands = useAdminQuery(() => adminApi.brands());

  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [confirmPermanent, setConfirmPermanent] = useState(false);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    if (detail.data && !hydrated) {
      const p = detail.data;
      setForm({
        name: p.name,
        slug: p.slug,
        brandLine: p.brandLine,
        categorySlug: p.categorySlug,
        brandSlug: "",
        collectionSlugs: p.collectionSlugs,
        price: (p.priceCents / 100).toString(),
        compareAt: p.compareAtPriceCents ? (p.compareAtPriceCents / 100).toString() : "",
        badges: p.badges,
        isNew: p.isNew,
        active: p.active ?? true,
        description: p.description,
        details: p.details.join("\n"),
        fabric: p.fabric ?? "",
      });
      setHydrated(true);
    }
  }, [detail.data, hydrated]);

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) =>
    setForm((f) => ({ ...f, [key]: value }));

  const validate = (): boolean => {
    const next: Record<string, string> = {};
    if (!form.name.trim()) next.name = "Name is required.";
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(form.slug))
      next.slug = "Use lowercase letters, numbers and hyphens.";
    if (!form.categorySlug) next.categorySlug = "Choose a category.";
    const price = parseFloat(form.price);
    if (Number.isNaN(price) || price < 0) next.price = "Enter a valid price.";
    if (form.compareAt) {
      const cmp = parseFloat(form.compareAt);
      if (Number.isNaN(cmp) || cmp < 0) next.compareAt = "Enter a valid compare-at price.";
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const onSave = async () => {
    if (!validate()) {
      toast.error("Please fix the highlighted fields");
      return;
    }
    setSaving(true);
    const payload: Record<string, unknown> = {
      name: form.name.trim(),
      slug: form.slug.trim(),
      brandLine: form.brandLine.trim(),
      categorySlug: form.categorySlug,
      collectionSlugs: form.collectionSlugs,
      priceCents: Math.round(parseFloat(form.price) * 100),
      compareAtPriceCents: form.compareAt
        ? Math.round(parseFloat(form.compareAt) * 100)
        : null,
      badges: form.badges,
      isNew: form.isNew,
      active: form.active,
      description: form.description,
      details: form.details.split("\n").map((d) => d.trim()).filter(Boolean),
      fabric: form.fabric.trim() || null,
    };
    if (form.brandSlug === "__none__") {
      // Explicit "No brand": clear it on edit, omit it on create.
      if (!isNew) payload.brandSlug = null;
    } else if (form.brandSlug) {
      payload.brandSlug = form.brandSlug;
    }
    try {
      if (isNew) {
        const created = await adminApi.createProduct(payload);
        toast.success("Product created");
        router.replace(`/admin/products/${created.id}`);
      } else {
        await adminApi.updateProduct(id, payload);
        toast.success("Product saved");
        detail.reload();
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Save failed");
    } finally {
      setSaving(false);
    }
  };

  if (!isNew && detail.loading) {
    return <p className="py-10 text-center text-sm text-clay">Loading product…</p>;
  }
  if (!isNew && detail.error) {
    return <ErrorState message={detail.error} onRetry={detail.reload} />;
  }

  const product = detail.data;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <Link
          href="/admin/products"
          className="flex items-center gap-1.5 text-sm font-medium text-clay transition-colors hover:text-ink dark:hover:text-zinc-100"
        >
          <ArrowLeft className="size-4" /> Products
        </Link>
        <span className="text-clay">/</span>
        <span className="max-w-72 truncate text-sm font-semibold text-ink dark:text-zinc-100">
          {isNew ? "New product" : product?.name}
        </span>
        <div className="ml-auto flex gap-2">
          {!isNew && product?.active === false ? (
            <>
              <Button
                variant="outline"
                className="h-10 rounded-lg border-emerald-700/30 text-emerald-800 hover:bg-emerald-700/5 hover:text-emerald-800 dark:text-emerald-300"
                onClick={async () => {
                  try {
                    await adminApi.updateProduct(id, { active: true });
                    toast.success("Product restored to the storefront");
                    setForm((f) => ({ ...f, active: true }));
                    detail.reload();
                  } catch (err) {
                    toast.error(err instanceof Error ? err.message : "Restore failed");
                  }
                }}
              >
                Restore
              </Button>
              <Button
                variant="outline"
                className="h-10 rounded-lg border-oxblood/30 text-oxblood hover:bg-oxblood/5 hover:text-oxblood"
                onClick={() => setConfirmPermanent(true)}
              >
                <Trash2 className="size-4" /> Delete permanently
              </Button>
            </>
          ) : !isNew ? (
            <Button
              variant="outline"
              className="h-10 rounded-lg border-oxblood/30 text-oxblood hover:bg-oxblood/5 hover:text-oxblood"
              onClick={() => setConfirmDelete(true)}
            >
              <Trash2 className="size-4" /> Delete
            </Button>
          ) : null}
          <Button
            onClick={onSave}
            disabled={saving}
            className="h-10 rounded-lg bg-ink text-ivory hover:bg-bronze-deep dark:bg-zinc-100 dark:text-zinc-900"
          >
            {saving ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />}
            {isNew ? "Create product" : "Save changes"}
          </Button>
        </div>
      </div>

      {!isNew && product?.active === false ? (
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-amber-600/30 bg-amber-500/8 px-4 py-3 text-sm text-ink dark:text-zinc-200">
          <strong>This product is deactivated.</strong>
          <span className="text-clay dark:text-zinc-400">
            It is hidden from the storefront and the default product list. Restore it,
            or delete it permanently from the header actions.
          </span>
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        {/* Main details */}
        <Panel className="p-5 xl:col-span-2">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Name" error={errors.name}>
              <Input
                value={form.name}
                onChange={(e) => {
                  set("name", e.target.value);
                  if (isNew) set("slug", slugify(e.target.value));
                }}
                placeholder="e.g. Sculpted Wool Coat"
                className={inputCls}
              />
            </Field>
            <Field label="Slug" error={errors.slug} hint="Storefront URL: /product/<slug>">
              <Input
                value={form.slug}
                onChange={(e) => set("slug", e.target.value)}
                placeholder="sculpted-wool-coat"
                className={inputCls}
              />
            </Field>
            <Field label="Brand line">
              <Input
                value={form.brandLine}
                onChange={(e) => set("brandLine", e.target.value)}
                placeholder="VELORA Atelier"
                className={inputCls}
              />
            </Field>
            <Field label="Category" error={errors.categorySlug}>
              <Select
                items={(categories.data ?? []).map((c) => ({
                  value: c.slug,
                  label: c.name,
                }))}
                value={form.categorySlug || undefined}
                onValueChange={(v) => set("categorySlug", v ?? "")}
              >
                <SelectTrigger className="h-10 w-full rounded-lg bg-white dark:bg-zinc-900">
                  {/* Explicit label: Base UI cannot resolve the closed
                      select's label when value + items arrive async. */}
                  <SelectValue placeholder="Choose category">
                    {form.categorySlug
                      ? ((categories.data ?? []).find(
                          (c) => c.slug === form.categorySlug,
                        )?.name ?? form.categorySlug)
                      : undefined}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {(categories.data ?? []).map((c) => (
                    <SelectItem key={c.id} value={c.slug}>
                      {c.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field label="Price (USD)" error={errors.price}>
              <Input
                value={form.price}
                onChange={(e) => set("price", e.target.value)}
                inputMode="decimal"
                placeholder="0.00"
                className={inputCls}
              />
            </Field>
            <Field label="Compare-at price (USD)" error={errors.compareAt} hint="Set to show a sale price.">
              <Input
                value={form.compareAt}
                onChange={(e) => set("compareAt", e.target.value)}
                inputMode="decimal"
                placeholder="0.00"
                className={inputCls}
              />
            </Field>
          </div>

          <div className="mt-4 space-y-4">
            <Field label="Description">
              <Textarea
                value={form.description}
                onChange={(e) => set("description", e.target.value)}
                rows={4}
                className="rounded-lg bg-white dark:bg-zinc-900"
                placeholder="What makes this piece special…"
              />
            </Field>
            <Field label="Details" hint="One detail per line (shown as bullets on the product page).">
              <Textarea
                value={form.details}
                onChange={(e) => set("details", e.target.value)}
                rows={3}
                className="rounded-lg bg-white dark:bg-zinc-900"
                placeholder={"Double-faced wool\nHorn buttons\nMade in Portugal"}
              />
            </Field>
            <Field label="Fabric">
              <Input
                value={form.fabric}
                onChange={(e) => set("fabric", e.target.value)}
                placeholder="80% wool, 20% cashmere"
                className={inputCls}
              />
            </Field>
          </div>
        </Panel>

        {/* Side meta */}
        <div className="space-y-4">
          <Panel className="p-5">
            <h3 className="text-[11px] font-bold tracking-[0.16em] text-clay uppercase dark:text-zinc-500">
              Visibility
            </h3>
            <div className="mt-3 space-y-3">
              <label className="flex items-center justify-between gap-3 text-sm">
                <span>
                  <span className="block font-medium text-ink dark:text-zinc-100">Active</span>
                  <span className="block text-xs text-clay dark:text-zinc-500">
                    Visible in the catalogue
                  </span>
                </span>
                <Switch checked={form.active} onCheckedChange={(v) => set("active", v)} />
              </label>
              <label className="flex items-center justify-between gap-3 text-sm">
                <span>
                  <span className="block font-medium text-ink dark:text-zinc-100">New arrival</span>
                  <span className="block text-xs text-clay dark:text-zinc-500">
                    Surfaces in New Arrivals
                  </span>
                </span>
                <Switch checked={form.isNew} onCheckedChange={(v) => set("isNew", v)} />
              </label>
            </div>

            <h3 className="mt-6 text-[11px] font-bold tracking-[0.16em] text-clay uppercase dark:text-zinc-500">
              Collections
            </h3>
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {(collections.data ?? []).map((c) => {
                const on = form.collectionSlugs.includes(c.slug);
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() =>
                      set(
                        "collectionSlugs",
                        on
                          ? form.collectionSlugs.filter((s) => s !== c.slug)
                          : [...form.collectionSlugs, c.slug],
                      )
                    }
                    className={cn(
                      "rounded-full border px-3 py-1.5 text-xs font-semibold transition-all",
                      on
                        ? "border-ink bg-ink text-ivory dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-900"
                        : "border-ink/15 text-ink hover:border-ink/40 dark:border-white/15 dark:text-zinc-300",
                    )}
                  >
                    {c.name}
                  </button>
                );
              })}
            </div>

            <h3 className="mt-6 text-[11px] font-bold tracking-[0.16em] text-clay uppercase dark:text-zinc-500">
              Badges
            </h3>
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {BADGE_OPTIONS.map((b) => {
                const on = form.badges.includes(b);
                return (
                  <button
                    key={b}
                    type="button"
                    onClick={() =>
                      set("badges", on ? form.badges.filter((x) => x !== b) : [...form.badges, b])
                    }
                    className={cn(
                      "rounded-full border px-3 py-1.5 text-xs font-semibold capitalize transition-all",
                      on
                        ? "border-bronze bg-bronze text-ivory"
                        : "border-ink/15 text-ink hover:border-ink/40 dark:border-white/15 dark:text-zinc-300",
                    )}
                  >
                    {b.replace(/-/g, " ")}
                  </button>
                );
              })}
            </div>

            {(brands.data ?? []).length > 0 ? (
              <>
                <h3 className="mt-6 text-[11px] font-bold tracking-[0.16em] text-clay uppercase dark:text-zinc-500">
                  Brand
                </h3>
                <Select
                  items={[
                    { value: "__none__", label: "No brand" },
                    ...(brands.data ?? []).map((b) => ({
                      value: b.slug,
                      label: b.name,
                    })),
                  ]}
                  value={form.brandSlug || "__none__"}
                  onValueChange={(v) => set("brandSlug", v ?? "")}
                >
                  <SelectTrigger className="mt-2.5 h-10 w-full rounded-lg bg-white dark:bg-zinc-900">
                    <SelectValue placeholder="No brand">
                      {!form.brandSlug || form.brandSlug === "__none__"
                        ? "No brand"
                        : ((brands.data ?? []).find(
                            (b) => b.slug === form.brandSlug,
                          )?.name ?? form.brandSlug)}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__none__">No brand</SelectItem>
                    {(brands.data ?? []).map((b) => (
                      <SelectItem key={b.id} value={b.slug}>
                        {b.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </>
            ) : null}
          </Panel>

          {!isNew && product ? (
            <Panel className="p-5">
              <h3 className="text-[11px] font-bold tracking-[0.16em] text-clay uppercase dark:text-zinc-500">
                Performance
              </h3>
              <dl className="mt-3 space-y-2 text-sm">
                <div className="flex justify-between">
                  <dt className="text-clay dark:text-zinc-500">Sold</dt>
                  <dd className="font-semibold">{product.soldCount}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-clay dark:text-zinc-500">Rating</dt>
                  <dd className="font-semibold">
                    {product.ratingAvg.toFixed(1)} ({product.ratingCount})
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-clay dark:text-zinc-500">Created</dt>
                  <dd className="font-semibold">
                    {new Date(product.createdAt).toLocaleDateString()}
                  </dd>
                </div>
              </dl>
              <Link
                href={`/product/${product.slug}`}
                target="_blank"
                className="mt-4 inline-block text-sm font-semibold text-bronze-deep hover:underline dark:text-bronze-soft"
              >
                View on storefront →
              </Link>
            </Panel>
          ) : null}
        </div>
      </div>

      {!isNew && product ? (
        <>
          <ImagesManager productId={product.id} images={product.images} onChanged={detail.reload} />
          <VariantsManager
            productId={product.id}
            variants={product.variants}
            basePriceCents={product.priceCents}
            onChanged={detail.reload}
          />
        </>
      ) : (
        <Panel className="p-5">
          <p className="text-sm text-clay dark:text-zinc-500">
            Save the product first — then you can add images and variants here.
          </p>
        </Panel>
      )}

      <ConfirmDialog
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        title="Delete product?"
        description="The product will be deactivated and hidden from the storefront immediately. You can restore it from the Inactive filter in the product list."
        confirmLabel="Delete product"
        onConfirm={async () => {
          try {
            await adminApi.deleteProduct(id);
            toast.success("Product deactivated — hidden from the store");
            router.replace("/admin/products");
          } catch (err) {
            toast.error(err instanceof Error ? err.message : "Delete failed");
          }
        }}
      />

      <ConfirmDialog
        open={confirmPermanent}
        onOpenChange={setConfirmPermanent}
        title="Permanently delete product?"
        description="The product, its images, variants and reviews will be destroyed forever. Past orders keep their own snapshots and still display correctly. This cannot be undone."
        confirmLabel="Delete permanently"
        onConfirm={async () => {
          try {
            await adminApi.deleteProductPermanent(id);
            toast.success("Product permanently deleted");
            router.replace("/admin/products");
          } catch (err) {
            toast.error(err instanceof Error ? err.message : "Delete failed");
          }
        }}
      />
    </div>
  );
}

/* ───────────────────────────── Images manager ─────────────────────────── */

function ImagesManager({
  productId,
  images,
  onChanged,
}: {
  productId: string;
  images: { id?: string; url: string; alt?: string }[];
  onChanged: () => void;
}) {
  const [url, setUrl] = useState("");
  const [alt, setAlt] = useState("");
  const [busy, setBusy] = useState(false);
  const [removeId, setRemoveId] = useState<string | null>(null);

  const add = async () => {
    if (!url.trim()) return;
    setBusy(true);
    try {
      await adminApi.addProductImage(productId, { url: url.trim(), alt: alt.trim() || undefined });
      setUrl("");
      setAlt("");
      toast.success("Image added");
      onChanged();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not add image");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Panel>
      <PanelHeader title="Images" sub="First image is the catalogue cover." />
      <div className="px-5 pb-5">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {images.map((img, i) => (
            <div
              key={img.id ?? `${img.url}-${i}`}
              className="group relative aspect-[4/5] overflow-hidden rounded-xl bg-linen dark:bg-white/6"
            >
              <Image src={img.url} alt={img.alt ?? ""} fill sizes="220px" className="object-cover" />
              {i === 0 ? (
                <span className="absolute top-2 left-2 rounded-full bg-ink/80 px-2 py-0.5 text-[10px] font-bold tracking-wide text-ivory uppercase">
                  Cover
                </span>
              ) : null}
              {img.id ? (
                <button
                  type="button"
                  onClick={() => setRemoveId(img.id!)}
                  aria-label="Remove image"
                  className="absolute top-2 right-2 rounded-full bg-ink/80 p-2.5 text-ivory opacity-100 transition-opacity lg:opacity-0 lg:group-hover:opacity-100"
                >
                  <X className="size-4" />
                </button>
              ) : null}
            </div>
          ))}
          {images.length === 0 ? (
            <p className="col-span-full py-4 text-sm text-clay dark:text-zinc-500">
              No images yet — add the first one below.
            </p>
          ) : null}
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <Input
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://images.example.com/photo.jpg"
            className="h-10 min-w-56 flex-1 rounded-lg bg-white dark:bg-zinc-900"
          />
          <Input
            value={alt}
            onChange={(e) => setAlt(e.target.value)}
            placeholder="Alt text (optional)"
            className="h-10 w-48 rounded-lg bg-white dark:bg-zinc-900"
          />
          <Button onClick={add} disabled={busy || !url.trim()} className="h-10 rounded-lg">
            {busy ? <Loader2 className="size-4 animate-spin" /> : <ImagePlus className="size-4" />}
            Add image
          </Button>
        </div>
      </div>
      <ConfirmDialog
        open={removeId !== null}
        onOpenChange={(o) => !o && setRemoveId(null)}
        title="Remove image?"
        description="The image will be detached from this product."
        confirmLabel="Remove"
        onConfirm={async () => {
          if (!removeId) return;
          try {
            await adminApi.deleteProductImage(productId, removeId);
            toast.success("Image removed");
            setRemoveId(null);
            onChanged();
          } catch (err) {
            toast.error(err instanceof Error ? err.message : "Remove failed");
          }
        }}
      />
    </Panel>
  );
}

/* ──────────────────────────── Variants manager ─────────────────────────── */

interface VariantDraft {
  size: string;
  colorName: string;
  colorHex: string;
  sku: string;
  price: string;
  stock: string;
}

const EMPTY_VARIANT: VariantDraft = {
  size: "",
  colorName: "",
  colorHex: "#a97c50",
  sku: "",
  price: "",
  stock: "0",
};

function VariantsManager({
  productId,
  variants,
  basePriceCents,
  onChanged,
}: {
  productId: string;
  variants: ProductVariantDto[];
  basePriceCents: number;
  onChanged: () => void;
}) {
  const [draft, setDraft] = useState<VariantDraft>(EMPTY_VARIANT);
  const [adding, setAdding] = useState(false);
  const [edits, setEdits] = useState<Record<string, Partial<VariantDraft>>>({});
  const [removeTarget, setRemoveTarget] = useState<ProductVariantDto | null>(null);

  const addVariant = async () => {
    if (!draft.size.trim() || !draft.colorName.trim() || !draft.sku.trim()) {
      toast.error("Size, colour and SKU are required");
      return;
    }
    setAdding(true);
    try {
      await adminApi.addVariant(productId, {
        size: draft.size.trim(),
        colorName: draft.colorName.trim(),
        colorHex: draft.colorHex.trim() || "#000000",
        sku: draft.sku.trim(),
        priceCents: draft.price ? Math.round(parseFloat(draft.price) * 100) : null,
        stock: parseInt(draft.stock, 10) || 0,
      });
      setDraft(EMPTY_VARIANT);
      toast.success("Variant added");
      onChanged();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not add variant");
    } finally {
      setAdding(false);
    }
  };

  const saveVariant = async (v: ProductVariantDto) => {
    const edit = edits[v.id];
    if (!edit) return;
    try {
      await adminApi.updateVariant(productId, v.id, {
        ...(edit.size !== undefined ? { size: edit.size } : {}),
        ...(edit.colorName !== undefined ? { colorName: edit.colorName } : {}),
        ...(edit.colorHex !== undefined ? { colorHex: edit.colorHex } : {}),
        ...(edit.sku !== undefined ? { sku: edit.sku } : {}),
        ...(edit.price !== undefined
          ? { priceCents: edit.price ? Math.round(parseFloat(edit.price) * 100) : null }
          : {}),
        ...(edit.stock !== undefined ? { stock: parseInt(edit.stock, 10) || 0 } : {}),
      });
      setEdits((prev) => {
        const next = { ...prev };
        delete next[v.id];
        return next;
      });
      toast.success(`Variant ${v.sku} saved`);
      onChanged();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Save failed");
    }
  };

  const cellInput = "h-9 w-full rounded-md bg-white px-2 text-[13px] dark:bg-zinc-900 border border-ink/10 dark:border-white/10";
  const cardInput = "h-10 w-full rounded-md bg-white px-2.5 text-sm dark:bg-zinc-900 border border-ink/10 dark:border-white/10";
  const cardLabel = "mb-1 block text-[11px] font-bold tracking-[0.12em] text-clay uppercase dark:text-zinc-500";

  return (
    <Panel>
      <PanelHeader
        title="Variants & stock"
        sub={`Price defaults to the product price (${(basePriceCents / 100).toFixed(2)}) when left blank.`}
      />
      {/* Stacked variant cards below lg — same fields, state and save flow
          as the table; the table takes over at lg+. */}
      <div className="space-y-3 px-4 pb-4 lg:hidden">
        {variants.map((v) => {
          const edit = edits[v.id] ?? {};
          const dirty = Object.keys(edit).length > 0;
          const val = (key: keyof VariantDraft, fallback: string) =>
            edit[key] !== undefined ? (edit[key] as string) : fallback;
          const upd = (key: keyof VariantDraft, value: string) =>
            setEdits((prev) => ({ ...prev, [v.id]: { ...prev[v.id], [key]: value } }));
          return (
            <div
              key={v.id}
              className="rounded-xl border border-ink/8 p-3.5 dark:border-white/8"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate font-semibold">
                    {v.size} · {v.colorName}
                  </p>
                  <p className="truncate font-mono text-xs text-clay dark:text-zinc-500">
                    {v.sku}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setRemoveTarget(v)}
                  aria-label={`Delete variant ${v.sku}`}
                  className="-m-1 shrink-0 rounded-md p-2.5 text-clay transition-colors hover:bg-oxblood/10 hover:text-oxblood"
                >
                  <Trash2 className="size-4" />
                </button>
              </div>
              <div className="mt-3 grid grid-cols-2 gap-3">
                <label className="block">
                  <span className={cardLabel}>Size</span>
                  <input className={cardInput} value={val("size", v.size)} onChange={(e) => upd("size", e.target.value)} />
                </label>
                <label className="block">
                  <span className={cardLabel}>Colour</span>
                  <input className={cardInput} value={val("colorName", v.colorName)} onChange={(e) => upd("colorName", e.target.value)} />
                </label>
                <label className="block">
                  <span className={cardLabel}>Hex</span>
                  <span className="flex items-center gap-1.5">
                    <span
                      className="size-6 shrink-0 rounded-full border border-ink/15"
                      style={{ backgroundColor: val("colorHex", v.colorHex) }}
                    />
                    <input className={cardInput} value={val("colorHex", v.colorHex)} onChange={(e) => upd("colorHex", e.target.value)} />
                  </span>
                </label>
                <label className="block">
                  <span className={cardLabel}>SKU</span>
                  <input className={cardInput} value={val("sku", v.sku)} onChange={(e) => upd("sku", e.target.value)} />
                </label>
                <label className="block">
                  <span className={cardLabel}>Price $</span>
                  <input
                    className={cardInput}
                    inputMode="decimal"
                    placeholder={(basePriceCents / 100).toString()}
                    value={val("price", (v.priceCents / 100).toString())}
                    onChange={(e) => upd("price", e.target.value)}
                  />
                </label>
                <label className="block">
                  <span className={cardLabel}>Stock</span>
                  <input
                    className={cn(cardInput, v.stock <= 5 && "border-amber-500/60 font-bold text-amber-700 dark:text-amber-400")}
                    inputMode="numeric"
                    value={val("stock", String(v.stock))}
                    onChange={(e) => upd("stock", e.target.value)}
                  />
                </label>
              </div>
              <Button
                size="sm"
                variant={dirty ? "default" : "ghost"}
                className="mt-3 h-10 w-full rounded-lg"
                disabled={!dirty}
                onClick={() => saveVariant(v)}
              >
                Save variant
              </Button>
            </div>
          );
        })}
      </div>
      <div className="hidden overflow-x-auto px-2 pb-2 lg:block">
        <table className="w-full min-w-[760px] text-sm">
          <thead>
            <tr className="text-left text-[11px] font-bold tracking-[0.12em] text-clay uppercase dark:text-zinc-500">
              <th className="px-3 py-2">Size</th>
              <th className="px-3 py-2">Colour</th>
              <th className="px-3 py-2">Hex</th>
              <th className="px-3 py-2">SKU</th>
              <th className="px-3 py-2">Price $</th>
              <th className="px-3 py-2">Stock</th>
              <th className="px-3 py-2" />
            </tr>
          </thead>
          <tbody>
            {variants.map((v) => {
              const edit = edits[v.id] ?? {};
              const dirty = Object.keys(edit).length > 0;
              const val = (key: keyof VariantDraft, fallback: string) =>
                edit[key] !== undefined ? (edit[key] as string) : fallback;
              const upd = (key: keyof VariantDraft, value: string) =>
                setEdits((prev) => ({ ...prev, [v.id]: { ...prev[v.id], [key]: value } }));
              return (
                <tr key={v.id} className="border-t border-ink/5 dark:border-white/5">
                  <td className="px-3 py-2">
                    <input className={cellInput} value={val("size", v.size)} onChange={(e) => upd("size", e.target.value)} />
                  </td>
                  <td className="px-3 py-2">
                    <input className={cellInput} value={val("colorName", v.colorName)} onChange={(e) => upd("colorName", e.target.value)} />
                  </td>
                  <td className="px-3 py-2">
                    <span className="flex items-center gap-1.5">
                      <span
                        className="size-5 shrink-0 rounded-full border border-ink/15"
                        style={{ backgroundColor: val("colorHex", v.colorHex) }}
                      />
                      <input className={cellInput} value={val("colorHex", v.colorHex)} onChange={(e) => upd("colorHex", e.target.value)} />
                    </span>
                  </td>
                  <td className="px-3 py-2">
                    <input className={cellInput} value={val("sku", v.sku)} onChange={(e) => upd("sku", e.target.value)} />
                  </td>
                  <td className="px-3 py-2">
                    <input
                      className={cellInput}
                      inputMode="decimal"
                      placeholder={(basePriceCents / 100).toString()}
                      value={val("price", (v.priceCents / 100).toString())}
                      onChange={(e) => upd("price", e.target.value)}
                    />
                  </td>
                  <td className="px-3 py-2">
                    <input
                      className={cn(cellInput, "w-20", v.stock <= 5 && "border-amber-500/60 font-bold text-amber-700 dark:text-amber-400")}
                      inputMode="numeric"
                      value={val("stock", String(v.stock))}
                      onChange={(e) => upd("stock", e.target.value)}
                    />
                  </td>
                  <td className="px-3 py-2 whitespace-nowrap">
                    <Button
                      size="sm"
                      variant={dirty ? "default" : "ghost"}
                      className="rounded-md"
                      disabled={!dirty}
                      onClick={() => saveVariant(v)}
                    >
                      Save
                    </Button>
                    <button
                      type="button"
                      onClick={() => setRemoveTarget(v)}
                      aria-label={`Delete variant ${v.sku}`}
                      className="ml-1 rounded-md p-1.5 text-clay transition-colors hover:bg-oxblood/10 hover:text-oxblood"
                    >
                      <Trash2 className="size-4" />
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="border-t border-ink/8 px-5 py-4 dark:border-white/8">
        <p className="pb-2.5 text-[11px] font-bold tracking-[0.14em] text-clay uppercase dark:text-zinc-500">
          Add variant
        </p>
        <div className="flex flex-wrap items-end gap-2">
          <Input placeholder="Size (M)" value={draft.size} onChange={(e) => setDraft({ ...draft, size: e.target.value })} className="h-10 w-28 rounded-lg bg-white dark:bg-zinc-900" />
          <Input placeholder="Colour (Camel)" value={draft.colorName} onChange={(e) => setDraft({ ...draft, colorName: e.target.value })} className="h-10 w-36 rounded-lg bg-white dark:bg-zinc-900" />
          <span className="flex items-center gap-1.5">
            <input
              type="color"
              value={draft.colorHex}
              onChange={(e) => setDraft({ ...draft, colorHex: e.target.value })}
              className="h-10 w-11 cursor-pointer rounded-lg border border-ink/10 bg-white p-1 dark:border-white/10 dark:bg-zinc-900"
              aria-label="Colour hex"
            />
            <Input value={draft.colorHex} onChange={(e) => setDraft({ ...draft, colorHex: e.target.value })} className="h-10 w-24 rounded-lg bg-white dark:bg-zinc-900" />
          </span>
          <Input placeholder="SKU" value={draft.sku} onChange={(e) => setDraft({ ...draft, sku: e.target.value })} className="h-10 w-36 rounded-lg bg-white dark:bg-zinc-900" />
          <Input placeholder="Price $" inputMode="decimal" value={draft.price} onChange={(e) => setDraft({ ...draft, price: e.target.value })} className="h-10 w-24 rounded-lg bg-white dark:bg-zinc-900" />
          <Input placeholder="Stock" inputMode="numeric" value={draft.stock} onChange={(e) => setDraft({ ...draft, stock: e.target.value })} className="h-10 w-20 rounded-lg bg-white dark:bg-zinc-900" />
          <Button onClick={addVariant} disabled={adding} className="h-10 rounded-lg">
            {adding ? <Loader2 className="size-4 animate-spin" /> : <Plus className="size-4" />}
            Add variant
          </Button>
        </div>
      </div>

      <ConfirmDialog
        open={removeTarget !== null}
        onOpenChange={(o) => !o && setRemoveTarget(null)}
        title="Delete variant?"
        description={
          <>
            Variant <strong>{removeTarget?.sku}</strong> ({removeTarget?.size} ·{" "}
            {removeTarget?.colorName}) will be removed, including its stock record.
          </>
        }
        confirmLabel="Delete variant"
        onConfirm={async () => {
          if (!removeTarget) return;
          try {
            await adminApi.deleteVariant(productId, removeTarget.id);
            toast.success("Variant deleted");
            setRemoveTarget(null);
            onChanged();
          } catch (err) {
            toast.error(err instanceof Error ? err.message : "Delete failed");
          }
        }}
      />
    </Panel>
  );
}
