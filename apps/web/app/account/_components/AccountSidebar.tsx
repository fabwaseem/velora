"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Heart,
  LayoutDashboard,
  LogOut,
  MapPin,
  Package,
  Settings,
} from "lucide-react";
import { toast } from "sonner";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { useMounted } from "@/lib/hooks/use-mounted";
import { useStore } from "@/lib/store/use-store";
import { cn } from "@/lib/utils";

const NAV = [
  { href: "/account", label: "Overview", Icon: LayoutDashboard },
  { href: "/account/orders", label: "Orders", Icon: Package },
  { href: "/account/wishlist", label: "Wishlist", Icon: Heart },
  { href: "/account/addresses", label: "Addresses", Icon: MapPin },
  { href: "/account/settings", label: "Settings", Icon: Settings },
] as const;

/** Pill order for the mobile nav row (the desktop list keeps its own). */
const MOBILE_ORDER = [
  "/account",
  "/account/orders",
  "/account/addresses",
  "/account/wishlist",
  "/account/settings",
] as const;

export function AccountSidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const mounted = useMounted();
  const user = useStore((s) => s.user);
  const signOut = useStore((s) => s.signOut);

  if (!mounted || !user) {
    return (
      <>
        <div className="lg:hidden">
          <div className="flex items-center gap-3 border border-ink/10 bg-cream px-4 py-3">
            <Skeleton className="size-10 rounded-full" />
            <div>
              <Skeleton className="h-4 w-28" />
              <Skeleton className="mt-1.5 h-3 w-20" />
            </div>
          </div>
          <Skeleton className="mt-3 h-11 w-full" />
        </div>
        <div className="hidden border border-ink/10 bg-cream p-5 lg:block">
        <Skeleton className="size-12 rounded-full" />
        <Skeleton className="mt-4 h-5 w-32" />
        <Skeleton className="mt-2 h-4 w-44" />
        <div className="mt-6 space-y-2">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-9 w-full" />
          ))}
        </div>
        </div>
      </>
    );
  }

  const initials = user.name
    .split(" ")
    .map((part) => part[0])
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase();

  function handleSignOut() {
    signOut();
    toast.success("You've been signed out. See you soon.");
    router.push("/");
  }

  return (
    <>
      {/* Mobile: compact profile strip + horizontal pill nav */}
      <div className="lg:hidden">
        <div className="flex items-center gap-3 border border-ink/10 bg-cream px-4 py-3">
          <Avatar size="lg" className="size-10">
            <AvatarFallback className="bg-bronze font-display text-sm text-ivory">
              {initials}
            </AvatarFallback>
          </Avatar>
          <div className="min-w-0">
            <p className="truncate font-display text-base text-ink">
              {user.name}
            </p>
            <p className="truncate text-[11px] font-semibold tracking-[0.14em] text-clay uppercase">
              {user.tier} member
            </p>
          </div>
        </div>
        <nav
          className="no-scrollbar -mx-4 mt-3 flex gap-2 overflow-x-auto px-4 pb-1"
          aria-label="Account"
        >
          {MOBILE_ORDER.map((href) => {
            const entry = NAV.find((n) => n.href === href) ?? NAV[0];
            const { label, Icon } = entry;
            const active =
              href === "/account"
                ? pathname === "/account"
                : pathname.startsWith(href);
            return (
              <Link
                key={href}
                href={href}
                className={cn(
                  "flex shrink-0 items-center gap-2 border px-4 py-3 text-sm font-medium whitespace-nowrap transition-colors",
                  active
                    ? "border-ink bg-ink text-ivory"
                    : "border-ink/15 bg-cream text-clay",
                )}
              >
                <Icon className="size-4" /> {label}
              </Link>
            );
          })}
          <button
            type="button"
            onClick={handleSignOut}
            className="flex shrink-0 items-center gap-2 border border-ink/15 bg-cream px-4 py-3 text-sm font-medium whitespace-nowrap text-clay transition-colors"
          >
            <LogOut className="size-4" /> Sign out
          </button>
        </nav>
      </div>

      {/* Desktop sidebar card */}
      <div className="hidden h-fit border border-ink/10 bg-cream p-5 lg:sticky lg:top-24 lg:block">
      <div className="flex items-center gap-3">
        <Avatar size="lg" className="size-12">
          <AvatarFallback className="bg-bronze font-display text-base text-ivory">
            {initials}
          </AvatarFallback>
        </Avatar>
        <div className="min-w-0">
          <p className="truncate font-display text-lg text-ink">{user.name}</p>
          <p className="truncate text-sm text-clay">{user.email}</p>
        </div>
      </div>
      <Badge className="mt-4 rounded-none bg-bronze-soft font-semibold tracking-[0.12em] text-ink uppercase">
        {user.tier} member
      </Badge>

      <nav className="mt-6 space-y-1" aria-label="Account">
        {NAV.map(({ href, label, Icon }) => {
          const active =
            href === "/account"
              ? pathname === "/account"
              : pathname.startsWith(href);
          return (
            <Link
              key={href}
              href={href}
              className={cn(
                "flex items-center gap-3 px-3 py-2.5 text-sm font-medium transition-colors",
                active
                  ? "bg-ink text-ivory"
                  : "text-clay hover:bg-parchment hover:text-ink",
              )}
            >
              <Icon className="size-4" /> {label}
            </Link>
          );
        })}
      </nav>

      <button
        type="button"
        onClick={handleSignOut}
        className="mt-6 flex w-full items-center gap-3 border-t border-ink/10 px-3 pt-4 text-sm font-medium text-clay transition-colors hover:text-oxblood"
      >
        <LogOut className="size-4" /> Sign out
      </button>
      </div>
    </>
  );
}
