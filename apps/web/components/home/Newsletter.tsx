"use client";

import { useState, type FormEvent } from "react";
import { ArrowRight, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function Newsletter() {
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
    <section className="bg-ivory px-3 py-24 sm:px-5 sm:py-28">
      <div className="relative mx-auto w-full max-w-5xl overflow-hidden bg-noir px-6 py-16 text-center text-ivory sm:px-12 sm:py-20">
        <div aria-hidden="true" className="lux-frame" />
        <p
          aria-hidden="true"
          className="text-outline-ivory pointer-events-none absolute inset-x-0 -bottom-7 font-display text-[9rem] leading-none font-semibold select-none"
        >
          Circle
        </p>
        <div className="relative">
          <p className="kicker flex items-center justify-center gap-3 text-champagne/85">
            <span aria-hidden="true" className="inline-block h-px w-10 bg-gold" />
            The Atelier Circle
            <span aria-hidden="true" className="inline-block h-px w-10 bg-gold" />
          </p>
          <h2 className="mx-auto mt-5 max-w-xl font-display text-4xl leading-[1.05] font-medium tracking-tight text-ivory sm:text-6xl">
            Private previews, <em className="text-gold-grad italic">first</em>
          </h2>
          <p className="mx-auto mt-5 max-w-md leading-relaxed text-ivory/70">
            Early access to new collections, atelier stories and 10% off your
            first order with code{" "}
            <span className="font-semibold tracking-[0.14em] text-champagne">
              WELCOME10
            </span>
            . One considered letter a week — never more.
          </p>

          {done ? (
            <p
              role="status"
              className="mx-auto mt-10 flex max-w-md items-center justify-center gap-3 border border-gold/50 bg-ivory/5 px-5 py-4 text-sm font-medium text-ivory"
            >
              <span className="bg-gold-grad flex size-8 shrink-0 items-center justify-center rounded-full text-noir">
                <Check className="size-4" aria-hidden="true" />
              </span>
              Welcome to the Circle — your 10% code is on its way to {email.trim()}.
            </p>
          ) : (
            <form onSubmit={onSubmit} noValidate className="mx-auto mt-10 max-w-md">
              <Label htmlFor="newsletter-email" className="sr-only">
                Email address
              </Label>
              <div className="flex">
                <Input
                  id="newsletter-email"
                  type="email"
                  autoComplete="email"
                  placeholder="Your email address"
                  value={email}
                  onChange={(event) => {
                    setEmail(event.target.value);
                    if (error) setError(null);
                  }}
                  aria-invalid={error ? true : undefined}
                  aria-describedby={error ? "newsletter-error" : undefined}
                  className="h-13 flex-1 rounded-none border-ivory/25 bg-ivory/10 px-4 text-ivory placeholder:text-ivory/40 focus-visible:border-gold"
                />
                <Button
                  type="submit"
                  className="bg-gold-grad h-13 shrink-0 rounded-none px-6 text-xs font-bold tracking-[0.22em] text-noir uppercase hover:opacity-90"
                >
                  Join
                  <ArrowRight className="size-4" aria-hidden="true" />
                </Button>
              </div>
              {error ? (
                <p id="newsletter-error" role="alert" className="mt-3 text-sm text-champagne">
                  {error}
                </p>
              ) : null}
            </form>
          )}
        </div>
      </div>
    </section>
  );
}

export default Newsletter;
