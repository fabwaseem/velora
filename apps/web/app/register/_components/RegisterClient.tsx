"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { ArrowRight } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useStore } from "@/lib/store/use-store";
import { apiMode } from "@/lib/services/api-client";
import { AuthShell } from "@/app/login/_components/AuthShell";

const registerSchema = z
  .object({
    name: z.string().min(2, "Please tell us your full name"),
    email: z.string().email("Please enter a valid email address"),
    password: z
      .string()
      .min(8, "Please choose a password of at least 8 characters"),
    confirmPassword: z.string().min(1, "Please re-enter your password"),
    terms: z
      .boolean()
      .refine((v) => v, "Please accept the terms to create your account"),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Those passwords don't match — please check and try again",
    path: ["confirmPassword"],
  });

type RegisterValues = z.infer<typeof registerSchema>;

export function RegisterClient() {
  const router = useRouter();
  const signIn = useStore((s) => s.signIn);
  const [formError, setFormError] = useState<string | null>(null);

  const form = useForm<RegisterValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      name: "",
      email: "",
      password: "",
      confirmPassword: "",
      terms: false,
    },
  });
  const errors = form.formState.errors;

  async function onSubmit(values: RegisterValues) {
    if (!apiMode) {
      // Phase 1 mock behaviour, unchanged.
      await signIn({ email: values.email });
      toast.success("Welcome to VELORA — your account is ready.");
      router.push("/account");
      return;
    }
    // API mode: real Better Auth sign-up via the store.
    setFormError(null);
    try {
      await signIn({
        email: values.email,
        password: values.password,
        name: values.name,
      });
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : "We couldn't create your account — please try again.",
      );
      return;
    }
    toast.success("Welcome to VELORA — your account is ready.");
    router.push("/account");
  }

  return (
    <AuthShell
      quote="Thirty-two pieces. That is the whole collection — and it is enough."
      quoteBy="The permanent collection manifesto"
    >
      <p className="kicker text-bronze-deep">Join VELORA</p>
      <h1 className="mt-2 font-display text-4xl text-ink">Create your account</h1>
      <p className="mt-3 text-clay">
        Track orders, keep a wishlist, save addresses and book free repairs —
        for life.
      </p>

      <form onSubmit={form.handleSubmit(onSubmit)} noValidate className="mt-8">
        <div className="space-y-5">
          <div>
            <Label htmlFor="reg-name">Full name</Label>
            <Input
              id="reg-name"
              autoComplete="name"
              className="mt-2 h-11 rounded-none bg-cream"
              {...form.register("name")}
            />
            {errors.name && (
              <p className="mt-1.5 text-xs text-oxblood">{errors.name.message}</p>
            )}
          </div>
          <div>
            <Label htmlFor="reg-email">Email address</Label>
            <Input
              id="reg-email"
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
          <div>
            <Label htmlFor="reg-password">Password</Label>
            <Input
              id="reg-password"
              type="password"
              autoComplete="new-password"
              className="mt-2 h-11 rounded-none bg-cream"
              {...form.register("password")}
            />
            {errors.password && (
              <p className="mt-1.5 text-xs text-oxblood">
                {errors.password.message}
              </p>
            )}
          </div>
          <div>
            <Label htmlFor="reg-confirm">Confirm password</Label>
            <Input
              id="reg-confirm"
              type="password"
              autoComplete="new-password"
              className="mt-2 h-11 rounded-none bg-cream"
              {...form.register("confirmPassword")}
            />
            {errors.confirmPassword && (
              <p className="mt-1.5 text-xs text-oxblood">
                {errors.confirmPassword.message}
              </p>
            )}
          </div>
          <div>
            <div className="flex items-start gap-2.5">
              <Controller
                control={form.control}
                name="terms"
                render={({ field }) => (
                  <Checkbox
                    id="reg-terms"
                    checked={field.value}
                    onCheckedChange={(checked) =>
                      field.onChange(checked === true)
                    }
                    className="mt-0.5"
                  />
                )}
              />
              <Label htmlFor="reg-terms" className="leading-snug font-normal">
                I agree to VELORA&rsquo;s terms and privacy policy, including
                repairs-for-life registration.
              </Label>
            </div>
            {errors.terms && (
              <p className="mt-1.5 text-xs text-oxblood">{errors.terms.message}</p>
            )}
          </div>
        </div>

        {formError && (
          <p className="mt-5 border border-oxblood/30 bg-oxblood/5 px-3 py-2.5 text-sm text-oxblood">
            {formError}
          </p>
        )}

        <Button
          type="submit"
          className="mt-6 h-12 w-full rounded-none bg-ink text-ivory hover:bg-ink-2"
        >
          Create account <ArrowRight className="size-4" />
        </Button>
      </form>

      <p className="mt-6 text-center text-sm text-clay">
        Already have an account?{" "}
        <Link
          href="/login"
          className="font-semibold text-ink underline-offset-4 hover:underline"
        >
          Sign in
        </Link>
      </p>
    </AuthShell>
  );
}
