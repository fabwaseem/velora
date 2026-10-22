/**
 * Structured-data (JSON-LD) builders for the storefront.
 *
 * Every value comes from real store data — admin-managed settings, the
 * catalogue services, or the page's own breadcrumb — never invented copy.
 * Builders return plain JSON-serialisable objects; render them with the
 * server component in `@/components/seo/JsonLd`.
 */
import type { Product } from "./data/types";
import type { PublicStoreSettings } from "./services/storefront";

export const FALLBACK_DOMAIN = "velora.fabwaseem.com";

/** Canonical site origin from settings (admin-managed domain) or fallback. */
export function siteBaseUrl(settings: PublicStoreSettings | null): string {
  return `https://${settings?.domain || FALLBACK_DOMAIN}`;
}

/** Absolutise a possibly-relative asset URL against the site origin. */
export function absoluteUrl(base: string, src: string): string {
  if (/^https?:\/\//i.test(src)) return src;
  return `${base}/${src.replace(/^\/+/, "")}`;
}

type JsonLdObject = Record<string, unknown>;

/**
 * Organization + WebSite graph for the root layout. The SearchAction
 * targets the real search route the overlay navigates to (`/shop?q=`).
 */
export function storefrontGraphJsonLd(
  settings: PublicStoreSettings | null,
): JsonLdObject {
  const base = siteBaseUrl(settings);
  const storeName = settings?.storeName || "VELORA";

  const organization: JsonLdObject = {
    "@type": "Organization",
    name: storeName,
    url: base,
  };
  if (settings?.branding.logoUrl) {
    organization.logo = absoluteUrl(base, settings.branding.logoUrl);
  }
  if (settings?.contactEmail) organization.email = settings.contactEmail;
  if (settings?.contactPhone) organization.telephone = settings.contactPhone;
  const sameAs = settings
    ? Object.values(settings.socialLinks).filter(
        (value): value is string =>
          typeof value === "string" && value.length > 0,
      )
    : [];
  if (sameAs.length > 0) organization.sameAs = sameAs;

  const website: JsonLdObject = {
    "@type": "WebSite",
    name: storeName,
    url: base,
    potentialAction: {
      "@type": "SearchAction",
      target: {
        "@type": "EntryPoint",
        urlTemplate: `${base}/shop?q={search_term_string}`,
      },
      "query-input": "required name=search_term_string",
    },
  };

  return { "@context": "https://schema.org", "@graph": [organization, website] };
}

export interface ProductJsonLdOptions {
  base: string;
  currency: string;
  categoryName?: string;
}

/** Product schema for the product detail page — real price/stock/rating. */
export function productJsonLd(
  product: Product,
  { base, currency, categoryName }: ProductJsonLdOptions,
): JsonLdObject {
  const data: JsonLdObject = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    url: `${base}/product/${product.slug}`,
    brand: { "@type": "Brand", name: product.brandLine },
    offers: {
      "@type": "Offer",
      url: `${base}/product/${product.slug}`,
      priceCurrency: currency,
      price: product.price.toFixed(2),
      availability: product.inStock
        ? "https://schema.org/InStock"
        : "https://schema.org/OutOfStock",
      itemCondition: "https://schema.org/NewCondition",
    },
  };
  if (product.description) data.description = product.description;
  if (categoryName) data.category = categoryName;
  const images = product.images.map((image) => absoluteUrl(base, image.src));
  if (images.length > 0) data.image = images;
  // Only claim an aggregate rating when real reviews back it.
  if (product.reviewCount > 0) {
    data.aggregateRating = {
      "@type": "AggregateRating",
      ratingValue: Math.round(product.rating * 100) / 100,
      reviewCount: product.reviewCount,
    };
  }
  return data;
}

export interface BreadcrumbEntry {
  name: string;
  /** Path beginning with `/`, or an absolute URL. */
  path: string;
}

/** BreadcrumbList matching the visible breadcrumb trail on the page. */
export function breadcrumbJsonLd(
  base: string,
  entries: BreadcrumbEntry[],
): JsonLdObject {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: entries.map((entry, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: entry.name,
      item: absoluteUrl(base, entry.path),
    })),
  };
}
