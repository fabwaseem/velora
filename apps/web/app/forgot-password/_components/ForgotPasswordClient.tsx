"use client";

import { useState } from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { ArrowLeft, MailCheck, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AuthShell } from "@/app/login/_components/AuthShell";

const forgotSchema = z.object({
  email: z.string().email("Please enter a valid email address"),
});

type ForgotValues = z.infer<typeof forgotSchema>;

export function ForgotPasswordClient() {
  const [sentTo, setSentTo] = useState<string | null>(null);
  const form = useForm<ForgotValues>({
    resolver: zodResolver(forgotSchema),
    defaultValues: { email: "" },
  });
  const errors = form.formState.errors;

  function onSubmit(values: ForgotValues) {
    setSentTo(values.email);
  }

  return (
    <AuthShell
      quote="A lost password is a small thing. A lost garment, never — we keep its record forever."
      quoteBy="The repairs desk"
    >
      {sentTo ? (
        <div className="text-center lg:text-left">
          <span className="inline-flex size-14 items-center justify-center rounded-full bg-parchment">
            <MailCheck className="size-7 text-bronze-deep" />
          </span>
          <h1 className="mt-5 font-display text-4xl text-ink">Check your inbox</h1>
          <p className="mt-3 text-clay">
            If an account exists for{" "}
            <span className="font-semibold text-ink">{sentTo}</span>, a reset
            link is on its way. The link stays valid for one hour — if it does
            not arrive, check your spam folder.
          </p>
          <Link
            href="/login"
            className="mt-7 inline-flex h-11 items-center gap-2 bg-ink px-6 text-sm font-semibold text-ivory transition-colors hover:bg-ink-2"
          >
            <ArrowLeft className="size-4" /> Back to sign in
          </Link>
        </div>
      ) : (
        <>
          <p className="kicker text-bronze-deep">Password help</p>
          <h1 className="mt-2 font-display text-4xl text-ink">Reset your password</h1>
          <p className="mt-3 text-clay">
            Enter the email you used for your account and we will send a secure
            reset link.
          </p>
          <form onSubmit={form.handleSubmit(onSubmit)} noValidate className="mt-8">
            <div>
              <Label htmlFor="forgot-email">Email address</Label>
              <Input
                id="forgot-email"
                type="email"
                inputMode="email"
                autoComplete="email"
                className="mt-2 h-11 rounded-none bg-cream"
                {...form.register("email")}
              />
              {errors.email && (
                <p className="mt-1.5 text-xs text-oxblood">{errors.email.message}</p>
              )}
            </div>
            <Button
              type="submit"
              className="mt-6 h-12 w-full rounded-none bg-ink text-ivory hover:bg-ink-2"
            >
              <Send className="size-4" /> Send reset link
            </Button>
          </form>
          <p className="mt-6 text-center text-sm text-clay">
            Remembered it after all?{" "}
            <Link
              href="/login"
              className="font-semibold text-ink underline-offset-4 hover:underline"
            >
              Sign in
            </Link>
          </p>
        </>
      )}
    </AuthShell>
  );
}
