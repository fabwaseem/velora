import Link from "next/link";
import { ArrowRight, Home } from "lucide-react";

export default function NotFound() {
  return (
    <div className="relative overflow-hidden bg-ivory">
      <span
        aria-hidden
        className="pointer-events-none absolute inset-0 flex items-center justify-center font-display text-[26rem] leading-none font-bold text-transparent select-none"
        style={{ WebkitTextStroke: "1px rgba(22,19,14,0.08)" }}
      >
        404
      </span>
      <div className="relative mx-auto flex w-full max-w-7xl flex-col items-center px-4 py-28 text-center sm:px-6 lg:px-8">
        <p className="kicker text-bronze-deep">404 · Page not found</p>
        <h1 className="mt-4 font-display text-5xl text-ink sm:text-6xl">
          Lost in the atelier
        </h1>
        <p className="mt-4 max-w-md text-clay">
          This page seems to have wandered off the rail. It may have been
          moved, renamed, or never existed — the collection, however, is right
          where you left it.
        </p>
        <div className="mt-9 flex flex-wrap justify-center gap-3">
          <Link
            href="/"
            className="inline-flex h-12 items-center gap-2 bg-ink px-6 text-sm font-semibold text-ivory transition-colors hover:bg-ink-2"
          >
            <Home className="size-4" /> Go home
          </Link>
          <Link
            href="/shop"
            className="inline-flex h-12 items-center gap-2 border border-ink/15 px-6 text-sm font-semibold text-ink transition-colors hover:bg-parchment"
          >
            Shop the collection <ArrowRight className="size-4" />
          </Link>
        </div>
      </div>
    </div>
  );
}
