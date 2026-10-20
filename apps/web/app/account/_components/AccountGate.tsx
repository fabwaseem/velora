"use client";

import Link from "next/link";
import { Lock } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { useMounted } from "@/lib/hooks/use-mounted";
import { useStore } from "@/lib/store/use-store";

export function AccountGate({ children }: { children: React.ReactNode }) {
  const mounted = useMounted();
  const user = useStore((s) => s.user);

  if (!mounted) {
    return (
      <div className="grid gap-8 lg:grid-cols-[280px_1fr]">
        <Skeleton className="h-96 w-full" />
        <Skeleton className="h-96 w-full" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="mx-auto flex max-w-lg flex-col items-center border border-ink/10 bg-cream px-6 py-14 text-center">
        <span className="flex size-14 items-center justify-center rounded-full bg-parchment">
          <Lock className="size-6 text-clay" />
        </span>
        <h1 className="mt-5 font-display text-3xl text-ink">
          Sign in to view your account
        </h1>
        <p className="mt-2 text-clay">
          Your orders, wishlist, addresses and settings live behind your
          account — it only takes a moment to sign in.
        </p>
        <Link
          href="/login"
          className="mt-6 inline-flex h-11 items-center bg-ink px-6 text-sm font-semibold text-ivory transition-colors hover:bg-ink-2"
        >
          Sign in
        </Link>
        <p className="mt-4 text-sm text-clay">
          New here?{" "}
          <Link
            href="/register"
            className="font-semibold text-ink underline-offset-4 hover:underline"
          >
            Create an account
          </Link>
        </p>
      </div>
    );
  }

  return <>{children}</>;
}
