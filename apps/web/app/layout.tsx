import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { preconnect, prefetchDNS } from "react-dom";
import "./globals.css";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { CheckoutHeader } from "@/components/layout/CheckoutHeader";
import { StorefrontChrome } from "@/components/layout/StorefrontChrome";
import { CartDrawer } from "@/components/layout/CartDrawer";
import { SearchOverlay } from "@/components/layout/SearchOverlay";
import { QuickView } from "@/components/product/QuickView";
import { MobileMenu } from "@/components/layout/MobileMenu";
import { MobileBottomNav } from "@/components/layout/MobileBottomNav";
import { ScrollToTop } from "@/components/layout/ScrollToTop";
import { ScrollManager } from "@/components/layout/ScrollManager";
import { Toaster } from "@/components/ui/sonner";
import { JsonLd } from "@/components/seo/JsonLd";
import { storefrontGraphJsonLd } from "@/lib/seo";
import { API_URL, apiMode } from "@/lib/services/api-client";
import { fetchStoreSettings } from "@/lib/services/storefront";

// Self-hosted variable fonts (latin subset, same files Google Fonts serves).
// next/font/google fetches from fonts.googleapis.com at build time, which
// breaks hermetic CI/Docker builds; local files keep the build reproducible.
const fraunces = localFont({
  src: [
    { path: "./fonts/fraunces-normal.woff2", style: "normal", weight: "100 900" },
    { path: "./fonts/fraunces-italic.woff2", style: "italic", weight: "100 900" },
  ],
  variable: "--font-display",
  display: "swap",
});

const manrope = localFont({
  src: [{ path: "./fonts/manrope-normal.woff2", style: "normal", weight: "400 800" }],
  variable: "--font-sans",
  display: "swap",
});

const FALLBACK_TITLE = "VELORA — Modern Heirlooms, Considered Fashion";
const FALLBACK_DESCRIPTION =
  "VELORA is a premium fashion house for women, men, accessories and footwear. Considered pieces, honest materials, timeless silhouettes.";

/** SEO defaults are admin-managed (Store Settings → General); the
 *  constants above are the fallback when the API is unreachable. */
export async function generateMetadata(): Promise<Metadata> {
  const settings = await fetchStoreSettings();
  const storeName = settings?.storeName || "VELORA";
  const title = settings?.seo.title || FALLBACK_TITLE;
  const description = settings?.seo.description || FALLBACK_DESCRIPTION;
  return {
    metadataBase: new URL(
      `https://${settings?.domain || "velora.fabwaseem.com"}`,
    ),
    title: {
      default: title,
      template: `%s · ${storeName}`,
    },
    description,
    openGraph: {
      type: "website",
      locale: "en_US",
      url: `https://${settings?.domain || "velora.fabwaseem.com"}`,
      siteName: storeName,
      title,
      description,
      ...(settings?.seo.ogImageUrl
        ? { images: [{ url: settings.seo.ogImageUrl }] }
        : {}),
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
    },
    ...(settings?.branding.faviconUrl
      ? { icons: { icon: settings.branding.faviconUrl } }
      : {}),
    robots: { index: true, follow: true },
  };
}

export const viewport: Viewport = {
  themeColor: "#16130e",
  width: "device-width",
  initialScale: 1,
  // Required for env(safe-area-inset-*) to resolve on notched devices.
  viewportFit: "cover",
};

export default async function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const settings = await fetchStoreSettings();
  // The storefront talks to the API from the browser in API mode —
  // warm the connection before the first client request needs it.
  if (apiMode && API_URL) {
    preconnect(API_URL);
    prefetchDNS(API_URL);
  }
  return (
    <html lang="en" className={`${fraunces.variable} ${manrope.variable}`}>
      <body className="min-h-dvh bg-ivory font-sans text-ink antialiased">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:block focus:bg-ink focus:px-4 focus:py-3 focus:text-center focus:text-sm focus:font-semibold focus:text-ivory"
        >
          Skip to content
        </a>
        <JsonLd data={storefrontGraphJsonLd(settings)} />
        <ScrollManager />
        <StorefrontChrome
          checkoutFallback={
            <CheckoutHeader storeName={settings?.storeName} />
          }
        >
          <Header settings={settings} />
        </StorefrontChrome>
        <main id="main-content" tabIndex={-1} className="min-h-[60dvh]">
          {children}
        </main>
        <StorefrontChrome hideOnCheckout>
          <Footer settings={settings} />
          <MobileBottomNav />
          <CartDrawer />
          <SearchOverlay />
          <QuickView />
          <MobileMenu />
          <ScrollToTop />
        </StorefrontChrome>
        <Toaster position="bottom-right" richColors closeButton />
      </body>
    </html>
  );
}
