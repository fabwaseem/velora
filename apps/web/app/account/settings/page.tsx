"use client";

import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Bell, KeyRound, Save, UserRound } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { useMounted } from "@/lib/hooks/use-mounted";
import { useStore } from "@/lib/store/use-store";

const profileSchema = z.object({
  name: z.string().min(2, "Please enter your full name"),
  phone: z.string().optional(),
  dob: z.string().optional(),
});

type ProfileValues = z.infer<typeof profileSchema>;

const passwordSchema = z
  .object({
    current: z.string().min(1, "Please enter your current password"),
    next: z
      .string()
      .min(8, "Your new password needs at least 8 characters"),
    confirm: z.string().min(1, "Please re-enter your new password"),
  })
  .refine((data) => data.next === data.confirm, {
    message: "Those passwords don't match — please check and try again",
    path: ["confirm"],
  });

type PasswordValues = z.infer<typeof passwordSchema>;

const NOTIFICATION_OPTIONS = [
  {
    key: "orderUpdates",
    title: "Order updates",
    body: "Shipping, delivery and repair news for your orders.",
  },
  {
    key: "newCollections",
    title: "New collection notes",
    body: "Occasional letters when the permanent collection grows.",
  },
  {
    key: "saleAlerts",
    title: "Sale alerts",
    body: "First word when the Atelier Event opens.",
  },
  {
    key: "sms",
    title: "Text messages (SMS)",
    body: "Delivery-day texts only. Standard rates may apply.",
  },
] as const;

type NotificationKey = (typeof NOTIFICATION_OPTIONS)[number]["key"];

export default function AccountSettingsPage() {
  const mounted = useMounted();
  const user = useStore((s) => s.user);

  const [notifications, setNotifications] = useState<
    Record<NotificationKey, boolean>
  >({
    orderUpdates: true,
    newCollections: true,
    saleAlerts: false,
    sms: false,
  });

  const profileForm = useForm<ProfileValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: { name: user?.name ?? "", phone: "", dob: "" },
  });
  const passwordForm = useForm<PasswordValues>({
    resolver: zodResolver(passwordSchema),
    defaultValues: { current: "", next: "", confirm: "" },
  });

  const userEmail = user?.email;
  const userName = user?.name;
  useEffect(() => {
    if (userName) {
      profileForm.reset({ name: userName, phone: "", dob: "" });
    }
    // Run when the signed-in user first becomes known (persist rehydration).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userEmail, userName]);

  if (!mounted || !user) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-10 w-48" />
        <Skeleton className="h-64 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  function saveProfile() {
    toast.success("Your profile has been saved.");
  }

  function savePassword() {
    passwordForm.reset();
    toast.success("Your password has been updated — use it next time you sign in.");
  }

  function saveNotifications() {
    toast.success("Your notification preferences have been saved.");
  }

  const pe = profileForm.formState.errors;
  const pw = passwordForm.formState.errors;

  return (
    <div>
      <p className="kicker text-bronze-deep">Your account</p>
      <h1 className="mt-2 font-display text-4xl text-ink">Settings</h1>

      <section className="mt-8 border border-ink/10 bg-cream p-6">
        <h2 className="flex items-center gap-2 font-display text-xl text-ink">
          <UserRound className="size-5 text-bronze-deep" /> Profile
        </h2>
        <form
          onSubmit={profileForm.handleSubmit(saveProfile)}
          noValidate
          className="mt-5"
        >
          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <Label htmlFor="set-name">Full name</Label>
              <Input
                id="set-name"
                autoComplete="name"
                className="mt-2 h-11 rounded-none bg-ivory"
                {...profileForm.register("name")}
              />
              {pe.name && (
                <p className="mt-1.5 text-xs text-oxblood">{pe.name.message}</p>
              )}
            </div>
            <div>
              <Label htmlFor="set-email">Email address</Label>
              <Input
                id="set-email"
                value={user.email}
                disabled
                className="mt-2 h-11 rounded-none"
              />
              <p className="mt-1.5 text-xs text-clay">
                Your sign-in email cannot be changed here — contact support if
                you need a new one.
              </p>
            </div>
            <div>
              <Label htmlFor="set-phone">Phone (optional)</Label>
              <Input
                id="set-phone"
                type="tel"
                autoComplete="tel"
                className="mt-2 h-11 rounded-none bg-ivory"
                {...profileForm.register("phone")}
              />
            </div>
            <div>
              <Label htmlFor="set-dob">Date of birth (optional)</Label>
              <Input
                id="set-dob"
                type="date"
                className="mt-2 h-11 rounded-none bg-ivory"
                {...profileForm.register("dob")}
              />
            </div>
          </div>
          <Button
            type="submit"
            className="mt-6 h-10 rounded-none bg-ink px-5 text-ivory hover:bg-ink-2"
          >
            <Save className="size-4" /> Save profile
          </Button>
        </form>
      </section>

      <section className="mt-6 border border-ink/10 bg-cream p-6">
        <h2 className="flex items-center gap-2 font-display text-xl text-ink">
          <KeyRound className="size-5 text-bronze-deep" /> Password
        </h2>
        <form
          onSubmit={passwordForm.handleSubmit(savePassword)}
          noValidate
          className="mt-5"
        >
          <div className="grid gap-5 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <Label htmlFor="set-current">Current password</Label>
              <Input
                id="set-current"
                type="password"
                autoComplete="current-password"
                className="mt-2 h-11 rounded-none bg-ivory sm:max-w-sm"
                {...passwordForm.register("current")}
              />
              {pw.current && (
                <p className="mt-1.5 text-xs text-oxblood">{pw.current.message}</p>
              )}
            </div>
            <div>
              <Label htmlFor="set-next">New password</Label>
              <Input
                id="set-next"
                type="password"
                autoComplete="new-password"
                className="mt-2 h-11 rounded-none bg-ivory"
                {...passwordForm.register("next")}
              />
              {pw.next && (
                <p className="mt-1.5 text-xs text-oxblood">{pw.next.message}</p>
              )}
            </div>
            <div>
              <Label htmlFor="set-confirm">Confirm new password</Label>
              <Input
                id="set-confirm"
                type="password"
                autoComplete="new-password"
                className="mt-2 h-11 rounded-none bg-ivory"
                {...passwordForm.register("confirm")}
              />
              {pw.confirm && (
                <p className="mt-1.5 text-xs text-oxblood">{pw.confirm.message}</p>
              )}
            </div>
          </div>
          <Button
            type="submit"
            className="mt-6 h-10 rounded-none bg-ink px-5 text-ivory hover:bg-ink-2"
          >
            <KeyRound className="size-4" /> Update password
          </Button>
        </form>
      </section>

      <section className="mt-6 border border-ink/10 bg-cream p-6">
        <h2 className="flex items-center gap-2 font-display text-xl text-ink">
          <Bell className="size-5 text-bronze-deep" /> Notifications
        </h2>
        <ul className="mt-5 divide-y divide-ink/10">
          {NOTIFICATION_OPTIONS.map((option) => (
            <li
              key={option.key}
              className="flex items-center justify-between gap-6 py-4"
            >
              <div>
                <p className="font-semibold text-ink">{option.title}</p>
                <p className="mt-0.5 text-sm text-clay">{option.body}</p>
              </div>
              <Switch
                checked={notifications[option.key]}
                onCheckedChange={(checked) =>
                  setNotifications((prev) => ({
                    ...prev,
                    [option.key]: checked === true,
                  }))
                }
                aria-label={option.title}
              />
            </li>
          ))}
        </ul>
        <Button
          type="button"
          onClick={saveNotifications}
          className="mt-4 h-10 rounded-none bg-ink px-5 text-ivory hover:bg-ink-2"
        >
          <Save className="size-4" /> Save preferences
        </Button>
      </section>
    </div>
  );
}
