"use client";

import { useEffect, useState } from "react";
import { Building2, CreditCard, HandCoins, Loader2, Save } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import {
  ErrorState,
  Panel,
  PanelHeader,
  TableSkeleton,
} from "@/components/admin/bits";
import { useAdminQuery } from "@/components/admin/use-admin-query";
import {
  adminApi,
  type StoreSettings,
} from "@/lib/services/admin";
import { Field } from "../page";

const inputCls = "h-10 rounded-lg bg-white dark:bg-zinc-900";
type Payments = StoreSettings["payments"];

function dollars(cents: number | null): string {
  return cents == null ? "" : String(cents / 100);
}
function toCents(value: string): number | null {
  const n = Number(value);
  return value.trim() === "" || Number.isNaN(n) ? null : Math.round(n * 100);
}

export default function AdminPaymentsPage() {
  const settings = useAdminQuery(() => adminApi.settings());
  const [draft, setDraft] = useState<Payments | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (settings.data && !draft) setDraft(settings.data.payments);
  }, [settings.data, draft]);

  async function save() {
    if (!draft) return;
    setSaving(true);
    try {
      const updated = await adminApi.updateSettings({ payments: draft });
      setDraft(updated.payments);
      toast.success("Payment methods saved — checkout is updated.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Save failed.");
    } finally {
      setSaving(false);
    }
  }

  if (settings.error) {
    return <ErrorState message={settings.error} onRetry={settings.reload} />;
  }
  if (settings.loading || !draft) return <TableSkeleton rows={8} />;

  const p = draft;
  const bank = p.bank;
  const cod = p.cod;

  return (
    <div className="grid gap-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold tracking-tight">
            Payment Methods
          </h2>
          <p className="mt-1 max-w-2xl text-sm text-zinc-500">
            Configure how customers pay at checkout. Bank Deposit and Cash on
            Delivery run entirely on this configuration — no Stripe account
            required. Changes apply to checkout immediately.
          </p>
        </div>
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
          Save payment methods
        </Button>
      </div>

      {/* ── Card ──────────────────────────────────────────────────────── */}
      <Panel>
        <PanelHeader
          title="Card payments"
          sub="Processed by the configured card provider (Stripe when its keys are set on the server, otherwise the built-in mock provider for development)."
          action={<CreditCard className="h-5 w-5 text-zinc-400" />}
        />
        <div className="px-5 py-4">
          <label className="flex items-center justify-between text-sm">
            <span>
              Accept card payments at checkout
              <span className="block text-xs text-zinc-400">
                Turn off to offer only Bank Deposit and Cash on Delivery.
              </span>
            </span>
            <Switch
              checked={p.cardEnabled}
              onCheckedChange={(v) => setDraft({ ...p, cardEnabled: v })}
            />
          </label>
        </div>
      </Panel>

      {/* ── Bank deposit ──────────────────────────────────────────────── */}
      <Panel>
        <PanelHeader
          title="Direct Bank Deposit / Bank Transfer"
          sub="Customers transfer to this account, upload their proof, and your team verifies the payment on the order page before the order is marked paid."
          action={<Building2 className="h-5 w-5 text-zinc-400" />}
        />
        <div className="grid gap-4 px-5 py-5">
          <label className="flex items-center justify-between text-sm">
            <span className="font-medium">Enable Bank Deposit</span>
            <Switch
              checked={bank.enabled}
              onCheckedChange={(v) =>
                setDraft({ ...p, bank: { ...bank, enabled: v } })
              }
            />
          </label>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Bank name">
              <Input
                className={inputCls}
                placeholder="Meezan Bank"
                value={bank.bankName}
                onChange={(e) =>
                  setDraft({ ...p, bank: { ...bank, bankName: e.target.value } })
                }
              />
            </Field>
            <Field label="Account title">
              <Input
                className={inputCls}
                placeholder="VELORA (Pvt) Ltd"
                value={bank.accountTitle}
                onChange={(e) =>
                  setDraft({
                    ...p,
                    bank: { ...bank, accountTitle: e.target.value },
                  })
                }
              />
            </Field>
            <Field label="Account number">
              <Input
                className={inputCls}
                placeholder="0101-0101234567"
                value={bank.accountNumber}
                onChange={(e) =>
                  setDraft({
                    ...p,
                    bank: { ...bank, accountNumber: e.target.value },
                  })
                }
              />
            </Field>
            <Field label="IBAN">
              <Input
                className={inputCls}
                placeholder="PK36 MEZN 0001 0101 0123 4567"
                value={bank.iban}
                onChange={(e) =>
                  setDraft({ ...p, bank: { ...bank, iban: e.target.value } })
                }
              />
            </Field>
          </div>
          <Field
            label="Instructions shown to the customer"
            hint="Shown at checkout and again on the order page: where to transfer, what to include, and what happens next."
          >
            <Textarea
              rows={3}
              className="rounded-lg bg-white dark:bg-zinc-900"
              placeholder="Transfer the order total to the account above, then upload a screenshot or PDF of the transfer here. Orders ship once our team verifies the payment (usually within one business day)."
              value={bank.instructions}
              onChange={(e) =>
                setDraft({
                  ...p,
                  bank: { ...bank, instructions: e.target.value },
                })
              }
            />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Reference hint">
              <Input
                className={inputCls}
                value={bank.referenceHint}
                onChange={(e) =>
                  setDraft({
                    ...p,
                    bank: { ...bank, referenceHint: e.target.value },
                  })
                }
              />
            </Field>
            <label className="flex items-end justify-between pb-1 text-sm">
              <span>
                Require proof upload before approval
                <span className="block text-xs text-zinc-400">
                  When on, a payment can only be approved after the customer
                  uploads proof.
                </span>
              </span>
              <Switch
                checked={bank.requireProof}
                onCheckedChange={(v) =>
                  setDraft({ ...p, bank: { ...bank, requireProof: v } })
                }
              />
            </label>
          </div>
        </div>
      </Panel>

      {/* ── Cash on delivery ──────────────────────────────────────────── */}
      <Panel>
        <PanelHeader
          title="Cash on Delivery (COD)"
          sub="The customer pays the courier in cash. The order is confirmed immediately and the payment is marked collected when the order is delivered."
          action={<HandCoins className="h-5 w-5 text-zinc-400" />}
        />
        <div className="grid gap-4 px-5 py-5">
          <label className="flex items-center justify-between text-sm">
            <span className="font-medium">Enable Cash on Delivery</span>
            <Switch
              checked={cod.enabled}
              onCheckedChange={(v) =>
                setDraft({ ...p, cod: { ...cod, enabled: v } })
              }
            />
          </label>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="COD fee (USD)" hint="Added to the order total. 0 = free.">
              <Input
                className={inputCls}
                type="number"
                inputMode="decimal"
                min={0}
                step="0.01"
                value={cod.feeCents / 100}
                onChange={(e) =>
                  setDraft({
                    ...p,
                    cod: {
                      ...cod,
                      feeCents: Math.round(Number(e.target.value) * 100) || 0,
                    },
                  })
                }
              />
            </Field>
            <Field label="Minimum order (USD)" hint="Blank = no minimum.">
              <Input
                className={inputCls}
                type="number"
                inputMode="decimal"
                min={0}
                step="0.01"
                value={dollars(cod.minOrderCents)}
                onChange={(e) =>
                  setDraft({
                    ...p,
                    cod: { ...cod, minOrderCents: toCents(e.target.value) },
                  })
                }
              />
            </Field>
            <Field label="Maximum order (USD)" hint="Blank = no maximum.">
              <Input
                className={inputCls}
                type="number"
                inputMode="decimal"
                min={0}
                step="0.01"
                value={dollars(cod.maxOrderCents)}
                onChange={(e) =>
                  setDraft({
                    ...p,
                    cod: { ...cod, maxOrderCents: toCents(e.target.value) },
                  })
                }
              />
            </Field>
          </div>
          <Field
            label="Eligible zones"
            hint="Comma-separated shipping zones or states (e.g. Punjab, Nationwide). Leave blank to offer COD everywhere."
          >
            <Input
              className={inputCls}
              placeholder="Nationwide"
              value={cod.eligibleZones.join(", ")}
              onChange={(e) =>
                setDraft({
                  ...p,
                  cod: {
                    ...cod,
                    eligibleZones: e.target.value
                      .split(",")
                      .map((z) => z.trim())
                      .filter(Boolean),
                  },
                })
              }
            />
          </Field>
          <Field label="Note shown to the customer">
            <Textarea
              rows={2}
              className="rounded-lg bg-white dark:bg-zinc-900"
              value={cod.note}
              onChange={(e) =>
                setDraft({ ...p, cod: { ...cod, note: e.target.value } })
              }
            />
          </Field>
        </div>
      </Panel>
    </div>
  );
}
