import type { MetadataRoute } from "next";
import { products } from "@/data/products";
import blogPosts from "@/data/cms/blog.json";
import pages from "@/data/cms/sayfalar.json";

const baseUrl = "https://drmaxx.com.tr";

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  const staticRoutes = ["", "/urunler", "/blog", "/iletisim", "/orijinallik-sorgulama"];

  return [
    ...staticRoutes.map((route) => ({
      url: `${baseUrl}${route}`,
      lastModified: now,
      changeFrequency: "weekly" as const,
      priority: route === "" ? 1 : 0.8,
    })),
    ...pages
      .filter((page) => page.status === "Yayında")
      .map((page) => ({
        url: `${baseUrl}${page.slug}`,
        lastModified: page.updated ? new Date(page.updated) : now,
        changeFrequency: "monthly" as const,
        priority: 0.6,
      })),
    ...products.map((product) => ({
      url: `${baseUrl}/urunler/${product.slug}`,
      lastModified: now,
      changeFrequency: "weekly" as const,
      priority: 0.9,
    })),
    ...blogPosts
      .filter((post) => post.status === "Yayında")
      .map((post) => ({
        url: `${baseUrl}/blog/${post.slug}`,
        lastModified: post.date ? new Date(post.date) : now,
        changeFrequency: "monthly" as const,
        priority: 0.5,
      })),
  ];
}
