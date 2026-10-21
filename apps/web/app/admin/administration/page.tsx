"use client";

import { useState } from "react";
import Link from "next/link";
import { BellOff, ScrollText, ShieldCheck } from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Input } from "@/components/ui/input";
import { Panel, PanelHeader } from "@/components/admin/bits";
import { DataTable, type Column } from "@/components/admin/DataTable";
import { useAdminQuery } from "@/components/admin/use-admin-query";
import { getAuthClient, type SessionUserLike } from "@/lib/auth-client";
import {
  adminApi,
  formatDateTime,
  type AuditLogItem,
} from "@/lib/services/admin";

function initials(name: string): string {
  return name
    .split(" ")
    .map((p) => p.charAt(0))
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

const prettyAction = (action: string) =>
  action.replace(/^admin\./, "").replace(/[._]/g, " ");

export default function AdminAdministrationPage() {
  const authClient = getAuthClient();
  const { data: session } = authClient.useSession();
  const me = (session?.user ?? null) as SessionUserLike | null;

  const [auditPage, setAuditPage] = useState(1);
  const [entityFilter, setEntityFilter] = useState("");

  const users = useAdminQuery(() => adminApi.customers({ limit: 100 }), []);
  const admins = (users.data?.items ?? []).filter((u) => u.role === "ADMIN");

  const audit = useAdminQuery(
    () =>
      adminApi.auditLog({
        page: auditPage,
        limit: 15,
        entity: entityFilter.trim() || undefined,
      }),
    [auditPage, entityFilter],
  );

  const auditColumns: Column<AuditLogItem>[] = [
    {
      key: "when",
      header: "When",
      cell: (a) => (
        <span className="whitespace-nowrap text-clay dark:text-zinc-400">
          {formatDateTime(a.createdAt)}
        </span>
      ),
    },
    {
      key: "actor",
      header: "Actor",
      cell: (a) => (
        <span className="block max-w-48 truncate font-medium text-ink dark:text-zinc-200">
          {a.actorEmail ?? a.actorId ?? "system"}
        </span>
      ),
    },
    {
      key: "action",
      header: "Action",
      cell: (a) => (
        <span className="inline-flex rounded-md bg-parchment px-2 py-1 font-mono text-[11.5px] font-semibold text-ink capitalize dark:bg-white/8 dark:text-zinc-200">
          {prettyAction(a.action)}
        </span>
      ),
    },
    {
      key: "entity",
      header: "Entity",
      cell: (a) => (
        <span className="whitespace-nowrap">
          {a.entity}
          {a.entityId ? (
            <span className="block max-w-44 truncate font-mono text-[11px] text-clay dark:text-zinc-500">
              {a.entityId}
            </span>
          ) : null}
        </span>
      ),
    },
    {
      key: "meta",
      header: "Details",
      cell: (a) => (
        <span
          className="block max-w-56 truncate font-mono text-[11.5px] text-clay dark:text-zinc-500"
          title={a.meta ? JSON.stringify(a.meta) : undefined}
        >
          {a.meta ? JSON.stringify(a.meta) : "—"}
        </span>
      ),
    },
    {
      key: "ip",
      header: "IP",
      cell: (a) => (
        <span className="font-mono text-[12px] text-clay dark:text-zinc-500">
          {a.ip ?? "—"}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <Panel className="p-5">
          <h3 className="flex items-center gap-2 text-[11px] font-bold tracking-[0.16em] text-clay uppercase dark:text-zinc-500">
            <ShieldCheck className="size-4" /> Your admin profile
          </h3>
          {me ? (
            <div className="mt-4 flex items-center gap-3.5">
              <Avatar className="size-12">
                <AvatarFallback className="bg-bronze text-sm font-bold text-ivory">
                  {initials(me.name ?? "A")}
                </AvatarFallback>
              </Avatar>
              <div className="min-w-0">
                <p className="truncate font-display text-lg font-semibold text-ink dark:text-zinc-50">
                  {me.name}
                </p>
                <p className="truncate text-sm text-clay dark:text-zinc-500">{me.email}</p>
                <p className="mt-0.5 text-xs font-semibold tracking-wide text-bronze-deep uppercase dark:text-bronze-soft">
                  Role · {me.role ?? "ADMIN"}
                </p>
              </div>
            </div>
          ) : null}
          <p className="mt-4 text-[13px] leading-relaxed text-clay dark:text-zinc-500">
            Name, password and security settings are managed from your account area
            (Better Auth). Role changes and account disabling for other users happen on
            their customer record.
          </p>
          <Link
            href="/account/settings"
            className="mt-3 inline-block text-sm font-semibold text-bronze-deep hover:underline dark:text-bronze-soft"
          >
            Open account settings →
          </Link>
        </Panel>

        <Panel className="xl:col-span-2">
          <PanelHeader
            title="Admin users"
            sub="Accounts carrying the ADMIN role — full console access"
          />
          <ul className="divide-y divide-ink/5 px-5 pb-4 dark:divide-white/5">
            {admins.map((a) => (
              <li key={a.id}>
                <Link
                  href={`/admin/customers/${a.id}`}
                  className="flex items-center gap-3 py-3 transition-colors hover:bg-parchment/50 dark:hover:bg-white/3"
                >
                  <Avatar className="size-9">
                    <AvatarFallback className="bg-ink text-[11px] font-bold text-ivory dark:bg-zinc-100 dark:text-zinc-900">
                      {initials(a.name)}
                    </AvatarFallback>
                  </Avatar>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold text-ink dark:text-zinc-100">
                      {a.name}
                      {me && a.id === me.id ? (
                        <span className="ml-2 rounded-full bg-bronze/15 px-2 py-0.5 text-[10px] font-bold tracking-wide text-bronze-deep uppercase dark:text-bronze-soft">
                          You
                        </span>
                      ) : null}
                    </span>
                    <span className="block truncate text-xs text-clay dark:text-zinc-500">
                      {a.email}
                    </span>
                  </span>
                  <span className="text-xs text-clay dark:text-zinc-500">
                    since {new Date(a.createdAt).toLocaleDateString()}
                  </span>
                </Link>
              </li>
            ))}
            {!users.loading && admins.length === 0 ? (
              <li className="py-4 text-sm text-clay">No admin users found.</li>
            ) : null}
            {users.loading ? (
              <li className="py-4 text-sm text-clay">Loading…</li>
            ) : null}
          </ul>
          <p className="px-5 pb-5 text-xs leading-relaxed text-clay dark:text-zinc-500">
            Promote or demote from any customer record — the API blocks self-demotion and
            self-disabling to prevent lockouts.
          </p>
        </Panel>
      </div>

      <Panel>
        <PanelHeader
          title="Audit log"
          sub="Every admin mutation across the console, newest first"
          action={
            <span className="flex items-center gap-2">
              <ScrollText className="size-4 text-clay" />
              <Input
                value={entityFilter}
                onChange={(e) => {
                  setEntityFilter(e.target.value);
                  setAuditPage(1);
                }}
                placeholder="Filter by entity (Order, Product…)"
                className="h-9 w-60 rounded-lg bg-white dark:bg-zinc-900"
              />
            </span>
          }
        />
        <DataTable
          rows={audit.data?.items ?? []}
          columns={auditColumns}
          rowKey={(a) => a.id}
          loading={audit.loading}
          error={audit.error}
          onRetry={audit.reload}
          emptyTitle="No audit entries"
          emptySub="Admin actions will be recorded here as they happen."
          pagination={
            audit.data
              ? {
                  page: audit.data.page,
                  totalPages: audit.data.totalPages,
                  total: audit.data.total,
                  limit: audit.data.limit,
                  onPageChange: setAuditPage,
                }
              : undefined
          }
        />
      </Panel>

      <Panel className="flex items-start gap-3.5 p-5">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-parchment text-clay dark:bg-white/6">
          <BellOff className="size-5" />
        </span>
        <div>
          <p className="font-display text-[17px] font-semibold text-ink dark:text-zinc-50">
            Notifications
          </p>
          <p className="mt-1 max-w-2xl text-sm leading-relaxed text-clay dark:text-zinc-500">
            Customer-facing order notifications are sent by the API automatically
            (order confirmations, shipping and refund emails via the mail queue). An
            admin notification centre — low-stock digests and new-order alerts inside
            this console — needs new backend endpoints and is listed in the handover
            doc. Live counters already surface in the sidebar (pending reviews, low
            stock).
          </p>
        </div>
      </Panel>
    </div>
  );
}
