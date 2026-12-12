import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/site";

/** Public pages are indexable; signed-in areas, auth flows and the API proxy are not. */
export default function robots(): MetadataRoute.Robots {
  const base = siteUrl();
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/workspace/", "/onboarding/", "/auth/", "/api/", "/forgot-password", "/reset-password", "/verify-email"],
    },
    sitemap: `${base}/sitemap.xml`,
    host: base,
  };
}
