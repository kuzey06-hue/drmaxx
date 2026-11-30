import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/admin/", "/api/"],
    },
    sitemap: "https://drmaxx.com.tr/sitemap.xml",
    host: "https://drmaxx.com.tr",
  };
}
