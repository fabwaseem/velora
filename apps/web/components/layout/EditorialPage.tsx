import type { ReactNode } from "react";

/**
 * Shared editorial scaffolding for the built-in content pages (About,
 * FAQ, Support and the policy pages), so they all read as siblings:
 * kicker + display heading + clay intro, hairline-divided sections.
 */
export function EditorialHeader({
  kicker,
  title,
  intro,
  lastUpdated,
}: {
  kicker: string;
  title: string;
  intro?: ReactNode;
  lastUpdated?: string;
}) {
  return (
    <header>
      <p className="kicker text-bronze-deep">{kicker}</p>
      <h1 className="mt-2 font-display text-4xl text-ink sm:text-5xl">{title}</h1>
      {intro ? (
        <div className="mt-3 max-w-xl leading-relaxed text-clay">{intro}</div>
      ) : null}
      {lastUpdated ? (
        <p className="mt-4 text-xs font-semibold tracking-[0.16em] text-taupe uppercase">
          Last updated · {lastUpdated}
        </p>
      ) : null}
    </header>
  );
}

export function EditorialSection({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="border-t border-ink/10 pt-8">
      <h2 className="font-display text-2xl text-ink">{title}</h2>
      <div className="mt-4 space-y-4 leading-relaxed text-clay">{children}</div>
    </section>
  );
}
