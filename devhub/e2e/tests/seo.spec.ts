import { expect, test } from '@playwright/test';

// Crawlers get a robots.txt that keeps private areas out of search results,
// and a sitemap with only the fixed public pages (no list of user portfolios).
test('robots.txt blocks private areas and points to the sitemap', async ({ request }) => {
  const res = await request.get('/robots.txt');
  expect(res.status()).toBe(200);
  const body = await res.text();
  for (const path of ['/workspace/', '/onboarding/', '/api/']) expect(body).toContain(`Disallow: ${path}`);
  expect(body).toMatch(/Sitemap: https?:\/\/\S+\/sitemap\.xml/);
});

test('sitemap.xml lists the public pages only', async ({ request }) => {
  const res = await request.get('/sitemap.xml');
  expect(res.status()).toBe(200);
  const xml = await res.text();
  const urls = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]).pathname);
  expect(urls.sort()).toEqual(['/', '/login', '/register']);
});
