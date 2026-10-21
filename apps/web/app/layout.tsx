import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { StorefrontChrome } from "@/components/layout/StorefrontChrome";
import { CartDrawer } from "@/components/layout/CartDrawer";
import { SearchOverlay } from "@/components/layout/SearchOverlay";
import { MobileMenu } from "@/components/layout/MobileMenu";
import { ScrollToTop } from "@/components/layout/ScrollToTop";
import { Toaster } from "@/components/ui/sonner";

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

export const metadata: Metadata = {
  metadataBase: new URL("https://velora.fabwaseem.com"),
  title: {
    default: "VELORA — Modern Heirlooms, Considered Fashion",
    template: "%s · VELORA",
  },
  description:
    "VELORA is a premium fashion house for women, men, accessories and footwear. Considered pieces, honest materials, timeless silhouettes.",
  openGraph: {
    type: "website",
    siteName: "VELORA",
    title: "VELORA — Modern Heirlooms, Considered Fashion",
    description:
      "Premium fashion for women, men, accessories and footwear. Considered pieces, honest materials, timeless silhouettes.",
  },
  twitter: {
    card: "summary_large_image",
    title: "VELORA — Modern Heirlooms, Considered Fashion",
    description:
      "Premium fashion for women, men, accessories and footwear. Considered pieces, honest materials, timeless silhouettes.",
  },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  themeColor: "#16130e",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${fraunces.variable} ${manrope.variable}`}>
      <body className="min-h-dvh bg-ivory font-sans text-ink antialiased">
        <StorefrontChrome>
          <Header />
        </StorefrontChrome>
        <main className="min-h-[60dvh]">{children}</main>
        <StorefrontChrome>
          <Footer />
          <CartDrawer />
          <SearchOverlay />
          <MobileMenu />
          <ScrollToTop />
        </StorefrontChrome>
        <Toaster position="bottom-right" richColors closeButton />
      </body>
    </html>
  );
}
