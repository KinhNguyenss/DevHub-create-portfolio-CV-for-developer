/**
 * Public origin of the web app, used for absolute URLs (sitemap, robots, Open Graph).
 * SITE_URL wins; on Vercel the production domain is provided automatically;
 * otherwise the local dev server.
 */
export function siteUrl(): string {
  const explicit = process.env.SITE_URL?.trim();
  if (explicit) return explicit.replace(/\/+$/, "");
  const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim();
  if (vercel) return `https://${vercel.replace(/\/+$/, "")}`;
  return "http://localhost:3000";
}
