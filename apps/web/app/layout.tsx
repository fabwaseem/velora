import type { Metadata, Viewport } from "next";
import { Fraunces, Manrope } from "next/font/google";
import "./globals.css";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { CartDrawer } from "@/components/layout/CartDrawer";
import { SearchOverlay } from "@/components/layout/SearchOverlay";
import { MobileMenu } from "@/components/layout/MobileMenu";
import { ScrollToTop } from "@/components/layout/ScrollToTop";
import { Toaster } from "@/components/ui/sonner";

const fraunces = Fraunces({
  subsets: ["latin"],
  variable: "--font-display",
  axes: ["opsz"],
  weight: ["400", "500", "600", "700"],
  style: ["normal", "italic"],
  display: "swap",
});

const manrope = Manrope({
  subsets: ["latin"],
  variable: "--font-sans",
  weight: ["400", "500", "600", "700", "800"],
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL("https://velora.example.com"),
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
        <Header />
        <main className="min-h-[60dvh]">{children}</main>
        <Footer />
        <CartDrawer />
        <SearchOverlay />
        <MobileMenu />
        <ScrollToTop />
        <Toaster position="bottom-right" richColors closeButton />
      </body>
    </html>
  );
}
