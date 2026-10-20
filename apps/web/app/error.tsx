"use client";

import { useEffect } from "react";
import Link from "next/link";
import { Home, RefreshCcw } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col items-center px-4 py-28 text-center sm:px-6 lg:px-8">
      <p className="kicker text-oxblood">Something went wrong</p>
      <h1 className="mt-4 font-display text-5xl text-ink">
        Something went wrong on our side
      </h1>
      <p className="mt-4 max-w-md text-clay">
        Sorry about that — this one is on us, not you. Nothing you entered has
        been lost. Please try again, and if it keeps happening, our support
        team will sort it out.
      </p>
      <div className="mt-9 flex flex-wrap justify-center gap-3">
        <Button
          type="button"
          onClick={reset}
          className="h-12 rounded-none bg-ink px-6 text-ivory hover:bg-ink-2"
        >
          <RefreshCcw className="size-4" /> Try again
        </Button>
        <Link
          href="/"
          className="inline-flex h-12 items-center gap-2 border border-ink/15 px-6 text-sm font-semibold text-ink transition-colors hover:bg-parchment"
        >
          <Home className="size-4" /> Go home
        </Link>
      </div>
    </div>
  );
}
