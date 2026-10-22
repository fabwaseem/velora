"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Box,
  Loader2,
  Package,
  Plus,
  Search,
  ShoppingBag,
  Ticket,
  User,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogTitle,
} from "@/components/ui/dialog";
import { adminApi } from "@/lib/services/admin";
import { formatCents } from "@/lib/services/admin";

interface PaletteAction {
  label: string;
  hint: string;
  href: string;
  icon: typeof Box;
}

const ACTIONS: PaletteAction[] = [
  { label: "Go to Overview", hint: "Dashboard", href: "/admin", icon: Box },
  { label: "New product", hint: "Products", href: "/admin/products/new", icon: Plus },
  { label: "All products", hint: "Products", href: "/admin/products", icon: Package },
  { label: "All orders", hint: "Orders", href: "/admin/orders", icon: ShoppingBag },
  { label: "New promotion", hint: "Marketing", href: "/admin/marketing", icon: Ticket },
  { label: "Customers", hint: "Directory", href: "/admin/customers", icon: User },
];

interface LiveResults {
  products: { id: string; slug: string; name: string }[];
  orders: { orderNumber: string; email: string; totals: { totalCents?: number } }[];
  customers: { id: string; name: string; email: string }[];
}

/**
 * ⌘K command palette: jump to any module, run quick actions, or live-search
 * products, orders and customers against the admin API.
 */
export function CommandPalette({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<LiveResults | null>(null);
  const [searching, setSearching] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (open) {
      setQuery("");
      setResults(null);
      setTimeout(() => inputRef.current?.focus(), 40);
    }
  }, [open ]);

  useEffect(() => {
    if (!open || query.trim().length < 2) {
      setResults(null);
      setSearching(false);
      return;
    }
    // Mark searching immediately — otherwise the debounce gap flashes
    // "No results" before the request even starts.
    setSearching(true);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(async () => {
      setSearching(true);
      try {
        const [products, orders, customers] = await Promise.allSettled([
          adminApi.products({ q: query.trim(), limit: 4 }),
          adminApi.orders({ q: query.trim(), limit: 4 }),
          adminApi.customers({ q: query.trim(), limit: 4 }),
        ]);
        setResults({
          products:
            products.status === "fulfilled"
              ? products.value.items.map((p) => ({ id: p.id, slug: p.slug, name: p.name }))
              : [],
          orders:
            orders.status === "fulfilled"
              ? orders.value.items.map((o) => ({
                  orderNumber: o.orderNumber,
                  email: o.email,
                  totals: o.totals as unknown as { totalCents?: number },
                }))
              : [],
          customers:
            customers.status === "fulfilled"
              ? customers.value.items.map((c) => ({ id: c.id, name: c.name, email: c.email }))
              : [],
        });
      } finally {
        setSearching(false);
      }
    }, 260);
  }, [query, open ]);

  const actions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return ACTIONS;
    return ACTIONS.filter((a) => a.label.toLowerCase().includes(q));
  }, [query]);

  const go = (href: string) => {
    onOpenChange(false);
    router.push(href);
  };

  const hasLive =
    results &&
    (results.products.length > 0 || results.orders.length > 0 || results.customers.length > 0);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="top-[18%] max-w-xl translate-y-0 gap-0 overflow-hidden rounded-2xl border-ink/10 bg-white p-0 shadow-2xl dark:border-white/10 dark:bg-zinc-900"
        showCloseButton={false}
      >
        <DialogTitle className="sr-only">Search admin</DialogTitle>
        <div className="flex items-center gap-3 border-b border-ink/8 px-4 dark:border-white/8">
          <Search className="size-5 shrink-0 text-clay" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search products, orders, customers, actions…"
            className="h-13 w-full bg-transparent text-[15px] text-ink outline-none placeholder:text-clay dark:text-zinc-50"
          />
          {searching ? <Loader2 className="size-4 animate-spin text-clay" /> : null}
          <kbd className="hidden shrink-0 rounded border border-ink/10 bg-parchment px-1.5 py-0.5 text-[10px] font-semibold text-clay dark:border-white/10 dark:bg-zinc-800 sm:block">
            ESC
          </kbd>
        </div>

        <div className="max-h-[50vh] overflow-y-auto p-2">
          {actions.length > 0 ? (
            <div>
              <p className="px-2 pt-1 pb-2 text-[11px] font-semibold tracking-[0.14em] text-clay uppercase">
                Actions
              </p>
              {actions.map((action) => (
                <button
                  key={action.label}
                  onClick={() => go(action.href)}
                  className="group flex w-full items-center gap-3 rounded-lg px-2 py-2.5 text-left transition-colors hover:bg-parchment dark:hover:bg-white/5"
                >
                  <span className="flex size-8 items-center justify-center rounded-md bg-parchment text-ink dark:bg-white/8 dark:text-zinc-100">
                    <action.icon className="size-4" />
                  </span>
                  <span className="flex-1 text-sm font-medium text-ink dark:text-zinc-100">
                    {action.label}
                  </span>
                  <span className="text-xs text-clay">{action.hint}</span>
                  <ArrowRight className="size-3.5 text-clay opacity-0 transition-opacity group-hover:opacity-100" />
                </button>
              ))}
            </div>
          ) : null}

          {hasLive ? (
            <div className="mt-2 space-y-3">
              {results.products.length > 0 ? (
                <div>
                  <p className="px-2 pb-1 text-[11px] font-semibold tracking-[0.14em] text-clay uppercase">
                    Products
                  </p>
                  {results.products.map((p) => (
                    <button
                      key={p.id}
                      onClick={() => go(`/admin/products/${p.id}`)}
                      className="flex w-full items-center gap-3 rounded-lg px-2 py-2.5 text-left hover:bg-parchment dark:hover:bg-white/5"
                    >
                      <Package className="size-4 text-clay" />
                      <span className="text-sm text-ink dark:text-zinc-100">{p.name}</span>
                      <span className="text-xs text-clay">{p.slug}</span>
                    </button>
                  ))}
                </div>
              ) : null}
              {results.orders.length > 0 ? (
                <div>
                  <p className="px-2 pb-1 text-[11px] font-semibold tracking-[0.14em] text-clay uppercase">
                    Orders
                  </p>
                  {results.orders.map((o) => (
                    <button
                      key={o.orderNumber}
                      onClick={() => go(`/admin/orders/${o.orderNumber}`)}
                      className="flex w-full items-center gap-3 rounded-lg px-2 py-2.5 text-left hover:bg-parchment dark:hover:bg-white/5"
                    >
                      <ShoppingBag className="size-4 text-clay" />
                      <span className="text-sm font-medium text-ink dark:text-zinc-100">
                        {o.orderNumber}
                      </span>
                      <span className="flex-1 truncate text-xs text-clay">{o.email}</span>
                      {typeof o.totals?.totalCents === "number" ? (
                        <span className="text-xs font-semibold text-ink dark:text-zinc-100">
                          {formatCents(o.totals.totalCents)}
                        </span>
                      ) : null}
                    </button>
                  ))}
                </div>
              ) : null}
              {results.customers.length > 0 ? (
                <div>
                  <p className="px-2 pb-1 text-[11px] font-semibold tracking-[0.14em] text-clay uppercase">
                    Customers
                  </p>
                  {results.customers.map((c) => (
                    <button
                      key={c.id}
                      onClick={() => go(`/admin/customers/${c.id}`)}
                      className="flex w-full items-center gap-3 rounded-lg px-2 py-2.5 text-left hover:bg-parchment dark:hover:bg-white/5"
                    >
                      <User className="size-4 text-clay" />
                      <span className="text-sm text-ink dark:text-zinc-100">{c.name}</span>
                      <span className="truncate text-xs text-clay">{c.email}</span>
                    </button>
                  ))}
                </div>
              ) : null}
            </div>
          ) : null}

          {query.trim().length >= 2 && searching && !hasLive ? (
            <p className="px-3 py-6 text-center text-sm text-clay">Searching…</p>
          ) : null}

          {query.trim().length >= 2 && !searching && !hasLive && actions.length === 0 ? (
            <p className="px-3 py-6 text-center text-sm text-clay">
              No results for “{query}”.
            </p>
          ) : null}
        </div>
      </DialogContent>
    </Dialog>
  );
}
