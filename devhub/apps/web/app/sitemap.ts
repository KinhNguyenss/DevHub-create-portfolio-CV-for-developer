import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/site";

/**
 * Only the fixed public pages. Published portfolios are deliberately not listed:
 * a full list would let anyone enumerate every user, and owners share their own
 * link (/{slug} or /s/{code}) when they want to be found.
 */
export default function sitemap(): MetadataRoute.Sitemap {
  const base = siteUrl();
  const lastModified = new Date();
  const pages: Array<{ path: string; priority: number }> = [
    { path: "/", priority: 1 },
    { path: "/register", priority: 0.8 },
    { path: "/login", priority: 0.5 },
  ];
  return pages.map(({ path, priority }) => ({
    url: `${base}${path === "/" ? "" : path}`,
    lastModified,
    changeFrequency: "monthly",
    priority,
  }));
}
