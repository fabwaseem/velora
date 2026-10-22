"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Check,
  ChevronDown,
  CreditCard,
  HandCoins,
  Loader2,
  Lock,
  ShoppingBag,
  Sparkles,
  Truck,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { formatPrice } from "@/lib/format";
import { useMounted } from "@/lib/hooks/use-mounted";
import type { Order } from "@/lib/data/types";
import { estimateDeliveryWindow } from "@/lib/delivery-estimate";
import {
  calcTotals,
  fetchShippingMethods,
  placeApiOrder,
  type ApiShippingMethod,
} from "@/lib/services/checkout";
import { apiFetch, apiMode } from "@/lib/services/api-client";
import type { PaymentMethodOption } from "@/lib/services/storefront";
import { useStore, type CartLine } from "@/lib/store/use-store";
import { cn } from "@/lib/utils";
import { CopyValueButton } from "@/components/orders/CopyValueButton";
import {
  COUNTRIES,
  US_STATES,
  contactSchema,
  paymentSchema,
  shippingSchema,
  type ContactValues,
  type PaymentValues,
  type ShippingValues,
} from "./schemas";

const STEP_LABELS = ["Contact", "Shipping", "Payment", "Review"] as const;
/** Stepper display: the bag (already done, links back to /cart) precedes
 *  the four checkout steps; the Review step is where the order is
 *  confirmed, so it is labelled Confirmation. */
const DISPLAY_STEPS = ["Bag", ...STEP_LABELS.slice(0, 3), "Confirmation"] as const;
const EXPRESS_FEE = 24;

function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return <p className="mt-1.5 text-xs text-oxblood">{message}</p>;
}

function formatCardNumber(value: string): string {
  const digits = value.replace(/\D/g, "").slice(0, 19);
  return digits.replace(/(\d{4})(?=\d)/g, "$1 ");
}

function formatExpiry(value: string): string {
  const digits = value.replace(/\D/g, "").slice(0, 4);
  if (digits.length <= 2) return digits;
  return `${digits.slice(0, 2)}/${digits.slice(2)}`;
}

export function CheckoutClient() {
  const router = useRouter();
  const mounted = useMounted();
  const cart = useStore((s) => s.cart);
  const promo = useStore((s) => s.promo);
  const user = useStore((s) => s.user);
  const placeOrder = useStore((s) => s.placeOrder);

  const [step, setStep] = useState(0);
  const [shipMethods, setShipMethods] = useState<ApiShippingMethod[]>([]);
  const [payMethods, setPayMethods] = useState<PaymentMethodOption[]>([]);
  const [payMethod, setPayMethod] = useState<"card" | "bank" | "cod">("card");
  const [payReference, setPayReference] = useState("");
  const [placing, setPlacing] = useState(false);
  const [ordered, setOrdered] = useState(false);
  const [orderError, setOrderError] = useState<string | null>(null);
  const [summaryOpen, setSummaryOpen] = useState(false);

  const contactForm = useForm<ContactValues>({
    resolver: zodResolver(contactSchema),
    defaultValues: { email: "", firstName: "", lastName: "", phone: "" },
  });
  const shippingForm = useForm<ShippingValues>({
    resolver: zodResolver(shippingSchema),
    defaultValues: {
      line1: "",
      line2: "",
      city: "",
      state: "",
      zip: "",
      country: "United States",
      method: "standard",
    },
  });
  const paymentForm = useForm<PaymentValues>({
    resolver: zodResolver(paymentSchema),
    defaultValues: {
      cardNumber: "",
      expiry: "",
      cvc: "",
      nameOnCard: "",
      billingSameAsShipping: true,
    },
  });

  const method = useWatch({ control: shippingForm.control, name: "method" });

  // Real shipping methods (both modes) — used for display only: names,
  // ETA text and the estimated delivery window. Prices stay exactly as
  // calcTotals/the existing EXPRESS_FEE compute them.
  useEffect(() => {
    let cancelled = false;
    fetchShippingMethods()
      .then((methods) => {
        if (!cancelled) setShipMethods(methods);
      })
      .catch(() => {
        /* keep the built-in labels */
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const shipMethodByCode = (code: string) =>
    shipMethods.find((m) => m.code === code);
  const selectedShipMethod = shipMethodByCode(
    method === "express" ? "express" : "standard",
  );
  const selectedShipWindow = selectedShipMethod
    ? estimateDeliveryWindow(selectedShipMethod.etaText)
    : null;

  useEffect(() => {
    if (!apiMode) return;
    let cancelled = false;
    apiFetch<{ methods: PaymentMethodOption[] }>("/checkout/payment-methods")
      .then((res) => {
        if (cancelled) return;
        setPayMethods(res.methods);
        const firstMethod = res.methods[0];
        if (firstMethod && !res.methods.some((m) => m.kind === "card")) {
          setPayMethod(firstMethod.kind);
        }
      })
      .catch(() => {
        /* card-only fallback */
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const selectedPayMethod = payMethods.find((m) => m.kind === payMethod);
  const codFee =
    payMethod === "cod" ? (selectedPayMethod?.cod?.feeCents ?? 0) / 100 : 0;
  const subtotal = cart.reduce((sum, line) => sum + line.price * line.qty, 0);
  const baseTotals = calcTotals(subtotal, promo);
  const shippingCost =
    method === "express" ? EXPRESS_FEE : baseTotals.shipping;
  const total =
    subtotal - baseTotals.discount + shippingCost + baseTotals.tax + codFee;

  if (!mounted) {
    return (
      <div className="mx-auto w-full max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <Skeleton className="h-10 w-56" />
        <Skeleton className="mt-8 h-96 w-full" />
      </div>
    );
  }

  if (cart.length === 0 && !ordered) {
    return (
      <div className="mx-auto flex w-full max-w-7xl flex-col items-center px-4 py-24 text-center sm:px-6 lg:px-8">
        <span className="flex size-16 items-center justify-center rounded-full bg-parchment">
          <ShoppingBag className="size-7 text-clay" />
        </span>
        <h1 className="mt-6 font-display text-4xl text-ink">
          Nothing to check out yet
        </h1>
        <p className="mt-3 max-w-md text-clay">
          Your bag is empty, so there is nothing to pay for. Add a piece you
          love and come back — checkout takes about a minute.
        </p>
        <Link
          href="/shop"
          className="mt-8 inline-flex h-11 items-center gap-2 bg-ink px-6 text-sm font-semibold text-ivory transition-colors hover:bg-ink-2"
        >
          Start shopping <ArrowRight className="size-4" />
        </Link>
      </div>
    );
  }

  async function goNext() {
    const forms = [contactForm, shippingForm, paymentForm];
    // Bank transfer and COD collect no card details — the card form is
    // not validated (or shown) for those methods.
    const current = step === 2 && payMethod !== "card" ? null : forms[step];
    if (current) {
      const valid = await current.trigger();
      if (!valid) {
        toast.error("A couple of details need attention — please check the highlighted fields.");
        return;
      }
    }
    setStep((s) => Math.min(3, s + 1));
  }

  function autofill(stepToFill: number) {
    if (stepToFill === 0) {
      contactForm.setValue("email", "aanya.sharma@example.com");
      contactForm.setValue("firstName", "Aanya");
      contactForm.setValue("lastName", "Sharma");
      contactForm.setValue("phone", "+1 (555) 013-4471");
      contactForm.clearErrors();
    } else if (stepToFill === 1) {
      shippingForm.setValue("line1", "418 Mercer Street, Apt 6B");
      shippingForm.setValue("city", "New York");
      shippingForm.setValue("state", "New York");
      shippingForm.setValue("zip", "10012");
      shippingForm.setValue("country", "United States");
      shippingForm.clearErrors();
    } else if (stepToFill === 2) {
      paymentForm.setValue("cardNumber", "4242 4242 4242 4242");
      paymentForm.setValue("expiry", "12/29");
      paymentForm.setValue("cvc", "314");
      paymentForm.setValue("nameOnCard", "Aanya Sharma");
      paymentForm.clearErrors();
    }
    toast.success("Demo details filled in — edit anything you like.");
  }

  async function submitOrder() {
    const contact = contactForm.getValues();
    const shipping = shippingForm.getValues();
    setPlacing(true);
    setOrderError(null);

    if (apiMode) {
      // API mode: the order is placed against the Nest API. On any failure
      // (including a 402 payment decline) the API message is shown and the
      // cart is left exactly as it was.
      try {
        const apiOrder = await placeApiOrder({
          lines: cart,
          promoCode: promo?.code,
          shippingAddress: {
            fullName: `${contact.firstName} ${contact.lastName}`,
            line1: shipping.line1,
            ...(shipping.line2 ? { line2: shipping.line2 } : {}),
            city: shipping.city,
            state: shipping.state,
            zip: shipping.zip,
            country: shipping.country,
            phone: contact.phone ?? "",
          },
          shippingMethodCode: shipping.method === "express" ? "express" : "standard",
          cardNumber: paymentForm.getValues().cardNumber,
          paymentMethod: payMethod,
          paymentReference: payReference,
          signedIn: user !== null,
        });
        placeOrder(apiOrder);
        setOrdered(true);
        router.push(`/order-confirmation/${apiOrder.id}`);
      } catch (err) {
        const message =
          err instanceof Error
            ? err.message
            : "Something went wrong placing your order — please try again.";
        setOrderError(message);
        toast.error(message);
        setPlacing(false);
      }
      return;
    }

    await new Promise((resolve) => setTimeout(resolve, 900));

    const order: Order = {
      id: `VLR-${Math.floor(2000 + Math.random() * 7999)}`,
      email: contact.email,
      date: new Date().toISOString(),
      status: "placed",
      items: cart.map((line) => ({
        slug: line.slug,
        name: line.name,
        image: line.image,
        price: line.price,
        size: line.size,
        color: line.color,
        qty: line.qty,
      })),
      subtotal,
      discount: baseTotals.discount,
      shipping: shippingCost,
      tax: baseTotals.tax,
      total,
      address: {
        id: `addr-${Date.now()}`,
        label: "Shipping address",
        fullName: `${contact.firstName} ${contact.lastName}`,
        line1: shipping.line1,
        line2: shipping.line2 ?? "",
        city: shipping.city,
        state: shipping.state,
        zip: shipping.zip,
        country: shipping.country,
        phone: contact.phone ?? "",
      },
      promoCode: promo?.code,
      carrier: "DHL Express",
      trackingNo: `DHL${Math.floor(1000000000 + Math.random() * 9000000000)}`,
    };

    placeOrder(order);
    setOrdered(true);
    router.push(`/order-confirmation/${order.id}`);
  }

  const contact = contactForm.getValues();
  const shipping = shippingForm.getValues();
  const payment = paymentForm.getValues();
  const cardLast4 = payment.cardNumber.replace(/\s/g, "").slice(-4);
  const ce = contactForm.formState.errors;
  const se = shippingForm.formState.errors;
  const pe = paymentForm.formState.errors;

  // One data object feeds both the desktop aside and the mobile
  // collapsible summary, so the two can never disagree.
  const summaryData: SummaryData = {
    lines: cart,
    subtotal,
    discount: baseTotals.discount,
    promoCode: promo?.code,
    shippingName:
      selectedShipMethod?.name ??
      (method === "express" ? "Express" : "Standard"),
    shippingCost,
    etaText: selectedShipMethod?.etaText,
    deliveryWindow: selectedShipWindow,
    tax: baseTotals.tax,
    codFee,
    total,
  };

  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <p className="kicker text-bronze-deep">Checkout</p>
      <h1 className="mt-2 font-display text-4xl text-ink">Almost yours</h1>

      {/* Mobile order summary — collapsible bar; the desktop aside
          takes over from lg. */}
      <div className="mt-6 lg:hidden">
        <div className="border border-ink/10 bg-cream">
          <button
            type="button"
            onClick={() => setSummaryOpen((open) => !open)}
            aria-expanded={summaryOpen}
            aria-controls="mobile-order-summary"
            className="flex w-full items-center gap-3 px-4 py-3 text-left"
          >
            <ShoppingBag className="size-5 shrink-0 text-bronze-deep" />
            <span className="min-w-0 flex-1 text-sm font-semibold text-ink">
              Order summary{" "}
              <span className="font-normal text-clay">
                · {cart.length} {cart.length === 1 ? "item" : "items"}
              </span>
            </span>
            <span className="font-display text-lg text-ink">
              {formatPrice(total)}
            </span>
            <ChevronDown
              className={cn(
                "size-4 shrink-0 text-clay transition-transform duration-300",
                summaryOpen && "rotate-180",
              )}
            />
          </button>
          <div
            id="mobile-order-summary"
            className={cn(
              "grid transition-[grid-template-rows] duration-300 ease-out",
              summaryOpen
                ? "[grid-template-rows:1fr]"
                : "[grid-template-rows:0fr]",
            )}
          >
            <div className="overflow-hidden">
              <div className="border-t border-ink/10 px-4 py-4">
                <SummaryBody data={summaryData} showHeading={false} />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Compact progress below sm: step count, current step, segments.
          The full stepper renders from sm up. */}
      <div className="mt-8 sm:hidden">
        <p className="flex items-baseline justify-between">
          <span className="text-sm font-semibold text-ink">
            Step {step + 1} of 4
          </span>
          <span className="text-sm text-clay">{DISPLAY_STEPS[step + 1]}</span>
        </p>
        <div
          className="mt-2.5 flex gap-1.5"
          role="progressbar"
          aria-valuemin={1}
          aria-valuemax={4}
          aria-valuenow={step + 1}
          aria-label={`Checkout step ${step + 1} of 4: ${DISPLAY_STEPS[step + 1]}`}
        >
          {STEP_LABELS.map((label, i) => (
            <span
              key={label}
              className={cn(
                "h-1 flex-1",
                i < step ? "bg-bronze" : i === step ? "bg-ink" : "bg-ink/15",
              )}
            />
          ))}
        </div>
      </div>

      <ol
        className="mt-8 hidden flex-wrap items-center gap-x-2 gap-y-3 sm:flex"
        aria-label="Checkout progress"
      >
        {DISPLAY_STEPS.map((label, i) => {
          // Display step 0 is the bag; checkout `step` 0–3 maps to
          // display steps 1–4.
          const displayStep = step + 1;
          const done = i < displayStep;
          const current = i === displayStep;
          const circle = (
            <span
              className={
                done
                  ? "flex size-8 items-center justify-center rounded-full bg-bronze text-ivory"
                  : current
                    ? "flex size-8 items-center justify-center rounded-full bg-ink text-ivory"
                    : "flex size-8 items-center justify-center rounded-full border border-ink/15 text-clay"
              }
            >
              {done ? (
                <Check className="size-4" />
              ) : (
                <span className="text-xs font-bold">{i + 1}</span>
              )}
            </span>
          );
          const text = (
            <span
              className={
                current
                  ? "text-sm font-semibold text-ink"
                  : "text-sm text-clay"
              }
            >
              {label}
            </span>
          );
          return (
            <li key={label} className="flex items-center gap-2">
              {i === 0 ? (
                <Link
                  href="/cart"
                  className="flex items-center gap-2"
                  aria-label="Back to your bag"
                >
                  {circle}
                  {text}
                </Link>
              ) : (
                <>
                  {circle}
                  {text}
                </>
              )}
              {i < DISPLAY_STEPS.length - 1 && (
                <span
                  aria-hidden
                  className={`mx-1 hidden h-px w-8 sm:block ${
                    i < displayStep ? "bg-bronze" : "bg-ink/15"
                  }`}
                />
              )}
            </li>
          );
        })}
      </ol>

      <div className="mt-10 grid gap-10 lg:grid-cols-[1fr_380px]">
        <div className="border border-ink/10 bg-cream p-6 sm:p-8">
          {step < 3 && (
            <button
              type="button"
              onClick={() => autofill(step)}
              className="mb-6 inline-flex items-center gap-2 border border-bronze/50 px-3 py-1.5 text-xs font-semibold tracking-wide text-bronze-deep uppercase transition-colors hover:bg-bronze-soft/25"
            >
              <Sparkles className="size-3.5" /> Autofill demo details
            </button>
          )}

          {step === 0 && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void goNext();
              }}
              noValidate
            >
              <h2 className="font-display text-2xl text-ink">Where do we send the news?</h2>
              <div className="mt-6 grid gap-5 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <Label htmlFor="co-email">Email address</Label>
                  <Input
                    id="co-email"
                    type="email"
                    inputMode="email"
                    autoComplete="email"
                    className="mt-2 h-11 rounded-none bg-ivory"
                    placeholder="you@example.com"
                    {...contactForm.register("email")}
                  />
                  <FieldError message={ce.email?.message} />
                </div>
                <div>
                  <Label htmlFor="co-first">First name</Label>
                  <Input
                    id="co-first"
                    autoComplete="given-name"
                    className="mt-2 h-11 rounded-none bg-ivory"
                    {...contactForm.register("firstName")}
                  />
                  <FieldError message={ce.firstName?.message} />
                </div>
                <div>
                  <Label htmlFor="co-last">Last name</Label>
                  <Input
                    id="co-last"
                    autoComplete="family-name"
                    className="mt-2 h-11 rounded-none bg-ivory"
                    {...contactForm.register("lastName")}
                  />
                  <FieldError message={ce.lastName?.message} />
                </div>
                <div className="sm:col-span-2">
                  <Label htmlFor="co-phone">Phone (optional)</Label>
                  <Input
                    id="co-phone"
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel"
                    className="mt-2 h-11 rounded-none bg-ivory"
                    placeholder="Helpful for delivery updates"
                    {...contactForm.register("phone")}
                  />
                  <FieldError message={ce.phone?.message} />
                </div>
              </div>
              <StepNav onBack={null} onNext={() => void goNext()} />
            </form>
          )}

          {step === 1 && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void goNext();
              }}
              noValidate
            >
              <h2 className="font-display text-2xl text-ink">Where is it going?</h2>
              <div className="mt-6 grid gap-5 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <Label htmlFor="sh-line1">Street address</Label>
                  <Input
                    id="sh-line1"
                    autoComplete="street-address"
                    className="mt-2 h-11 rounded-none bg-ivory"
                    {...shippingForm.register("line1")}
                  />
                  <FieldError message={se.line1?.message} />
                </div>
                <div className="sm:col-span-2">
                  <Label htmlFor="sh-line2">Apartment, suite (optional)</Label>
                  <Input
                    id="sh-line2"
                    className="mt-2 h-11 rounded-none bg-ivory"
                    {...shippingForm.register("line2")}
                  />
                </div>
                <div>
                  <Label htmlFor="sh-city">City</Label>
                  <Input
                    id="sh-city"
                    autoComplete="address-level2"
                    className="mt-2 h-11 rounded-none bg-ivory"
                    {...shippingForm.register("city")}
                  />
                  <FieldError message={se.city?.message} />
                </div>
                <div>
                  <Label>State</Label>
                  <Controller
                    control={shippingForm.control}
                    name="state"
                    render={({ field }) => (
                      <Select
                        value={field.value}
                        onValueChange={(v) => field.onChange(v ?? "")}
                      >
                        <SelectTrigger className="mt-2 h-11 w-full rounded-none bg-ivory">
                          <SelectValue placeholder="Select state" />
                        </SelectTrigger>
                        <SelectContent>
                          {US_STATES.map((s) => (
                            <SelectItem key={s} value={s}>
                              {s}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                  />
                  <FieldError message={se.state?.message} />
                </div>
                <div>
                  <Label htmlFor="sh-zip">ZIP / postcode</Label>
                  <Input
                    id="sh-zip"
                    inputMode="numeric"
                    autoComplete="postal-code"
                    className="mt-2 h-11 rounded-none bg-ivory"
                    {...shippingForm.register("zip")}
                  />
                  <FieldError message={se.zip?.message} />
                </div>
                <div>
                  <Label>Country</Label>
                  <Controller
                    control={shippingForm.control}
                    name="country"
                    render={({ field }) => (
                      <Select
                        value={field.value}
                        onValueChange={(v) => field.onChange(v ?? "")}
                      >
                        <SelectTrigger className="mt-2 h-11 w-full rounded-none bg-ivory">
                          <SelectValue placeholder="Select country" />
                        </SelectTrigger>
                        <SelectContent>
                          {COUNTRIES.map((c) => (
                            <SelectItem key={c} value={c}>
                              {c}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                  />
                  <FieldError message={se.country?.message} />
                </div>
              </div>

              <h3 className="mt-8 text-sm font-semibold tracking-[0.14em] text-ink uppercase">
                Delivery speed
              </h3>
              <Controller
                control={shippingForm.control}
                name="method"
                render={({ field }) => (
                  <RadioGroup
                    value={field.value}
                    onValueChange={(v) => field.onChange(v)}
                    className="mt-3 gap-3"
                  >
                    {(
                      [
                        {
                          code: "standard",
                          fallbackName: "Standard",
                          fallbackEta: "5–7 working days",
                          price:
                            baseTotals.shipping === 0
                              ? "Free"
                              : formatPrice(baseTotals.shipping),
                        },
                        {
                          code: "express",
                          fallbackName: "Express",
                          fallbackEta: "2–3 working days",
                          price: formatPrice(EXPRESS_FEE),
                        },
                      ] as const
                    ).map((option) => {
                      const real = shipMethodByCode(option.code);
                      const etaText = real?.etaText ?? option.fallbackEta;
                      const window = estimateDeliveryWindow(etaText);
                      return (
                        <label
                          key={option.code}
                          className="flex cursor-pointer items-center gap-3 border border-ink/10 bg-ivory px-4 py-3.5"
                        >
                          <RadioGroupItem value={option.code} />
                          <Truck className="size-5 text-bronze-deep" />
                          <span className="flex-1">
                            <span className="block text-sm font-semibold text-ink">
                              {real?.name ?? option.fallbackName}
                            </span>
                            <span className="block text-xs text-clay">
                              {etaText}
                              {window ? (
                                <>
                                  {" "}
                                  · Estimated delivery{" "}
                                  <span className="font-semibold text-ink">
                                    {window}
                                  </span>
                                </>
                              ) : null}
                            </span>
                          </span>
                          <span className="text-sm font-semibold text-ink">
                            {option.price}
                          </span>
                        </label>
                      );
                    })}
                  </RadioGroup>
                )}
              />
              <StepNav onBack={() => setStep(0)} onNext={() => void goNext()} />
            </form>
          )}

          {step === 2 && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void goNext();
              }}
              noValidate
            >
              <h2 className="font-display text-2xl text-ink">Payment</h2>

              {payMethods.length > 0 && (
                <RadioGroup
                  value={payMethod}
                  onValueChange={(v) =>
                    setPayMethod(v as "card" | "bank" | "cod")
                  }
                  className="mt-5 gap-3"
                >
                  {payMethods.map((m) => (
                    <label
                      key={m.kind}
                      className="flex cursor-pointer items-center gap-3 border border-ink/10 bg-ivory px-4 py-3.5"
                    >
                      <RadioGroupItem value={m.kind} />
                      {m.kind === "card" ? (
                        <CreditCard className="size-5 text-bronze-deep" />
                      ) : m.kind === "bank" ? (
                        <Building2 className="size-5 text-bronze-deep" />
                      ) : (
                        <HandCoins className="size-5 text-bronze-deep" />
                      )}
                      <span className="flex-1">
                        <span className="block text-sm font-semibold text-ink">
                          {m.label}
                        </span>
                        {m.description ? (
                          <span className="block text-xs text-clay">
                            {m.description}
                          </span>
                        ) : null}
                      </span>
                      {m.kind === "cod" && (m.cod?.feeCents ?? 0) > 0 ? (
                        <span className="text-sm font-semibold text-ink">
                          +{formatPrice((m.cod?.feeCents ?? 0) / 100)}
                        </span>
                      ) : null}
                    </label>
                  ))}
                </RadioGroup>
              )}

              {payMethod === "card" && (
                <p className="mt-4 flex items-start gap-2 border border-bronze/40 bg-bronze-soft/20 px-3 py-2.5 text-sm text-ink">
                  <Lock className="mt-0.5 size-4 shrink-0 text-bronze-deep" />
                  This is a demo checkout — no card is charged and no payment
                  details leave your browser.
                </p>
              )}
              {payMethod === "bank" && selectedPayMethod?.bank && (
                <div className="mt-4 border border-ink/10 bg-ivory px-4 py-4 text-sm">
                  <p className="font-semibold text-ink">
                    Transfer {formatPrice(total)} to:
                  </p>
                  <dl className="mt-2 grid gap-1.5">
                    <div className="flex justify-between gap-4">
                      <dt className="text-clay">Bank</dt>
                      <dd className="font-semibold">{selectedPayMethod.bank.bankName}</dd>
                    </div>
                    <div className="flex justify-between gap-4">
                      <dt className="text-clay">Account title</dt>
                      <dd className="font-semibold">{selectedPayMethod.bank.accountTitle}</dd>
                    </div>
                    <div className="flex items-center justify-between gap-4">
                      <dt className="shrink-0 text-clay">Account number</dt>
                      <dd className="flex min-w-0 items-center">
                        <span className="font-mono font-semibold break-all">
                          {selectedPayMethod.bank.accountNumber}
                        </span>
                        <CopyValueButton
                          value={selectedPayMethod.bank.accountNumber}
                          label="Account number"
                        />
                      </dd>
                    </div>
                    {selectedPayMethod.bank.iban ? (
                      <div className="flex items-center justify-between gap-4">
                        <dt className="shrink-0 text-clay">IBAN</dt>
                        <dd className="flex min-w-0 items-center">
                          <span className="font-mono font-semibold break-all">
                            {selectedPayMethod.bank.iban}
                          </span>
                          <CopyValueButton
                            value={selectedPayMethod.bank.iban}
                            label="IBAN"
                          />
                        </dd>
                      </div>
                    ) : null}
                  </dl>
                  {selectedPayMethod.bank.instructions ? (
                    <p className="mt-3 leading-relaxed whitespace-pre-line text-clay">
                      {selectedPayMethod.bank.instructions}
                    </p>
                  ) : null}
                  <p className="mt-2 text-xs text-clay">
                    {selectedPayMethod.bank.referenceHint} After placing the
                    order you can upload your payment proof on the order page —
                    your order ships once our team verifies it.
                  </p>
                  <div className="mt-3">
                    <Label htmlFor="pay-reference">
                      Transfer reference (optional)
                    </Label>
                    <Input
                      id="pay-reference"
                      value={payReference}
                      onChange={(e) => setPayReference(e.target.value)}
                      placeholder="e.g. the bank's transaction reference"
                      className="mt-2 h-11 rounded-none bg-ivory"
                    />
                  </div>
                </div>
              )}
              {payMethod === "cod" && (
                <div className="mt-4 border border-ink/10 bg-ivory px-4 py-4 text-sm leading-relaxed text-clay">
                  {selectedPayMethod?.cod?.note ||
                    "Pay in cash when your order arrives. Please keep the exact amount ready."}
                  {(selectedPayMethod?.cod?.feeCents ?? 0) > 0
                    ? ` A ${formatPrice((selectedPayMethod?.cod?.feeCents ?? 0) / 100)} COD fee is included in your total.`
                    : ""}
                </div>
              )}

              {payMethod === "card" && (
              <div className="mt-6 grid gap-5 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <Label htmlFor="pay-number">Card number</Label>
                  <div className="relative">
                    <CreditCard className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-taupe" />
                    <Input
                      id="pay-number"
                      inputMode="numeric"
                      autoComplete="cc-number"
                      placeholder="4242 4242 4242 4242"
                      className="mt-2 h-11 rounded-none bg-ivory pl-9"
                      {...paymentForm.register("cardNumber", {
                        onChange: (e: React.ChangeEvent<HTMLInputElement>) => {
                          e.target.value = formatCardNumber(e.target.value);
                        },
                      })}
                    />
                  </div>
                  <FieldError message={pe.cardNumber?.message} />
                </div>
                <div>
                  <Label htmlFor="pay-expiry">Expiry (MM/YY)</Label>
                  <Input
                    id="pay-expiry"
                    inputMode="numeric"
                    autoComplete="cc-exp"
                    placeholder="08/28"
                    className="mt-2 h-11 rounded-none bg-ivory"
                    {...paymentForm.register("expiry", {
                      onChange: (e: React.ChangeEvent<HTMLInputElement>) => {
                        e.target.value = formatExpiry(e.target.value);
                      },
                    })}
                  />
                  <FieldError message={pe.expiry?.message} />
                </div>
                <div>
                  <Label htmlFor="pay-cvc">Security code (CVC)</Label>
                  <Input
                    id="pay-cvc"
                    inputMode="numeric"
                    autoComplete="cc-csc"
                    className="mt-2 h-11 rounded-none bg-ivory"
                    {...paymentForm.register("cvc")}
                  />
                  <FieldError message={pe.cvc?.message} />
                </div>
                <div className="sm:col-span-2">
                  <Label htmlFor="pay-name">Name on card</Label>
                  <Input
                    id="pay-name"
                    autoComplete="cc-name"
                    className="mt-2 h-11 rounded-none bg-ivory"
                    {...paymentForm.register("nameOnCard")}
                  />
                  <FieldError message={pe.nameOnCard?.message} />
                </div>
                <div className="flex items-center gap-2.5 sm:col-span-2">
                  <Controller
                    control={paymentForm.control}
                    name="billingSameAsShipping"
                    render={({ field }) => (
                      <Checkbox
                        id="pay-billing-same"
                        checked={field.value}
                        onCheckedChange={(checked) =>
                          field.onChange(checked === true)
                        }
                      />
                    )}
                  />
                  <Label htmlFor="pay-billing-same" className="font-normal">
                    Billing address is the same as shipping
                  </Label>
                </div>
              </div>
              )}
              <StepNav onBack={() => setStep(1)} onNext={() => void goNext()} />
            </form>
          )}

          {step === 3 && (
            <div>
              <h2 className="font-display text-2xl text-ink">One last look</h2>
              <div className="mt-6 space-y-4">
                <ReviewBlock title="Contact" onEdit={() => setStep(0)}>
                  <p>{contact.firstName} {contact.lastName}</p>
                  <p>{contact.email}</p>
                  {contact.phone && <p>{contact.phone}</p>}
                </ReviewBlock>
                <ReviewBlock title="Shipping" onEdit={() => setStep(1)}>
                  <p>
                    {shipping.line1}
                    {shipping.line2 ? `, ${shipping.line2}` : ""}
                  </p>
                  <p>
                    {shipping.city}, {shipping.state} {shipping.zip},{" "}
                    {shipping.country}
                  </p>
                  <p className="text-clay">
                    {selectedShipMethod
                      ? `${selectedShipMethod.name} delivery (${selectedShipMethod.etaText})`
                      : shipping.method === "express"
                        ? "Express delivery (2–3 working days)"
                        : "Standard delivery (5–7 working days)"}
                    {selectedShipWindow
                      ? ` · Estimated delivery ${selectedShipWindow}`
                      : ""}
                  </p>
                </ReviewBlock>
                <ReviewBlock title="Payment" onEdit={() => setStep(2)}>
                  {payMethod === "bank" ? (
                    <>
                      <p>Direct Bank Deposit</p>
                      <p className="text-clay">
                        Transfer after placing the order, then upload your
                        proof — the order ships once verified.
                        {payReference ? ` Reference: ${payReference}` : ""}
                      </p>
                    </>
                  ) : payMethod === "cod" ? (
                    <>
                      <p>Cash on Delivery</p>
                      <p className="text-clay">
                        Keep {formatPrice(total)} ready for the courier.
                      </p>
                    </>
                  ) : (
                    <>
                      <p>
                        Card ending in {cardLast4 || "····"} · {payment.nameOnCard}
                      </p>
                      <p className="text-clay">
                        Demo checkout — nothing will be charged.
                      </p>
                    </>
                  )}
                </ReviewBlock>
              </div>

              <ul className="mt-6 divide-y divide-ink/10 border-y border-ink/10">
                {cart.map((line) => (
                  <li key={line.key} className="flex items-center gap-4 py-3">
                    <span className="relative block h-16 w-12 shrink-0 overflow-hidden bg-parchment">
                      <Image
                        src={line.image}
                        alt={line.name}
                        fill
                        sizes="48px"
                        className="object-cover"
                      />
                    </span>
                    <span className="flex-1">
                      <span className="block text-sm font-semibold text-ink">{line.name}</span>
                      <span className="block text-xs text-clay">
                        Size {line.size} · {line.color} · Qty {line.qty}
                      </span>
                    </span>
                    <span className="text-sm font-semibold text-ink">
                      {formatPrice(line.price * line.qty)}
                    </span>
                  </li>
                ))}
              </ul>

              {orderError && (
                <p className="mt-6 border border-oxblood/30 bg-oxblood/5 px-3 py-2.5 text-sm text-oxblood">
                  {orderError}
                </p>
              )}

              <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => setStep(2)}
                  className="rounded-none"
                >
                  <ArrowLeft className="size-4" /> Back
                </Button>
                <Button
                  type="button"
                  disabled={placing}
                  onClick={() => void submitOrder()}
                  className="h-12 rounded-none bg-ink px-8 text-ivory hover:bg-ink-2"
                >
                  {placing ? (
                    <>
                      <Loader2 className="size-4 animate-spin" /> Placing your
                      order…
                    </>
                  ) : (
                    <>
                      <Lock className="size-4" /> Place order ·{" "}
                      {formatPrice(total)}
                    </>
                  )}
                </Button>
              </div>
            </div>
          )}
        </div>

        <aside className="hidden h-fit border border-ink/10 bg-cream p-6 lg:block">
          <SummaryBody data={summaryData} showHeading />
        </aside>
      </div>
    </div>
  );
}

function StepNav({
  onBack,
  onNext,
}: {
  onBack: (() => void) | null;
  onNext: () => void;
}) {
  return (
    <div className="mt-8 flex items-center justify-between">
      {onBack ? (
        <Button
          type="button"
          variant="ghost"
          onClick={onBack}
          className="rounded-none"
        >
          <ArrowLeft className="size-4" /> Back
        </Button>
      ) : (
        <span />
      )}
      <Button
        type="submit"
        onClick={(e) => {
          e.preventDefault();
          onNext();
        }}
        className="h-11 rounded-none bg-ink px-6 text-ivory hover:bg-ink-2"
      >
        Continue <ArrowRight className="size-4" />
      </Button>
    </div>
  );
}

function ReviewBlock({
  title,
  onEdit,
  children,
}: {
  title: string;
  onEdit: () => void;
  children: React.ReactNode;
}) {
  return (
    <div className="flex items-start justify-between gap-4 border border-ink/10 bg-ivory px-4 py-3.5">
      <div className="text-sm">
        <p className="mb-1 text-[11px] font-semibold tracking-[0.18em] text-clay uppercase">
          {title}
        </p>
        {children}
      </div>
      <button
        type="button"
        onClick={onEdit}
        className="text-sm font-semibold text-bronze-deep underline-offset-4 hover:underline"
      >
        Edit
      </button>
    </div>
  );
}

/** Everything the order summary shows, computed once in CheckoutClient
 *  (calcTotals stays the single source of totals) and shared by the
 *  desktop aside and the mobile collapsible summary bar. */
interface SummaryData {
  lines: CartLine[];
  subtotal: number;
  discount: number;
  promoCode?: string;
  shippingName: string;
  shippingCost: number;
  etaText?: string;
  deliveryWindow?: string | null;
  tax: number;
  codFee: number;
  total: number;
}

function SummaryBody({
  data,
  showHeading,
}: {
  data: SummaryData;
  showHeading: boolean;
}) {
  return (
    <>
      {showHeading && (
        <h2 className="font-display text-xl text-ink">
          Your bag ({data.lines.length})
        </h2>
      )}
      <ul className={showHeading ? "mt-4 space-y-3" : "space-y-3"}>
        {data.lines.map((line) => (
          <li key={line.key} className="flex items-center gap-3">
            <span className="relative block h-14 w-11 shrink-0 overflow-hidden bg-parchment">
              <Image
                src={line.image}
                alt={line.name}
                fill
                sizes="44px"
                className="object-cover"
              />
            </span>
            <span className="min-w-0 flex-1 text-sm">
              <span className="block font-semibold text-ink">{line.name}</span>
              <span className="block text-xs text-clay">
                {line.size} · {line.color} · ×{line.qty}
              </span>
            </span>
            <span className="text-sm font-semibold">
              {formatPrice(line.price * line.qty)}
            </span>
          </li>
        ))}
      </ul>
      <dl className="mt-5 space-y-2.5 border-t border-ink/10 pt-4 text-sm">
        <div className="flex justify-between">
          <dt className="text-clay">Subtotal</dt>
          <dd className="font-semibold">{formatPrice(data.subtotal)}</dd>
        </div>
        {data.discount > 0 && (
          <div className="flex justify-between">
            <dt className="text-clay">
              Discount{data.promoCode ? ` (${data.promoCode})` : ""}
            </dt>
            <dd className="font-semibold text-bronze-deep">
              −{formatPrice(data.discount)}
            </dd>
          </div>
        )}
        <div className="flex justify-between">
          <dt className="text-clay">Shipping ({data.shippingName})</dt>
          <dd className="font-semibold">
            {data.shippingCost === 0 ? "Free" : formatPrice(data.shippingCost)}
          </dd>
        </div>
        {data.etaText && (
          <p className="-mt-1 text-xs text-clay">
            {data.etaText}
            {data.deliveryWindow ? (
              <>
                {" "}
                · Estimated delivery{" "}
                <span className="font-semibold text-ink">
                  {data.deliveryWindow}
                </span>
              </>
            ) : null}
          </p>
        )}
        <div className="flex justify-between">
          <dt className="text-clay">Estimated tax (8%)</dt>
          <dd className="font-semibold">{formatPrice(data.tax)}</dd>
        </div>
        {data.codFee > 0 && (
          <div className="flex justify-between">
            <dt className="text-clay">Cash on Delivery fee</dt>
            <dd className="font-semibold">{formatPrice(data.codFee)}</dd>
          </div>
        )}
        <div className="flex justify-between border-t border-ink/10 pt-3 text-base">
          <dt className="font-semibold">Total</dt>
          <dd className="font-display text-xl">{formatPrice(data.total)}</dd>
        </div>
      </dl>
    </>
  );
}
