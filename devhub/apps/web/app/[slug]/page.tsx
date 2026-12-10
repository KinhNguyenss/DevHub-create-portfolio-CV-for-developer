import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { PublicPortfolio, SectionContent } from "@devhub/shared-types";
import { PublicPortfolioView } from "@/components/public-portfolio";
import { ViewBeacon } from "@/components/view-beacon";

// ISR: pages are cached and rebuilt at most every 60 s; the API also calls
// /api/revalidate on publish so changes show up at once (FR-PUB-01).
export const revalidate = 60;

/** Nothing is prerendered at build time; each slug is rendered on first visit, then cached. */
export function generateStaticParams(): Array<{ slug: string }> {
  return [];
}

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const apiUrl = process.env.API_INTERNAL_URL ?? "http://localhost:4000";

async function load(raw: string): Promise<PublicPortfolio | null> {
  const slug = decodeURIComponent(raw).toLowerCase();
  if (slug.length > 100 || !SLUG.test(slug)) return null;
  const res = await fetch(`${apiUrl}/public/portfolios/${slug}`, { next: { revalidate } });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`public portfolio: HTTP ${res.status}`);
  return (await res.json()) as PublicPortfolio;
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const data = await load((await params).slug);
  if (!data) return { title: "Không tìm thấy | DevHub", robots: { index: false } };
  const about = data.sections.find((s) => s.type === "about")?.content as SectionContent<"about"> | undefined;
  const name = about?.fullName || data.title;
  const description = (about?.headline || about?.bio || `Portfolio của ${name}`).slice(0, 160);
  return { title: `${name} | DevHub`, description, openGraph: { title: name, description, type: "profile" } };
}

export default async function PublicPortfolioPage({ params }: { params: Promise<{ slug: string }> }) {
  const data = await load((await params).slug);
  if (!data) notFound();
  return (
    <>
      <PublicPortfolioView data={data} />
      <ViewBeacon slug={data.slug} />
    </>
  );
}
