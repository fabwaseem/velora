import { z } from "zod";

export const contactSchema = z.object({
  email: z.string().email("Please enter a valid email address"),
  firstName: z.string().min(1, "Please enter your first name"),
  lastName: z.string().min(1, "Please enter your last name"),
  phone: z.string().optional(),
});

export type ContactValues = z.infer<typeof contactSchema>;

export const US_STATES = [
  "California",
  "New York",
  "Texas",
  "Florida",
  "Washington",
  "Illinois",
  "Colorado",
  "Massachusetts",
  "Oregon",
  "Arizona",
  "Nevada",
  "Georgia",
  "Other",
] as const;

export const COUNTRIES = [
  "United States",
  "United Kingdom",
  "Pakistan",
  "UAE",
  "Canada",
  "Australia",
] as const;

export const shippingSchema = z.object({
  line1: z.string().min(3, "Please enter your street address"),
  line2: z.string().optional(),
  city: z.string().min(1, "Please enter your city"),
  state: z.string().min(1, "Please select your state"),
  zip: z
    .string()
    .min(3, "Please enter a valid postcode")
    .max(10, "Please enter a valid postcode"),
  country: z.string().min(1, "Please select your country"),
  method: z.enum(["standard", "express"]),
});

export type ShippingValues = z.infer<typeof shippingSchema>;

function expiryIsFuture(value: string): boolean {
  const parts = value.split("/");
  if (parts.length !== 2) return false;
  const month = Number(parts[0]);
  const year = Number(parts[1]);
  if (!month || !year) return false;
  const expiry = new Date(2000 + year, month);
  return expiry.getTime() > Date.now();
}

export const paymentSchema = z.object({
  cardNumber: z
    .string()
    .refine(
      (v) => /^\d{16,19}$/.test(v.replace(/\s/g, "")),
      "Please enter the 16–19 digit card number",
    ),
  expiry: z
    .string()
    .regex(/^(0[1-9]|1[0-2])\/\d{2}$/, "Use MM/YY, for example 08/28")
    .refine(expiryIsFuture, "This card has expired — please check the date"),
  cvc: z.string().regex(/^\d{3,4}$/, "The security code is 3–4 digits"),
  nameOnCard: z.string().min(2, "Please enter the name on the card"),
  billingSameAsShipping: z.boolean(),
});

export type PaymentValues = z.infer<typeof paymentSchema>;
