"use client";

import { useState, type FormEvent } from "react";
import { ArrowRight, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function Newsletter({
  title = "Join the Atelier Circle",
  text,
}: { title?: string; text?: string } = {}) {
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value)) {
      setError("Please enter a valid email address.");
      return;
    }
    setError(null);
    setDone(true);
  }

  return (
    <section className="border-t border-ink/10 bg-cream py-20 sm:py-24">
      <div className="mx-auto w-full max-w-2xl px-4 text-center sm:px-6">
        <p className="kicker text-bronze-deep">The Atelier Circle</p>
        <h2 className="mt-3 font-display text-4xl leading-[1.05] font-medium tracking-tight text-ink sm:text-5xl">
          {title}
        </h2>
        <p className="mx-auto mt-4 max-w-md leading-relaxed text-clay">
          {text ?? (
            <>
              Early access to new collections, atelier stories and 10% off your
              first order with code{" "}
              <span className="font-semibold tracking-[0.14em] text-ink">
                WELCOME10
              </span>
              . One considered letter a week — never more.
            </>
          )}
        </p>

        {done ? (
          <p
            role="status"
            className="mx-auto mt-9 flex max-w-md items-center justify-center gap-3 border border-bronze/40 bg-parchment px-5 py-4 text-sm font-medium text-ink"
          >
            <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-bronze text-ivory">
              <Check className="size-4" aria-hidden="true" />
            </span>
            Welcome to the Circle — your 10% code is on its way to {email.trim()}.
          </p>
        ) : (
          <form onSubmit={onSubmit} noValidate className="mx-auto mt-9 max-w-md">
            <Label htmlFor="newsletter-email" className="sr-only">
              Email address
            </Label>
            <div className="flex">
              <Input
                id="newsletter-email"
                type="email"
                inputMode="email"
                autoComplete="email"
                placeholder="Your email address"
                value={email}
                onChange={(event) => {
                  setEmail(event.target.value);
                  if (error) setError(null);
                }}
                aria-invalid={error ? true : undefined}
                aria-describedby={error ? "newsletter-error" : undefined}
                className="h-12 flex-1 rounded-none border-ink/20 bg-ivory px-4"
              />
              <Button
                type="submit"
                className="h-12 shrink-0 rounded-none bg-ink px-6 text-sm font-semibold text-ivory hover:bg-ink-2"
              >
                Join
                <ArrowRight className="size-4" aria-hidden="true" />
              </Button>
            </div>
            {error ? (
              <p id="newsletter-error" role="alert" className="mt-3 text-sm text-oxblood">
                {error}
              </p>
            ) : null}
          </form>
        )}
      </div>
    </section>
  );
}
