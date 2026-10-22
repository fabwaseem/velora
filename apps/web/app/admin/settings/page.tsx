"use client";

import { useEffect, useState } from "react";
import { Loader2, Plus, Save, X } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  ErrorState,
  Panel,
  PanelHeader,
  TableSkeleton,
} from "@/components/admin/bits";
import { ImageField } from "@/components/admin/ImageField";
import { useAdminQuery } from "@/components/admin/use-admin-query";
import { adminApi, type StoreSettings } from "@/lib/services/admin";
import { ShippingManager } from "./_components/ShippingManager";

export function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs font-medium tracking-wide text-zinc-500 uppercase">
        {label}
      </span>
      {children}
      {hint ? (
        <span className="mt-1 block text-xs text-zinc-400">{hint}</span>
      ) : null}
    </label>
  );
}

const inputCls = "h-10 rounded-lg bg-white dark:bg-zinc-900";

function SaveBar({
  saving,
  onSave,
  label = "Save changes",
}: {
  saving: boolean;
  onSave: () => void;
  label?: string;
}) {
  return (
    <div className="flex justify-end border-t border-zinc-100 px-5 py-4 dark:border-zinc-800/60">
      <Button
        className="h-10 rounded-lg bg-zinc-900 px-5 text-white hover:bg-zinc-800 dark:bg-white dark:text-zinc-900"
        disabled={saving}
        onClick={onSave}
      >
        {saving ? (
          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
        ) : (
          <Save className="mr-2 h-4 w-4" />
        )}
        {label}
      </Button>
    </div>
  );
}

export default function AdminSettingsPage() {
  const settings = useAdminQuery(() => adminApi.settings());
  const [draft, setDraft] = useState<StoreSettings | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (settings.data && !draft) setDraft(settings.data);
  }, [settings.data, draft]);

  async function save(patch: Partial<StoreSettings>, message: string) {
    setSaving(true);
    try {
      const updated = await adminApi.updateSettings(patch);
      setDraft(updated);
      toast.success(message);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Save failed.");
    } finally {
      setSaving(false);
    }
  }

  if (settings.error) {
    return <ErrorState message={settings.error} onRetry={settings.reload} />;
  }
  if (settings.loading || !draft) {
    return (
      <div className="grid gap-5">
        <TableSkeleton />
        <TableSkeleton />
      </div>
    );
  }

  const s = draft;

  return (
    <div className="grid gap-5">
      <div>
        <h2 className="text-xl font-semibold tracking-tight">Store Settings</h2>
        <p className="mt-1 text-sm text-zinc-500">
          Everything here is stored in the database and applied to the live
          storefront immediately after saving. Payment methods live on their
          own page; homepage content under Storefront.
        </p>
      </div>

      <Tabs defaultValue="general">
        <TabsList className="rounded-xl">
          <TabsTrigger value="general">General</TabsTrigger>
          <TabsTrigger value="shipping">Shipping &amp; Tax</TabsTrigger>
          <TabsTrigger value="emails">Emails</TabsTrigger>
        </TabsList>

        {/* ── General ─────────────────────────────────────────────────── */}
        <TabsContent value="general" className="mt-5 grid gap-5">
          <Panel>
            <PanelHeader
              title="Store identity"
              sub="Name, domain and customer contact details used across the storefront, checkout and emails."
            />
            <div className="grid gap-4 px-5 py-5 sm:grid-cols-2">
              <Field label="Store name">
                <Input
                  className={inputCls}
                  value={s.storeName}
                  onChange={(e) => setDraft({ ...s, storeName: e.target.value })}
                />
              </Field>
              <Field label="Storefront domain">
                <Input
                  className={inputCls}
                  value={s.domain}
                  onChange={(e) => setDraft({ ...s, domain: e.target.value })}
                />
              </Field>
              <Field label="Currency (ISO code)">
                <Input
                  className={inputCls}
                  maxLength={3}
                  value={s.currency}
                  onChange={(e) =>
                    setDraft({ ...s, currency: e.target.value.toUpperCase() })
                  }
                />
              </Field>
              <Field label="Returns window (days)">
                <Input
                  className={inputCls}
                  type="number"
                  inputMode="numeric"
                  min={0}
                  value={s.returnsWindowDays}
                  onChange={(e) =>
                    setDraft({
                      ...s,
                      returnsWindowDays: Number(e.target.value) || 0,
                    })
                  }
                />
              </Field>
              <Field label="Contact email">
                <Input
                  className={inputCls}
                  value={s.contactEmail}
                  onChange={(e) =>
                    setDraft({ ...s, contactEmail: e.target.value })
                  }
                />
              </Field>
              <Field label="Contact phone">
                <Input
                  className={inputCls}
                  value={s.contactPhone}
                  onChange={(e) =>
                    setDraft({ ...s, contactPhone: e.target.value })
                  }
                />
              </Field>
              <div className="sm:col-span-2">
                <Field label="Store address">
                  <Textarea
                    value={s.address}
                    onChange={(e) => setDraft({ ...s, address: e.target.value })}
                    className="rounded-lg bg-white dark:bg-zinc-900"
                    rows={2}
                  />
                </Field>
              </div>
            </div>
            <SaveBar
              saving={saving}
              onSave={() =>
                void save(
                  {
                    storeName: s.storeName,
                    domain: s.domain,
                    currency: s.currency,
                    contactEmail: s.contactEmail,
                    contactPhone: s.contactPhone,
                    address: s.address,
                    returnsWindowDays: s.returnsWindowDays,
                  },
                  "Store identity saved.",
                )
              }
            />
          </Panel>

          <Panel>
            <PanelHeader
              title="Branding"
              sub="Logo and tagline shown in the header and footer of every page."
            />
            <div className="grid gap-4 px-5 py-5">
              <Field label="Logo image">
                <ImageField
                  value={s.branding.logoUrl ?? ""}
                  onChange={(url) =>
                    setDraft({ ...s, branding: { ...s.branding, logoUrl: url } })
                  }
                />
              </Field>
              <Field label="Favicon">
                <ImageField
                  value={s.branding.faviconUrl ?? ""}
                  onChange={(url) =>
                    setDraft({
                      ...s,
                      branding: { ...s.branding, faviconUrl: url },
                    })
                  }
                />
              </Field>
              <Field label="Tagline">
                <Input
                  className={inputCls}
                  value={s.branding.tagline ?? ""}
                  onChange={(e) =>
                    setDraft({
                      ...s,
                      branding: { ...s.branding, tagline: e.target.value },
                    })
                  }
                />
              </Field>
            </div>
            <SaveBar
              saving={saving}
              onSave={() => void save({ branding: s.branding }, "Branding saved.")}
            />
          </Panel>

          <Panel>
            <PanelHeader
              title="Announcement bar"
              sub="The scrolling strip at the very top of the storefront."
            />
            <div className="grid gap-4 px-5 py-5">
              <label className="flex items-center justify-between text-sm">
                <span>Show announcement bar</span>
                <Switch
                  checked={s.announcementEnabled}
                  onCheckedChange={(v) =>
                    setDraft({ ...s, announcementEnabled: v })
                  }
                />
              </label>
              <div className="grid gap-2">
                {s.announcements.map((a, i) => (
                  <div key={i} className="flex items-center gap-2">
                    <Input
                      className={inputCls}
                      value={a}
                      onChange={(e) => {
                        const next = [...s.announcements];
                        next[i] = e.target.value;
                        setDraft({ ...s, announcements: next });
                      }}
                    />
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() =>
                        setDraft({
                          ...s,
                          announcements: s.announcements.filter(
                            (_, j) => j !== i,
                          ),
                        })
                      }
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  </div>
                ))}
                <Button
                  variant="outline"
                  className="h-9 w-fit rounded-lg"
                  onClick={() =>
                    setDraft({ ...s, announcements: [...s.announcements, ""] })
                  }
                >
                  <Plus className="mr-1.5 h-4 w-4" /> Add announcement
                </Button>
              </div>
            </div>
            <SaveBar
              saving={saving}
              onSave={() =>
                void save(
                  {
                    announcementEnabled: s.announcementEnabled,
                    announcements: s.announcements.filter((a) => a.trim()),
                  },
                  "Announcement bar saved.",
                )
              }
            />
          </Panel>

          <Panel>
            <PanelHeader
              title="Social links & SEO defaults"
              sub="Social profiles shown in the footer, and the default title/description used by search engines."
            />
            <div className="grid gap-4 px-5 py-5 sm:grid-cols-2">
              {(
                [
                  "instagram",
                  "facebook",
                  "twitter",
                  "pinterest",
                  "tiktok",
                  "youtube",
                ] as const
              ).map((key) => (
                <Field key={key} label={key.charAt(0).toUpperCase() + key.slice(1)}>
                  <Input
                    className={inputCls}
                    placeholder="https://…"
                    value={s.socialLinks[key] ?? ""}
                    onChange={(e) =>
                      setDraft({
                        ...s,
                        socialLinks: { ...s.socialLinks, [key]: e.target.value },
                      })
                    }
                  />
                </Field>
              ))}
              <Field label="Default SEO title">
                <Input
                  className={inputCls}
                  value={s.seo.title ?? ""}
                  onChange={(e) =>
                    setDraft({ ...s, seo: { ...s.seo, title: e.target.value } })
                  }
                />
              </Field>
              <Field label="Social share image">
                <ImageField
                  value={s.seo.ogImageUrl ?? ""}
                  onChange={(url) =>
                    setDraft({ ...s, seo: { ...s.seo, ogImageUrl: url } })
                  }
                />
              </Field>
              <div className="sm:col-span-2">
                <Field label="Default SEO description">
                  <Textarea
                    value={s.seo.description ?? ""}
                    onChange={(e) =>
                      setDraft({
                        ...s,
                        seo: { ...s.seo, description: e.target.value },
                      })
                    }
                    className="rounded-lg bg-white dark:bg-zinc-900"
                    rows={2}
                  />
                </Field>
              </div>
            </div>
            <SaveBar
              saving={saving}
              onSave={() =>
                void save(
                  { socialLinks: s.socialLinks, seo: s.seo },
                  "Social links & SEO saved.",
                )
              }
            />
          </Panel>
        </TabsContent>

        {/* ── Shipping & tax ──────────────────────────────────────────── */}
        <TabsContent value="shipping" className="mt-5 grid gap-5">
          <Panel>
            <PanelHeader
              title="Tax & free shipping"
              sub="Applied by the pricing engine to every cart and checkout total."
            />
            <div className="grid gap-4 px-5 py-5 sm:grid-cols-2">
              <Field
                label="Tax rate (%)"
                hint="Charged on the after-discount subtotal."
              >
                <Input
                  className={inputCls}
                  type="number"
                  inputMode="decimal"
                  min={0}
                  step="0.1"
                  value={s.taxRatePercent}
                  onChange={(e) =>
                    setDraft({
                      ...s,
                      taxRatePercent: Number(e.target.value) || 0,
                    })
                  }
                />
              </Field>
              <Field
                label="Free shipping threshold (USD)"
                hint="Orders at or above this after-discount amount ship free."
              >
                <Input
                  className={inputCls}
                  type="number"
                  inputMode="decimal"
                  min={0}
                  step="0.01"
                  value={s.freeShipThresholdCents / 100}
                  onChange={(e) =>
                    setDraft({
                      ...s,
                      freeShipThresholdCents:
                        Math.round(Number(e.target.value) * 100) || 0,
                    })
                  }
                />
              </Field>
            </div>
            <SaveBar
              saving={saving}
              onSave={() =>
                void save(
                  {
                    taxRatePercent: s.taxRatePercent,
                    freeShipThresholdCents: s.freeShipThresholdCents,
                  },
                  "Tax & free-shipping rules saved.",
                )
              }
            />
          </Panel>
          <ShippingManager />
        </TabsContent>

        {/* ── Emails ──────────────────────────────────────────────────── */}
        <TabsContent value="emails" className="mt-5 grid gap-5">
          <Panel>
            <PanelHeader
              title="Transactional emails"
              sub="Sender identity and notifications. Delivery itself uses the server's configured mail provider (environment), never stored here."
            />
            <div className="grid gap-4 px-5 py-5 sm:grid-cols-2">
              <Field label="Sender name">
                <Input
                  className={inputCls}
                  value={s.email.fromName}
                  onChange={(e) =>
                    setDraft({
                      ...s,
                      email: { ...s.email, fromName: e.target.value },
                    })
                  }
                />
              </Field>
              <Field label="Sender email">
                <Input
                  className={inputCls}
                  placeholder="orders@yourstore.com"
                  value={s.email.fromEmail}
                  onChange={(e) =>
                    setDraft({
                      ...s,
                      email: { ...s.email, fromEmail: e.target.value },
                    })
                  }
                />
              </Field>
              <Field label="Admin notification email">
                <Input
                  className={inputCls}
                  placeholder="you@yourstore.com"
                  value={s.email.adminNotifyEmail}
                  onChange={(e) =>
                    setDraft({
                      ...s,
                      email: { ...s.email, adminNotifyEmail: e.target.value },
                    })
                  }
                />
              </Field>
              <label className="flex items-end justify-between pb-1 text-sm">
                <span>Email me about new orders</span>
                <Switch
                  checked={s.email.notifyOnOrder}
                  onCheckedChange={(v) =>
                    setDraft({ ...s, email: { ...s.email, notifyOnOrder: v } })
                  }
                />
              </label>
            </div>
            <SaveBar
              saving={saving}
              onSave={() => void save({ email: s.email }, "Email settings saved.")}
            />
          </Panel>

          <Panel>
            <PanelHeader
              title="Email subjects"
              sub="Placeholders: order number, total and store name can be inserted with double curly braces."
            />
            <div className="grid gap-4 px-5 py-5">
              <Field label="Order confirmation">
                <Input
                  className={inputCls}
                  value={s.email.orderConfirmationSubject}
                  onChange={(e) =>
                    setDraft({
                      ...s,
                      email: {
                        ...s.email,
                        orderConfirmationSubject: e.target.value,
                      },
                    })
                  }
                />
              </Field>
              <Field label="Bank payment approved">
                <Input
                  className={inputCls}
                  value={s.email.paymentApprovedSubject}
                  onChange={(e) =>
                    setDraft({
                      ...s,
                      email: {
                        ...s.email,
                        paymentApprovedSubject: e.target.value,
                      },
                    })
                  }
                />
              </Field>
              <Field label="Bank payment rejected">
                <Input
                  className={inputCls}
                  value={s.email.paymentRejectedSubject}
                  onChange={(e) =>
                    setDraft({
                      ...s,
                      email: {
                        ...s.email,
                        paymentRejectedSubject: e.target.value,
                      },
                    })
                  }
                />
              </Field>
            </div>
            <SaveBar
              saving={saving}
              onSave={() => void save({ email: s.email }, "Email subjects saved.")}
            />
          </Panel>
        </TabsContent>
      </Tabs>
    </div>
  );
}
