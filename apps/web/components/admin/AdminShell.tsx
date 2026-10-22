"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BarChart3,
  Boxes,
  ChevronRight,
  ExternalLink,
  CreditCard,
  LayoutDashboard,
  LayoutTemplate,
  LogOut,
  Menu,
  Moon,
  Package,
  RotateCcw,
  Search,
  Settings,
  ShieldCheck,
  ShoppingBag,
  Star,
  Sun,
  Tags,
  Ticket,
  Users,
  Warehouse,
} from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { getAuthClient, type SessionUserLike } from "@/lib/auth-client";
import { apiMode } from "@/lib/services/api-client";
import { adminApi } from "@/lib/services/admin";
import { cn } from "@/lib/utils";
import { CommandPalette } from "./CommandPalette";

interface NavItem {
  label: string;
  href: string;
  icon: typeof LayoutDashboard;
  badgeKey?: "reviews" | "stock";
}

const NAV_GROUPS: { title: string; items: NavItem[] }[] = [
  {
    title: "Overview",
    items: [{ label: "Dashboard", href: "/admin", icon: LayoutDashboard }],
  },
  {
    title: "Commerce",
    items: [
      { label: "Products", href: "/admin/products", icon: Package },
      { label: "Orders", href: "/admin/orders", icon: ShoppingBag },
      { label: "Returns", href: "/admin/returns", icon: RotateCcw },
      { label: "Customers", href: "/admin/customers", icon: Users },
      { label: "Inventory", href: "/admin/inventory", icon: Warehouse, badgeKey: "stock" },
    ],
  },
  {
    title: "Growth",
    items: [
      { label: "Marketing", href: "/admin/marketing", icon: Ticket },
      { label: "Reviews", href: "/admin/reviews", icon: Star, badgeKey: "reviews" },
      { label: "Analytics", href: "/admin/analytics", icon: BarChart3 },
    ],
  },
  {
    title: "Store",
    items: [
      { label: "Catalog", href: "/admin/catalog", icon: Tags },
      { label: "Storefront", href: "/admin/storefront", icon: LayoutTemplate },
      { label: "Payments", href: "/admin/settings/payments", icon: CreditCard },
      { label: "Settings", href: "/admin/settings", icon: Settings },
      { label: "Administration", href: "/admin/administration", icon: ShieldCheck },
    ],
  },
];

const PAGE_TITLES: Record<string, string> = {
  "/admin": "Overview",
  "/admin/products": "Products",
  "/admin/orders": "Orders",
  "/admin/returns": "Returns",
  "/admin/customers": "Customers",
  "/admin/inventory": "Inventory",
  "/admin/marketing": "Marketing",
  "/admin/reviews": "Reviews",
  "/admin/analytics": "Analytics",
  "/admin/catalog": "Catalog",
  "/admin/settings": "Settings",
  "/admin/settings/payments": "Payment Methods",
  "/admin/storefront": "Storefront",
  "/admin/administration": "Administration",
};

function initials(name: string): string {
  return name
    .split(" ")
    .map((p) => p.charAt(0))
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

function SidebarNav({
  pathname,
  badges,
  onNavigate,
}: {
  pathname: string;
  badges: { reviews: number; stock: number };
  onNavigate?: () => void;
}) {
  // Only the single most specific nav item is active: on
  // /admin/settings/payments the Payments item wins over Settings, while
  // detail pages (/admin/products/[id]) still light up their parent item.
  const allHrefs = NAV_GROUPS.flatMap((g) => g.items.map((i) => i.href));
  const activeHref = allHrefs
    .filter((href) =>
      href === "/admin"
        ? pathname === "/admin"
        : pathname === href || pathname.startsWith(`${href}/`),
    )
    .sort((a, b) => b.length - a.length)[0];
  return (
    <nav className="flex-1 space-y-7 overflow-y-auto px-3 py-6">
      {NAV_GROUPS.map((group) => (
        <div key={group.title}>
          <p className="px-3 pb-2 text-[10px] font-bold tracking-[0.22em] text-ivory/40 uppercase dark:text-zinc-500">
            {group.title}
          </p>
          <ul className="space-y-0.5">
            {group.items.map((item) => {
              const active = item.href === activeHref;
              const badge = item.badgeKey ? badges[item.badgeKey] : 0;
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={onNavigate}
                    className={cn(
                      "group flex items-center gap-3 rounded-lg px-3 py-2 text-[13.5px] font-medium transition-all duration-200",
                      active
                        ? "bg-ivory text-ink shadow-sm dark:bg-zinc-100 dark:text-zinc-900"
                        : "text-ivory/65 hover:bg-white/6 hover:text-ivory dark:text-zinc-400 dark:hover:bg-white/5 dark:hover:text-zinc-50",
                    )}
                  >
                    <item.icon
                      className={cn(
                        "size-[18px] shrink-0 transition-colors",
                        active ? "text-bronze-deep" : "text-ivory/45 group-hover:text-bronze-soft dark:text-zinc-500",
                      )}
                      strokeWidth={1.9}
                    />
                    <span className="flex-1">{item.label}</span>
                    {badge > 0 ? (
                      <span
                        className={cn(
                          "flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-[11px] font-bold",
                          active
                            ? "bg-bronze text-ivory"
                            : "bg-bronze/90 text-ivory",
                        )}
                      >
                        {badge}
                      </span>
                    ) : null}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}

function SidebarBrand() {
  return (
    <div className="flex items-center gap-3 px-5 pt-6 pb-2">
      <span className="flex size-9 items-center justify-center bg-bronze font-display text-lg font-semibold text-ivory">
        V
      </span>
      <div>
        <p className="font-display text-[17px] leading-none font-semibold tracking-[0.28em] text-ivory dark:text-zinc-50">
          VELORA
        </p>
        <p className="mt-1 text-[10px] font-semibold tracking-[0.2em] text-ivory/40 uppercase dark:text-zinc-500">
          Admin Console
        </p>
      </div>
    </div>
  );
}

/**
 * Admin shell: role gate (UX layer — the API enforces ADMIN with 403),
 * ink sidebar, topbar with ⌘K search, dark/light theme scoped to /admin.
 */
export function AdminShell({ children }: { children: ReactNode }) {
  // Mock mode: the auth client cannot even be constructed without an API
  // URL, so gate before any session hooks mount.
  if (!apiMode) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-[#f4f1ea] px-6">
        <div className="max-w-md rounded-2xl border border-ink/10 bg-white p-8 text-center shadow-sm">
          <Boxes className="mx-auto size-10 text-bronze" />
          <h1 className="mt-4 font-display text-2xl text-ink">Admin API not configured</h1>
          <p className="mt-2 text-sm leading-relaxed text-clay">
            The admin console talks to the Nest API, but this deployment is running in
            storefront mock mode (<code className="text-ink">NEXT_PUBLIC_API_URL</code> is
            not set). Set it and sign in with an admin account to continue.
          </p>
          <Link
            href="/"
            className="mt-5 inline-block bg-ink px-6 py-3 text-xs font-semibold tracking-[0.18em] text-ivory uppercase transition-colors hover:bg-bronze-deep"
          >
            Back to store
          </Link>
        </div>
      </div>
    );
  }
  return <AdminShellInner>{children}</AdminShellInner>;
}

function AdminShellInner({ children }: { children: ReactNode }) {
  const pathname = usePathname() ?? "/admin";
  const router = useRouter();
  const authClient = getAuthClient();
  const { data: session, isPending } = authClient.useSession();
  const user = (session?.user ?? null) as SessionUserLike | null;

  const [dark, setDark] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [badges, setBadges] = useState({ reviews: 0, stock: 0 });

  useEffect(() => {
    const saved = window.localStorage.getItem("velora-admin-theme");
    if (saved === "dark") setDark(true);
  }, []);

  useEffect(() => {
    window.localStorage.setItem("velora-admin-theme", dark ? "dark" : "light");
  }, [dark]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((v) => !v);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const isAdmin = user?.role === "ADMIN";

  useEffect(() => {
    if (!isAdmin) return;
    let cancelled = false;
    adminApi
      .stats()
      .then((s) => {
        if (!cancelled) {
          setBadges({ reviews: s.pendingReviewsCount, stock: s.lowStockCount });
        }
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [isAdmin, pathname]);

  const title = useMemo(() => {
    if (PAGE_TITLES[pathname]) return PAGE_TITLES[pathname];
    const match = Object.keys(PAGE_TITLES)
      .filter((k) => k !== "/admin" && pathname.startsWith(k))
      .sort((a, b) => b.length - a.length)[0];
    return match ? PAGE_TITLES[match] : "Admin";
  }, [pathname]);

  if (isPending) {
    return (
      <div className="flex min-h-dvh bg-[#f4f1ea]">
        <div className="hidden w-66 shrink-0 bg-ink p-5 lg:block">
          <Skeleton className="h-9 w-32 bg-white/10" />
          <div className="mt-8 space-y-2">
            {Array.from({ length: 8 }).map((_, i) => (
              <Skeleton key={i} className="h-9 w-full bg-white/8" />
            ))}
          </div>
        </div>
        <div className="flex-1 space-y-4 p-6">
          <Skeleton className="h-10 w-64" />
          <Skeleton className="h-64 w-full" />
        </div>
      </div>
    );
  }

  if (!user) {
    if (typeof window !== "undefined") {
      router.replace(`/login?next=${encodeURIComponent(pathname)}`);
    }
    return (
      <div className="flex min-h-dvh items-center justify-center bg-[#f4f1ea]">
        <p className="text-sm text-clay">Redirecting to sign in…</p>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-[#f4f1ea] px-6">
        <div className="max-w-md rounded-2xl border border-ink/10 bg-white p-8 text-center shadow-sm">
          <ShieldCheck className="mx-auto size-10 text-oxblood" />
          <h1 className="mt-4 font-display text-2xl text-ink">Admin access required</h1>
          <p className="mt-2 text-sm leading-relaxed text-clay">
            You are signed in as <span className="font-semibold text-ink">{user.email}</span>,
            which does not carry the ADMIN role. The API enforces this too — admin
            endpoints return 403 for non-admin sessions.
          </p>
          <div className="mt-5 flex justify-center gap-3">
            <Link
              href="/account"
              className="bg-ink px-5 py-2.5 text-xs font-semibold tracking-[0.16em] text-ivory uppercase transition-colors hover:bg-bronze-deep"
            >
              My account
            </Link>
            <Link
              href="/"
              className="border border-ink/15 px-5 py-2.5 text-xs font-semibold tracking-[0.16em] text-ink uppercase transition-colors hover:border-ink/40"
            >
              Storefront
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={cn(dark && "dark")}>
      <div className="flex min-h-dvh bg-[#f4f1ea] font-sans text-ink dark:bg-zinc-950 dark:text-zinc-100">
        {/* Sidebar — desktop */}
        <aside className="sticky top-0 hidden h-dvh w-66 shrink-0 flex-col bg-ink lg:flex dark:bg-zinc-900 dark:ring-1 dark:ring-white/8">
          <SidebarBrand />
          <SidebarNav pathname={pathname} badges={badges} />
          <div className="border-t border-white/8 p-4 dark:border-white/8">
            <Link
              href="/"
              className="flex items-center gap-2 px-2 text-[13px] font-medium text-ivory/60 transition-colors hover:text-ivory dark:text-zinc-400 dark:hover:text-zinc-50"
            >
              <ExternalLink className="size-4" />
              View storefront
              <ChevronRight className="ml-auto size-4 opacity-50" />
            </Link>
          </div>
        </aside>

        {/* Sidebar — mobile drawer */}
        <Sheet open={mobileNavOpen} onOpenChange={setMobileNavOpen}>
          <SheetContent
            side="left"
            showCloseButton={false}
            className="w-72 bg-ink p-0 dark:bg-zinc-900"
          >
            <SheetTitle className="sr-only">Admin navigation</SheetTitle>
            <div className="flex h-full flex-col">
              <SidebarBrand />
              <SidebarNav
                pathname={pathname}
                badges={badges}
                onNavigate={() => setMobileNavOpen(false)}
              />
            </div>
          </SheetContent>
        </Sheet>

        {/* Main column */}
        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-ink/8 bg-[#f4f1ea]/85 px-4 backdrop-blur-md sm:px-6 dark:border-white/8 dark:bg-zinc-950/85">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open admin navigation"
              className="-ml-1 flex size-11 shrink-0 items-center justify-center rounded-lg transition-colors hover:bg-ink/5 lg:hidden dark:hover:bg-white/8"
            >
              <Menu className="size-5" />
            </button>
            <div className="min-w-0">
              <h1 className="truncate font-display text-xl leading-none font-semibold sm:text-[22px]">
                {title}
              </h1>
              <p className="mt-1 hidden text-xs text-clay sm:block dark:text-zinc-500">
                {new Date().toLocaleDateString("en-US", {
                  weekday: "long",
                  day: "numeric",
                  month: "long",
                  year: "numeric",
                })}
              </p>
            </div>

            <div className="ml-auto flex items-center gap-1.5 sm:gap-2">
              <button
                type="button"
                onClick={() => setPaletteOpen(true)}
                className="flex h-10 min-w-0 items-center gap-2.5 rounded-lg border border-ink/10 bg-white/70 pr-3 pl-3 text-sm text-clay transition-all hover:border-ink/25 hover:text-ink sm:w-64 sm:pr-2 dark:border-white/10 dark:bg-white/5 dark:text-zinc-400 dark:hover:border-white/25 dark:hover:text-zinc-100"
              >
                <Search className="size-4 shrink-0" />
                <span className="flex-1 truncate text-left">Search…</span>
                <kbd className="hidden rounded border border-ink/10 bg-parchment px-1.5 py-0.5 text-[10px] font-semibold sm:block dark:border-white/10 dark:bg-zinc-800">
                  ⌘K
                </kbd>
              </button>
              <button
                type="button"
                onClick={() => setDark((v) => !v)}
                aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
                className="flex size-10 items-center justify-center rounded-lg border border-ink/10 bg-white/70 transition-colors hover:border-ink/25 dark:border-white/10 dark:bg-white/5 dark:hover:border-white/25"
              >
                {dark ? <Sun className="size-[18px]" /> : <Moon className="size-[18px]" />}
              </button>
              <DropdownMenu>
                <DropdownMenuTrigger className="flex items-center gap-2.5 rounded-lg py-1 pr-1 pl-1 transition-colors hover:bg-ink/5 sm:pr-2.5 dark:hover:bg-white/8">
                  <Avatar className="size-8">
                    <AvatarFallback className="bg-bronze text-[11px] font-bold text-ivory">
                      {initials(user.name ?? "A")}
                    </AvatarFallback>
                  </Avatar>
                  <span className="hidden text-left md:block">
                    <span className="block max-w-36 truncate text-[13px] leading-tight font-semibold">
                      {user.name}
                    </span>
                    <span className="block text-[11px] leading-tight text-clay dark:text-zinc-500">
                      Administrator
                    </span>
                  </span>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-56">
                  <DropdownMenuLabel>
                    <span className="block text-sm font-semibold">{user.name}</span>
                    <span className="block truncate text-xs font-normal text-clay">
                      {user.email}
                    </span>
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={() => router.push("/admin/settings")}>
                    <Settings className="size-4" /> Store settings
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => router.push("/")}>
                    <ExternalLink className="size-4" /> View storefront
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    onClick={async () => {
                      await authClient.signOut();
                      router.replace("/login");
                    }}
                  >
                    <LogOut className="size-4" /> Sign out
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </header>

          <main className="mx-auto w-full max-w-[1400px] flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
            {children}
          </main>
        </div>

        <CommandPalette open={paletteOpen} onOpenChange={setPaletteOpen} />
      </div>
    </div>
  );
}
