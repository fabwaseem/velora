"use client";

import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { MapPin, Pencil, Plus, Star, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import type { Address } from "@/lib/data/types";
import { useMounted } from "@/lib/hooks/use-mounted";
import { useStore } from "@/lib/store/use-store";

const newAddressId = () => `addr-${Date.now()}`;

const addressSchema = z.object({
  label: z.string().min(1, "Give this address a label, like Home or Studio"),
  fullName: z.string().min(2, "Please enter the full name for delivery"),
  line1: z.string().min(3, "Please enter the street address"),
  line2: z.string().optional(),
  city: z.string().min(1, "Please enter the city"),
  state: z.string().min(1, "Please enter the state or region"),
  zip: z.string().min(3, "Please enter a valid postcode"),
  country: z.string().min(1, "Please enter the country"),
  phone: z.string().optional(),
});

type AddressValues = z.infer<typeof addressSchema>;

const EMPTY: AddressValues = {
  label: "",
  fullName: "",
  line1: "",
  line2: "",
  city: "",
  state: "",
  zip: "",
  country: "",
  phone: "",
};

export default function AccountAddressesPage() {
  const mounted = useMounted();
  const addresses = useStore((s) => s.addresses);
  const saveAddress = useStore((s) => s.saveAddress);
  const deleteAddress = useStore((s) => s.deleteAddress);
  const setDefaultAddress = useStore((s) => s.setDefaultAddress);

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Address | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Address | null>(null);

  const form = useForm<AddressValues>({
    resolver: zodResolver(addressSchema),
    defaultValues: EMPTY,
  });
  const errors = form.formState.errors;

  useEffect(() => {
    if (dialogOpen) {
      form.reset(
        editing
          ? {
              label: editing.label,
              fullName: editing.fullName,
              line1: editing.line1,
              line2: editing.line2 ?? "",
              city: editing.city,
              state: editing.state,
              zip: editing.zip,
              country: editing.country,
              phone: editing.phone ?? "",
            }
          : EMPTY,
      );
    }
  }, [dialogOpen, editing, form]);

  function openAdd() {
    setEditing(null);
    setDialogOpen(true);
  }

  function openEdit(address: Address) {
    setEditing(address);
    setDialogOpen(true);
  }

  function onSubmit(values: AddressValues) {
    const address: Address = {
      id: editing?.id ?? newAddressId(),
      label: values.label,
      fullName: values.fullName,
      line1: values.line1,
      line2: values.line2 ?? "",
      city: values.city,
      state: values.state,
      zip: values.zip,
      country: values.country,
      phone: values.phone ?? "",
      isDefault: editing?.isDefault ?? addresses.length === 0,
    };
    saveAddress(address);
    toast.success(
      editing ? "Address updated." : "Address saved to your account.",
    );
    setDialogOpen(false);
    setEditing(null);
  }

  function confirmDelete() {
    if (!deleteTarget) return;
    deleteAddress(deleteTarget.id);
    toast.success(`“${deleteTarget.label}” address removed.`);
    setDeleteTarget(null);
  }

  function makeDefault(address: Address) {
    setDefaultAddress(address.id);
    toast.success(`“${address.label}” is now your default address.`);
  }

  if (!mounted) {
    return (
      <div>
        <Skeleton className="h-10 w-48" />
        <div className="mt-8 grid gap-4 sm:grid-cols-2">
          <Skeleton className="h-44 w-full" />
          <Skeleton className="h-44 w-full" />
        </div>
      </div>
    );
  }

  return (
    <div>
      <p className="kicker text-bronze-deep">Your account</p>
      <h1 className="mt-2 font-display text-4xl text-ink">Addresses</h1>
      <p className="mt-2 text-clay">
        Saved addresses make checkout a one-tap affair.
      </p>

      <div className="mt-8 grid gap-4 sm:grid-cols-2">
        {addresses.map((address) => (
          <article
            key={address.id}
            className="flex flex-col border border-ink/10 bg-cream p-5"
          >
            <div className="flex items-center justify-between gap-3">
              <p className="flex items-center gap-2 font-display text-lg text-ink">
                <MapPin className="size-4 text-bronze-deep" /> {address.label}
              </p>
              {address.isDefault && (
                <Badge className="rounded-none bg-bronze-soft font-semibold tracking-[0.12em] text-ink uppercase">
                  Default
                </Badge>
              )}
            </div>
            <p className="mt-3 font-semibold text-ink">{address.fullName}</p>
            <p className="mt-1 text-sm leading-relaxed text-clay">
              {address.line1}
              {address.line2 ? `, ${address.line2}` : ""}
              <br />
              {address.city}, {address.state} {address.zip}
              <br />
              {address.country}
              {address.phone ? (
                <>
                  <br />
                  {address.phone}
                </>
              ) : null}
            </p>
            <div className="mt-5 flex flex-wrap gap-2 border-t border-ink/10 pt-4">
              {!address.isDefault && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => makeDefault(address)}
                  className="rounded-none"
                >
                  <Star className="size-3.5" /> Set as default
                </Button>
              )}
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => openEdit(address)}
                className="rounded-none"
              >
                <Pencil className="size-3.5" /> Edit
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setDeleteTarget(address)}
                className="rounded-none text-oxblood hover:text-oxblood"
              >
                <Trash2 className="size-3.5" /> Delete
              </Button>
            </div>
          </article>
        ))}

        <button
          type="button"
          onClick={openAdd}
          className="flex min-h-44 flex-col items-center justify-center gap-2 border border-dashed border-ink/25 bg-transparent p-5 text-clay transition-colors hover:border-bronze hover:text-ink"
        >
          <Plus className="size-6" />
          <span className="text-sm font-semibold">Add a new address</span>
        </button>
      </div>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="rounded-none sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="font-display text-xl">
              {editing ? "Edit address" : "Add address"}
            </DialogTitle>
            <DialogDescription>
              We will use this exactly as written for delivery labels.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={form.handleSubmit(onSubmit)} noValidate>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="addr-label">Label</Label>
                <Input
                  id="addr-label"
                  placeholder="Home"
                  autoComplete="off"
                  className="mt-1.5 h-11 rounded-none"
                  {...form.register("label")}
                />
                {errors.label && (
                  <p className="mt-1 text-xs text-oxblood">{errors.label.message}</p>
                )}
              </div>
              <div>
                <Label htmlFor="addr-name">Full name</Label>
                <Input
                  id="addr-name"
                  autoComplete="name"
                  className="mt-1.5 h-11 rounded-none"
                  {...form.register("fullName")}
                />
                {errors.fullName && (
                  <p className="mt-1 text-xs text-oxblood">{errors.fullName.message}</p>
                )}
              </div>
              <div className="sm:col-span-2">
                <Label htmlFor="addr-line1">Street address</Label>
                <Input
                  id="addr-line1"
                  autoComplete="street-address"
                  className="mt-1.5 h-11 rounded-none"
                  {...form.register("line1")}
                />
                {errors.line1 && (
                  <p className="mt-1 text-xs text-oxblood">{errors.line1.message}</p>
                )}
              </div>
              <div className="sm:col-span-2">
                <Label htmlFor="addr-line2">Apartment, suite (optional)</Label>
                <Input
                  id="addr-line2"
                  autoComplete="address-line2"
                  className="mt-1.5 h-11 rounded-none"
                  {...form.register("line2")}
                />
              </div>
              <div>
                <Label htmlFor="addr-city">City</Label>
                <Input
                  id="addr-city"
                  autoComplete="address-level2"
                  className="mt-1.5 h-11 rounded-none"
                  {...form.register("city")}
                />
                {errors.city && (
                  <p className="mt-1 text-xs text-oxblood">{errors.city.message}</p>
                )}
              </div>
              <div>
                <Label htmlFor="addr-state">State / region</Label>
                <Input
                  id="addr-state"
                  autoComplete="address-level1"
                  className="mt-1.5 h-11 rounded-none"
                  {...form.register("state")}
                />
                {errors.state && (
                  <p className="mt-1 text-xs text-oxblood">{errors.state.message}</p>
                )}
              </div>
              <div>
                <Label htmlFor="addr-zip">ZIP / postcode</Label>
                <Input
                  id="addr-zip"
                  inputMode="numeric"
                  autoComplete="postal-code"
                  className="mt-1.5 h-11 rounded-none"
                  {...form.register("zip")}
                />
                {errors.zip && (
                  <p className="mt-1 text-xs text-oxblood">{errors.zip.message}</p>
                )}
              </div>
              <div>
                <Label htmlFor="addr-country">Country</Label>
                <Input
                  id="addr-country"
                  autoComplete="country"
                  className="mt-1.5 h-11 rounded-none"
                  {...form.register("country")}
                />
                {errors.country && (
                  <p className="mt-1 text-xs text-oxblood">{errors.country.message}</p>
                )}
              </div>
              <div className="sm:col-span-2">
                <Label htmlFor="addr-phone">Phone (optional)</Label>
                <Input
                  id="addr-phone"
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  className="mt-1.5 h-11 rounded-none"
                  {...form.register("phone")}
                />
              </div>
            </div>
            <DialogFooter className="mt-6">
              <Button
                type="button"
                variant="outline"
                onClick={() => setDialogOpen(false)}
                className="rounded-none"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                className="rounded-none bg-ink text-ivory hover:bg-ink-2"
              >
                {editing ? "Save changes" : "Save address"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
      >
        <DialogContent className="rounded-none sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-display text-xl">
              Remove this address?
            </DialogTitle>
            <DialogDescription>
              {deleteTarget
                ? `The “${deleteTarget.label}” address will be removed from your account. Orders already placed are not affected.`
                : ""}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setDeleteTarget(null)}
              className="rounded-none"
            >
              Keep it
            </Button>
            <Button
              type="button"
              onClick={confirmDelete}
              className="rounded-none bg-oxblood text-ivory hover:bg-oxblood/90"
            >
              Yes, remove it
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
