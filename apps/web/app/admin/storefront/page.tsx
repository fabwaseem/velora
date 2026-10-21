"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Copy,
  ExternalLink,
  Eye,
  FileText,
  Loader2,
  Plus,
  Save,
  Trash2,
  Upload,
} from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  ConfirmDialog,
  EmptyState,
  ErrorState,
  Panel,
  PanelHeader,
  StatusBadge,
  TableSkeleton,
} from "@/components/admin/bits";
import { MarkdownLite } from "@/components/MarkdownLite";
import { useAdminQuery } from "@/components/admin/use-admin-query";
import {
  adminApi,
  adminUpload,
  type ContentPage,
  type HomeSection,
  type MediaItem,
} from "@/lib/services/admin";
import {
  MoveButtons,
  SECTION_LABELS,
  SectionConfigForm,
} from "./_components/SectionEditor";
import { Field } from "../settings/page";

const inputCls = "h-10 rounded-lg bg-white dark:bg-zinc-900";
const SECTION_TYPES = Object.keys(SECTION_LABELS);

/* ─────────────────────────── Pages tab ─────────────────────────────── */

function PagesTab() {
  const pages = useAdminQuery(() => adminApi.contentPages());
  const [selected, setSelected] = useState<string | null>(null);
  const [form, setForm] = useState<ContentPage | null>(null);
  const [preview, setPreview] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (!pages.data) return;
    const current =
      pages.data.find((p) => p.slug === selected) ?? pages.data[0] ?? null;
    if (current && form?.slug !== current.slug) setForm(current);
    if (current && !selected) setSelected(current.slug);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pages.data]);

  function startNew() {
    setForm({
      id: "",
      slug: "",
      title: "",
      body: "",
      seoTitle: "",
      seoDescription: "",
      published: true,
      updatedAt: new Date().toISOString(),
    });
    setSelected(null);
    setPreview(false);
  }

  async function save() {
    if (!form) return;
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(form.slug)) {
      toast.error("Slug must be lowercase words joined by dashes.");
      return;
    }
    if (!form.title.trim()) {
      toast.error("Title is required.");
      return;
    }
    setSaving(true);
    try {
      const saved = await adminApi.upsertContentPage({
        slug: form.slug,
        title: form.title,
        body: form.body,
        seoTitle: form.seoTitle || null,
        seoDescription: form.seoDescription || null,
        published: form.published,
      });
      setForm(saved);
      setSelected(saved.slug);
      toast.success("Page saved — the storefront is updated.");
      pages.reload();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Save failed.");
    } finally {
      setSaving(false);
    }
  }

  if (pages.loading) return <TableSkeleton />;
  if (pages.error)
    return <ErrorState message={pages.error} onRetry={pages.reload} />;

  return (
    <div className="grid gap-5 lg:grid-cols-[260px_1fr]">
      <Panel className="h-fit">
        <PanelHeader
          title="Pages"
          action={
            <Button size="sm" variant="outline" className="rounded-lg" onClick={startNew}>
              <Plus className="mr-1 h-4 w-4" /> New
            </Button>
          }
        />
        <div className="grid">
          {(pages.data ?? []).map((p) => (
            <button
              key={p.id}
              onClick={() => {
                setSelected(p.slug);
                setForm(p);
                setPreview(false);
              }}
              className={`flex items-center justify-between border-b border-zinc-100 px-4 py-3 text-left text-sm last:border-0 hover:bg-zinc-50 dark:border-zinc-800/60 dark:hover:bg-zinc-900 ${
                form?.slug === p.slug ? "bg-zinc-50 font-medium dark:bg-zinc-900" : ""
              }`}
            >
              <span>
                {p.title}
                <span className="block text-xs text-zinc-400">/{p.slug}</span>
              </span>
              <StatusBadge status={p.published ? "Published" : "Draft"} />
            </button>
          ))}
          {(pages.data ?? []).length === 0 ? (
            <p className="px-4 py-6 text-sm text-zinc-500">No pages yet.</p>
          ) : null}
        </div>
      </Panel>

      {form ? (
        <Panel>
          <PanelHeader
            title={form.id ? `Edit — ${form.title || form.slug}` : "New page"}
            sub="Body format: blank line between paragraphs, ## for headings, - for lists, Q:/A: pairs for FAQs."
            action={
              form.slug ? (
                <Link
                  href={`/pages/${form.slug}`}
                  target="_blank"
                  className="inline-flex items-center gap-1 text-sm text-zinc-500 hover:text-zinc-900 dark:hover:text-white"
                >
                  View live <ExternalLink className="h-3.5 w-3.5" />
                </Link>
              ) : undefined
            }
          />
          <div className="grid gap-4 px-5 py-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Slug (URL)">
                <Input
                  className={inputCls}
                  placeholder="about"
                  disabled={Boolean(form.id)}
                  value={form.slug}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""),
                    })
                  }
                />
              </Field>
              <Field label="Title">
                <Input
                  className={inputCls}
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                />
              </Field>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium tracking-wide text-zinc-500 uppercase">
                Body
              </span>
              <Button
                variant="outline"
                size="sm"
                className="rounded-lg"
                onClick={() => setPreview(!preview)}
              >
                <Eye className="mr-1.5 h-4 w-4" />
                {preview ? "Edit" : "Preview"}
              </Button>
            </div>
            {preview ? (
              <div className="rounded-xl border border-zinc-200 p-5 dark:border-zinc-800">
                <MarkdownLite body={form.body} />
              </div>
            ) : (
              <Textarea
                rows={16}
                value={form.body}
                onChange={(e) => setForm({ ...form, body: e.target.value })}
                className="rounded-lg font-mono text-[13px] bg-white dark:bg-zinc-900"
              />
            )}
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="SEO title">
                <Input
                  className={inputCls}
                  value={form.seoTitle ?? ""}
                  onChange={(e) =>
                    setForm({ ...form, seoTitle: e.target.value })
                  }
                />
              </Field>
              <Field label="SEO description">
                <Input
                  className={inputCls}
                  value={form.seoDescription ?? ""}
                  onChange={(e) =>
                    setForm({ ...form, seoDescription: e.target.value })
                  }
                />
              </Field>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-zinc-100 pt-4 dark:border-zinc-800/60">
              <label className="flex items-center gap-2 text-sm">
                <Switch
                  checked={form.published}
                  onCheckedChange={(v) => setForm({ ...form, published: v })}
                />
                Published (visible on the storefront)
              </label>
              <div className="flex gap-2">
                {form.id ? (
                  <Button
                    variant="outline"
                    className="h-10 rounded-lg text-red-600"
                    onClick={() => setDeleting(true)}
                  >
                    <Trash2 className="mr-1.5 h-4 w-4" /> Delete
                  </Button>
                ) : null}
                <Button
                  className="h-10 rounded-lg bg-zinc-900 px-5 text-white hover:bg-zinc-800 dark:bg-white dark:text-zinc-900"
                  disabled={saving}
                  onClick={() => void save()}
                >
                  {saving ? (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  ) : (
                    <Save className="mr-2 h-4 w-4" />
                  )}
                  Save page
                </Button>
              </div>
            </div>
          </div>
          <ConfirmDialog
            open={deleting}
            onOpenChange={setDeleting}
            title={`Delete /${form.slug}?`}
            description="The page will return 404 on the storefront. This cannot be undone."
            confirmLabel="Delete page"
            onConfirm={async () => {
              await adminApi.deleteContentPage(form.slug);
              toast.success("Page deleted.");
              setDeleting(false);
              setForm(null);
              setSelected(null);
              pages.reload();
            }}
          />
        </Panel>
      ) : (
        <EmptyState
          title="Select a page"
          sub="Choose a page on the left or create a new one."
        />
      )}
    </div>
  );
}

/* ─────────────────────────── Sections tab ──────────────────────────── */

function SectionsTab() {
  const sections = useAdminQuery(() => adminApi.homeSections());
  const [editingId, setEditingId] = useState<string | null>(null);
  const [configDraft, setConfigDraft] = useState<Record<string, unknown>>({});
  const [titleDraft, setTitleDraft] = useState("");
  const [saving, setSaving] = useState(false);
  const [newType, setNewType] = useState("custom");
  const [deleting, setDeleting] = useState<HomeSection | null>(null);

  const rows = sections.data ?? [];

  async function move(index: number, dir: -1 | 1) {
    const next = [...rows];
    const j = index + dir;
    if (j < 0 || j >= next.length) return;
    const a = next[index];
    const b = next[j];
    if (!a || !b) return;
    next[index] = b;
    next[j] = a;
    try {
      await adminApi.reorderHomeSections(next.map((r) => r.id));
      sections.reload();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Reorder failed.");
    }
  }

  async function toggle(section: HomeSection) {
    try {
      await adminApi.updateHomeSection(section.id, {
        type: section.type,
        title: section.title,
        config: section.config,
        enabled: !section.enabled,
      });
      sections.reload();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Update failed.");
    }
  }

  function startEdit(section: HomeSection) {
    setEditingId(section.id);
    setConfigDraft(section.config ?? {});
    setTitleDraft(section.title ?? "");
  }

  async function saveEdit(section: HomeSection) {
    setSaving(true);
    try {
      await adminApi.updateHomeSection(section.id, {
        type: section.type,
        title: titleDraft || null,
        config: configDraft,
        enabled: section.enabled,
      });
      toast.success("Section saved — the homepage is updated.");
      setEditingId(null);
      sections.reload();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Save failed.");
    } finally {
      setSaving(false);
    }
  }

  async function addSection() {
    try {
      const created = await adminApi.createHomeSection({
        type: newType,
        config: {},
        enabled: true,
      });
      toast.success("Section added to the homepage.");
      sections.reload();
      startEdit(created);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not add section.");
    }
  }

  if (sections.loading) return <TableSkeleton />;
  if (sections.error)
    return <ErrorState message={sections.error} onRetry={sections.reload} />;

  return (
    <div className="grid gap-5">
      <Panel>
        <PanelHeader
          title="Homepage sections"
          sub="The homepage renders these sections top to bottom. Disabled sections are skipped; changes go live immediately."
          action={
            <div className="flex items-center gap-2">
              <Select value={newType} onValueChange={(v) => v && setNewType(v)}>
                <SelectTrigger className="h-9 w-44 rounded-lg">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {SECTION_TYPES.map((t) => (
                    <SelectItem key={t} value={t}>
                      {SECTION_LABELS[t]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button
                className="h-9 rounded-lg bg-zinc-900 text-white hover:bg-zinc-800 dark:bg-white dark:text-zinc-900"
                onClick={() => void addSection()}
              >
                <Plus className="mr-1.5 h-4 w-4" /> Add
              </Button>
            </div>
          }
        />
        <div className="grid">
          {rows.map((section, i) => (
            <div
              key={section.id}
              className="border-b border-zinc-100 last:border-0 dark:border-zinc-800/60"
            >
              <div className="flex items-center gap-3 px-4 py-3">
                <MoveButtons index={i} total={rows.length} onMove={(dir) => void move(i, dir)} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">
                    {SECTION_LABELS[section.type] ?? section.type}
                    {section.title ? (
                      <span className="text-zinc-400"> — {section.title}</span>
                    ) : null}
                  </p>
                  <p className="text-xs text-zinc-400">{section.type}</p>
                </div>
                <Switch
                  checked={section.enabled}
                  onCheckedChange={() => void toggle(section)}
                />
                <Button
                  variant="outline"
                  size="sm"
                  className="rounded-lg"
                  onClick={() =>
                    editingId === section.id ? setEditingId(null) : startEdit(section)
                  }
                >
                  {editingId === section.id ? "Close" : "Configure"}
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setDeleting(section)}
                >
                  <Trash2 className="h-4 w-4 text-red-600" />
                </Button>
              </div>
              {editingId === section.id ? (
                <div className="grid gap-4 border-t border-zinc-100 px-5 py-5 dark:border-zinc-800/60">
                  <Field label="Admin label (optional)">
                    <Input
                      className={inputCls}
                      value={titleDraft}
                      onChange={(e) => setTitleDraft(e.target.value)}
                      placeholder={SECTION_LABELS[section.type]}
                    />
                  </Field>
                  <SectionConfigForm
                    section={section}
                    config={configDraft}
                    onChange={setConfigDraft}
                  />
                  <div className="flex justify-end">
                    <Button
                      className="h-10 rounded-lg bg-zinc-900 px-5 text-white hover:bg-zinc-800 dark:bg-white dark:text-zinc-900"
                      disabled={saving}
                      onClick={() => void saveEdit(section)}
                    >
                      {saving ? (
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      ) : (
                        <Save className="mr-2 h-4 w-4" />
                      )}
                      Save section
                    </Button>
                  </div>
                </div>
              ) : null}
            </div>
          ))}
          {rows.length === 0 ? (
            <EmptyState
              title="No sections"
              sub="Add a section to start building the homepage."
            />
          ) : null}
        </div>
      </Panel>

      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(open) => !open && setDeleting(null)}
        title="Delete this section?"
        description="It will be removed from the homepage immediately."
        confirmLabel="Delete section"
        onConfirm={async () => {
          if (!deleting) return;
          await adminApi.deleteHomeSection(deleting.id);
          toast.success("Section deleted.");
          setDeleting(null);
          sections.reload();
        }}
      />
    </div>
  );
}

/* ─────────────────────────── Media tab ─────────────────────────────── */

function MediaTab() {
  const media = useAdminQuery(() => adminApi.media());
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [deleting, setDeleting] = useState<MediaItem | null>(null);

  async function upload(file: File) {
    setUploading(true);
    try {
      const form = new FormData();
      form.append("file", file);
      await adminUpload<MediaItem>("/admin/media", form);
      toast.success("Image uploaded.");
      media.reload();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Upload failed.");
    } finally {
      setUploading(false);
    }
  }

  if (media.loading) return <TableSkeleton />;
  if (media.error)
    return <ErrorState message={media.error} onRetry={media.reload} />;

  return (
    <Panel>
      <PanelHeader
        title="Media library"
        sub="Uploaded images are served publicly and can be used in branding, pages and homepage sections."
        action={
          <>
            <input
              ref={fileRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif,image/svg+xml"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void upload(f);
                e.target.value = "";
              }}
            />
            <Button
              className="h-9 rounded-lg bg-zinc-900 text-white hover:bg-zinc-800 dark:bg-white dark:text-zinc-900"
              disabled={uploading}
              onClick={() => fileRef.current?.click()}
            >
              {uploading ? (
                <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
              ) : (
                <Upload className="mr-1.5 h-4 w-4" />
              )}
              Upload image
            </Button>
          </>
        }
      />
      {(media.data ?? []).length === 0 ? (
        <EmptyState
          title="No media yet"
          sub="Upload your first image — logos, hero art, page images."
        />
      ) : (
        <div className="grid grid-cols-2 gap-4 px-5 py-5 sm:grid-cols-3 lg:grid-cols-4">
          {(media.data ?? []).map((m) => (
            <div
              key={m.id}
              className="group overflow-hidden rounded-xl border border-zinc-200 dark:border-zinc-800"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={m.url}
                alt={m.name}
                className="h-32 w-full object-cover"
              />
              <div className="grid gap-1 px-3 py-2.5">
                <p className="truncate text-xs font-medium">{m.name}</p>
                <p className="text-[11px] text-zinc-400">
                  {(m.sizeBytes / 1024).toFixed(0)} KB · {m.mimeType}
                </p>
                <div className="mt-1 flex gap-1">
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-7 rounded-md text-xs"
                    onClick={() => {
                      void navigator.clipboard.writeText(m.url);
                      toast.success("URL copied.");
                    }}
                  >
                    <Copy className="mr-1 h-3 w-3" /> Copy URL
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-7 rounded-md text-xs text-red-600"
                    onClick={() => setDeleting(m)}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(open) => !open && setDeleting(null)}
        title="Delete this image?"
        description="Pages or sections using this URL will show a broken image."
        confirmLabel="Delete image"
        onConfirm={async () => {
          if (!deleting) return;
          await adminApi.deleteMedia(deleting.id);
          toast.success("Image deleted.");
          setDeleting(null);
          media.reload();
        }}
      />
    </Panel>
  );
}

/* ─────────────────────────── Page shell ────────────────────────────── */

export default function AdminStorefrontPage() {
  return (
    <div className="grid gap-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-xl font-semibold tracking-tight">
            <FileText className="h-5 w-5" /> Storefront
          </h2>
          <p className="mt-1 max-w-2xl text-sm text-zinc-500">
            Run the customer-facing website from here: content pages, homepage
            sections and images. Everything saves to the database and renders
            live — no code changes needed.
          </p>
        </div>
        <Link
          href="/"
          target="_blank"
          className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-zinc-200 px-4 text-sm font-medium hover:bg-zinc-50 dark:border-zinc-800 dark:hover:bg-zinc-900"
        >
          View storefront <ExternalLink className="h-4 w-4" />
        </Link>
      </div>
      <Tabs defaultValue="pages">
        <TabsList className="rounded-xl">
          <TabsTrigger value="pages">Content pages</TabsTrigger>
          <TabsTrigger value="sections">Homepage sections</TabsTrigger>
          <TabsTrigger value="media">Media</TabsTrigger>
        </TabsList>
        <TabsContent value="pages" className="mt-5">
          <PagesTab />
        </TabsContent>
        <TabsContent value="sections" className="mt-5">
          <SectionsTab />
        </TabsContent>
        <TabsContent value="media" className="mt-5">
          <MediaTab />
        </TabsContent>
      </Tabs>
    </div>
  );
}
