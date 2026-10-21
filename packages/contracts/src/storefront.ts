import { z } from "zod";

/* ── Store settings ────────────────────────────────────────────────────── */

export const SocialLinksSchema = z.object({
  instagram: z.string().trim().max(300).optional(),
  facebook: z.string().trim().max(300).optional(),
  twitter: z.string().trim().max(300).optional(),
  pinterest: z.string().trim().max(300).optional(),
  tiktok: z.string().trim().max(300).optional(),
  youtube: z.string().trim().max(300).optional(),
});
export type SocialLinks = z.infer<typeof SocialLinksSchema>;

export const BrandingSchema = z.object({
  logoUrl: z.string().trim().max(1000).optional(),
  faviconUrl: z.string().trim().max(1000).optional(),
  tagline: z.string().trim().max(160).optional(),
});
export type Branding = z.infer<typeof BrandingSchema>;

export const SeoDefaultsSchema = z.object({
  title: z.string().trim().max(120).optional(),
  description: z.string().trim().max(320).optional(),
  ogImageUrl: z.string().trim().max(1000).optional(),
});
export type SeoDefaults = z.infer<typeof SeoDefaultsSchema>;

export const FooterLinkSchema = z.object({
  label: z.string().trim().min(1).max(60),
  href: z.string().trim().min(1).max(300),
});
export const FooterColumnSchema = z.object({
  title: z.string().trim().min(1).max(60),
  links: z.array(FooterLinkSchema).max(12),
});
export type FooterColumn = z.infer<typeof FooterColumnSchema>;

export const BankDepositConfigSchema = z.object({
  enabled: z.boolean().default(false),
  bankName: z.string().trim().max(120).default(""),
  accountTitle: z.string().trim().max(120).default(""),
  accountNumber: z.string().trim().max(64).default(""),
  iban: z.string().trim().max(64).default(""),
  instructions: z.string().trim().max(2000).default(""),
  referenceHint: z
    .string()
    .trim()
    .max(200)
    .default("Use your order number as the transfer reference."),
  requireProof: z.boolean().default(true),
});
export type BankDepositConfig = z.infer<typeof BankDepositConfigSchema>;

export const CodConfigSchema = z.object({
  enabled: z.boolean().default(true),
  feeCents: z.number().int().min(0).max(100_000).default(0),
  minOrderCents: z.number().int().min(0).nullable().default(null),
  maxOrderCents: z.number().int().min(0).nullable().default(null),
  /** Zone labels (shipping method zones / state names); empty = everywhere. */
  eligibleZones: z.array(z.string().trim().min(1).max(80)).max(50).default([]),
  note: z.string().trim().max(500).default(""),
});
export type CodConfig = z.infer<typeof CodConfigSchema>;

export const PaymentSettingsSchema = z.object({
  cardEnabled: z.boolean().default(true),
  bank: BankDepositConfigSchema.default({
    enabled: false,
    bankName: "",
    accountTitle: "",
    accountNumber: "",
    iban: "",
    instructions: "",
    referenceHint: "Use your order number as the transfer reference.",
    requireProof: true,
  }),
  cod: CodConfigSchema.default({
    enabled: true,
    feeCents: 0,
    minOrderCents: null,
    maxOrderCents: null,
    eligibleZones: [],
    note: "",
  }),
});
export type PaymentSettings = z.infer<typeof PaymentSettingsSchema>;

export const EmailSettingsSchema = z.object({
  fromName: z.string().trim().max(120).default("VELORA"),
  fromEmail: z.string().trim().max(200).default(""),
  adminNotifyEmail: z.string().trim().max(200).default(""),
  notifyOnOrder: z.boolean().default(true),
  orderConfirmationSubject: z
    .string()
    .trim()
    .max(200)
    .default("Order {{orderNumber}} confirmed — thank you"),
  paymentApprovedSubject: z
    .string()
    .trim()
    .max(200)
    .default("Payment verified for order {{orderNumber}}"),
  paymentRejectedSubject: z
    .string()
    .trim()
    .max(200)
    .default("Action needed: payment for order {{orderNumber}}"),
});
export type EmailSettings = z.infer<typeof EmailSettingsSchema>;

/** Full settings as the admin sees them (includes payment + email config). */
export const StoreSettingsDtoSchema = z.object({
  storeName: z.string(),
  domain: z.string(),
  currency: z.string(),
  contactEmail: z.string(),
  contactPhone: z.string(),
  address: z.string(),
  taxRatePercent: z.number(),
  freeShipThresholdCents: z.number().int(),
  returnsWindowDays: z.number().int(),
  announcementEnabled: z.boolean(),
  announcements: z.array(z.string()),
  branding: BrandingSchema,
  socialLinks: SocialLinksSchema,
  footerColumns: z.array(FooterColumnSchema),
  seo: SeoDefaultsSchema,
  payments: PaymentSettingsSchema,
  email: EmailSettingsSchema,
  updatedAt: z.string(),
});
export type StoreSettingsDto = z.infer<typeof StoreSettingsDtoSchema>;

/** Partial update — every field optional, nested objects replaced whole. */
export const UpdateStoreSettingsSchema = z.object({
  storeName: z.string().trim().min(1).max(80).optional(),
  domain: z.string().trim().max(200).optional(),
  currency: z.string().trim().length(3).optional(),
  contactEmail: z.string().trim().max(200).optional(),
  contactPhone: z.string().trim().max(40).optional(),
  address: z.string().trim().max(500).optional(),
  taxRatePercent: z.number().min(0).max(100).optional(),
  freeShipThresholdCents: z.number().int().min(0).max(100_000_000).optional(),
  returnsWindowDays: z.number().int().min(0).max(365).optional(),
  announcementEnabled: z.boolean().optional(),
  announcements: z.array(z.string().trim().max(200)).max(10).optional(),
  branding: BrandingSchema.optional(),
  socialLinks: SocialLinksSchema.optional(),
  footerColumns: z.array(FooterColumnSchema).max(6).optional(),
  seo: SeoDefaultsSchema.optional(),
  payments: PaymentSettingsSchema.optional(),
  email: EmailSettingsSchema.optional(),
});
export type UpdateStoreSettings = z.infer<typeof UpdateStoreSettingsSchema>;

/** Public subset served to the storefront — never contains bank account
 *  numbers or email internals (payment details come from /checkout/payment-methods). */
export const PublicStoreSettingsDtoSchema = StoreSettingsDtoSchema.omit({
  payments: true,
  email: true,
  updatedAt: true,
});
export type PublicStoreSettingsDto = z.infer<
  typeof PublicStoreSettingsDtoSchema
>;

/* ── Content pages ─────────────────────────────────────────────────────── */

export const ContentPageDtoSchema = z.object({
  id: z.string(),
  slug: z.string(),
  title: z.string(),
  body: z.string(),
  seoTitle: z.string().nullable().optional(),
  seoDescription: z.string().nullable().optional(),
  published: z.boolean(),
  updatedAt: z.string(),
});
export type ContentPageDto = z.infer<typeof ContentPageDtoSchema>;

export const UpsertContentPageSchema = z.object({
  slug: z
    .string()
    .trim()
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Slug must be lowercase words joined by dashes.")
    .max(80),
  title: z.string().trim().min(1).max(160),
  body: z.string().max(100_000),
  seoTitle: z.string().trim().max(160).nullable().optional(),
  seoDescription: z.string().trim().max(320).nullable().optional(),
  published: z.boolean().default(true),
});
export type UpsertContentPage = z.infer<typeof UpsertContentPageSchema>;

/* ── Homepage sections ─────────────────────────────────────────────────── */

export const HOME_SECTION_TYPES = [
  "hero",
  "categories",
  "featured_collections",
  "bestsellers",
  "promo_band",
  "new_arrivals",
  "brand_story",
  "testimonials",
  "social",
  "newsletter",
  "trust_badges",
  "custom",
] as const;
export const HomeSectionTypeSchema = z.enum(HOME_SECTION_TYPES);
export type HomeSectionType = z.infer<typeof HomeSectionTypeSchema>;

export const HomeSectionDtoSchema = z.object({
  id: z.string(),
  type: z.string(),
  title: z.string().nullable().optional(),
  config: z.record(z.string(), z.unknown()),
  sortOrder: z.number().int(),
  enabled: z.boolean(),
  updatedAt: z.string(),
});
export type HomeSectionDto = z.infer<typeof HomeSectionDtoSchema>;

export const UpsertHomeSectionSchema = z.object({
  type: HomeSectionTypeSchema,
  title: z.string().trim().max(120).nullable().optional(),
  config: z.record(z.string(), z.unknown()).default({}),
  sortOrder: z.number().int().min(0).max(1000).optional(),
  enabled: z.boolean().default(true),
});
export type UpsertHomeSection = z.infer<typeof UpsertHomeSectionSchema>;

export const ReorderHomeSectionsSchema = z.object({
  /** Section ids in the desired order. */
  ids: z.array(z.string().min(1)).min(1).max(100),
});

/* ── Checkout payment methods ──────────────────────────────────────────── */

export const PaymentMethodKindSchema = z.enum(["card", "bank", "cod"]);
export type PaymentMethodKind = z.infer<typeof PaymentMethodKindSchema>;

export const PaymentMethodsResponseSchema = z.object({
  methods: z.array(
    z.object({
      kind: PaymentMethodKindSchema,
      label: z.string(),
      description: z.string().optional(),
      /** Bank-only: details the customer needs to make the transfer. */
      bank: z
        .object({
          bankName: z.string(),
          accountTitle: z.string(),
          accountNumber: z.string(),
          iban: z.string(),
          instructions: z.string(),
          referenceHint: z.string(),
          requireProof: z.boolean(),
        })
        .optional(),
      /** COD-only rules. */
      cod: z
        .object({
          feeCents: z.number().int(),
          minOrderCents: z.number().int().nullable(),
          maxOrderCents: z.number().int().nullable(),
          note: z.string(),
        })
        .optional(),
    }),
  ),
});
export type PaymentMethodsResponse = z.infer<
  typeof PaymentMethodsResponseSchema
>;

/** Admin review action on a bank-transfer payment. */
export const ReviewPaymentSchema = z.object({
  note: z.string().trim().max(1000).optional(),
});

/* ── Shipping methods (admin) ──────────────────────────────────────────── */

export const UpsertShippingMethodSchema = z.object({
  code: z
    .string()
    .trim()
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Code must be lowercase words joined by dashes.")
    .max(40),
  name: z.string().trim().min(1).max(80),
  priceCents: z.number().int().min(0).max(100_000_000),
  etaText: z.string().trim().min(1).max(80),
  zone: z.string().trim().min(1).max(80).default("Nationwide"),
  active: z.boolean().default(true),
});
export type UpsertShippingMethod = z.infer<typeof UpsertShippingMethodSchema>;
