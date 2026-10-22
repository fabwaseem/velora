"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { ArrowRight } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { useStore } from "@/lib/store/use-store";
import { apiMode } from "@/lib/services/api-client";
import { AuthShell } from "./AuthShell";

const loginSchema = z.object({
  email: z.string().email("Please enter a valid email address"),
  password: z.string().min(6, "Your password needs at least 6 characters"),
});

type LoginValues = z.infer<typeof loginSchema>;

export function LoginClient() {
  const router = useRouter();
  const signIn = useStore((s) => s.signIn);
  const [formError, setFormError] = useState<string | null>(null);

  const form = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  });
  const errors = form.formState.errors;

  async function onSubmit(values: LoginValues) {
    if (!apiMode) {
      // Phase 1 mock behaviour, unchanged.
      if (values.password === "wrongpass") {
        setFormError(
          "That password doesn't match our records — try again, or reset it below.",
        );
        return;
      }
      setFormError(null);
      await signIn({ email: values.email });
      toast.success("Welcome back — good to see you again.");
      router.push("/account");
      return;
    }
    // API mode: real Better Auth sign-in; surface API errors in the form.
    setFormError(null);
    try {
      await signIn({ email: values.email, password: values.password });
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : "We couldn't sign you in — please try again.",
      );
      return;
    }
    toast.success("Welcome back — good to see you again.");
    router.push("/account");
  }

  function socialSoon() {
    toast.info(
      "Social sign-in arrives with our full launch — please use email today.",
    );
  }

  return (
    <AuthShell>
      <p className="kicker text-bronze-deep">Welcome back</p>
      <h1 className="mt-2 font-display text-4xl text-ink">Sign in</h1>
      <p className="mt-3 text-clay">
        Your orders, wishlist and addresses are waiting where you left them.
      </p>

      <div className="mt-8 grid grid-cols-2 gap-3">
        <Button
          type="button"
          variant="outline"
          onClick={socialSoon}
          className="h-11 rounded-none"
        >
          Continue with Google
        </Button>
        <Button
          type="button"
          variant="outline"
          onClick={socialSoon}
          className="h-11 rounded-none"
        >
          Continue with Apple
        </Button>
      </div>
      <div className="my-6 flex items-center gap-4">
        <Separator className="flex-1" />
        <span className="text-xs tracking-[0.16em] text-taupe uppercase">or</span>
        <Separator className="flex-1" />
      </div>

      <form onSubmit={form.handleSubmit(onSubmit)} noValidate>
        <div className="space-y-5">
          <div>
            <Label htmlFor="login-email">Email address</Label>
            <Input
              id="login-email"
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
            <div className="flex items-center justify-between">
              <Label htmlFor="login-password">Password</Label>
              <Link
                href="/forgot-password"
                className="text-sm font-semibold text-bronze-deep underline-offset-4 hover:underline"
              >
                Forgot password?
              </Link>
            </div>
            <Input
              id="login-password"
              type="password"
              autoComplete="current-password"
              className="mt-2 h-11 rounded-none bg-cream"
              {...form.register("password")}
            />
            {errors.password && (
              <p className="mt-1.5 text-xs text-oxblood">
                {errors.password.message}
              </p>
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
          Sign in <ArrowRight className="size-4" />
        </Button>
      </form>

      <p className="mt-6 text-center text-sm text-clay">
        New to VELORA?{" "}
        <Link
          href="/register"
          className="font-semibold text-ink underline-offset-4 hover:underline"
        >
          Create an account
        </Link>
      </p>
    </AuthShell>
  );
}
