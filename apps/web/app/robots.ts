import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: [
        "/account",
        "/checkout",
        "/cart",
        "/order-confirmation",
        "/login",
        "/register",
        "/forgot-password",
        "/api",
      ],
    },
    sitemap: "https://velora.fabwaseem.com/sitemap.xml",
  };
}
