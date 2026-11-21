import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import type { ResolvedShareLink } from "@devhub/shared-types";
import { CvSheet } from "@/components/cv/cv-sheet";

// Short links are resolved on every visit: they count opens and can be revoked at once.
export const dynamic = "force-dynamic";

export const metadata: Metadata = { robots: { index: false, follow: false } };

const CODE = /^[a-zA-Z2-9]{7}$/;
const apiUrl = process.env.API_INTERNAL_URL ?? "http://localhost:4000";

async function resolve(code: string): Promise<ResolvedShareLink | null> {
  if (!CODE.test(code)) return null;
  const res = await fetch(`${apiUrl}/public/s/${code}`, { cache: "no-store" });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`short link: HTTP ${res.status}`);
  return (await res.json()) as ResolvedShareLink;
}

export default async function ShortLinkPage({ params }: { params: Promise<{ code: string }> }) {
  const link = await resolve((await params).code);
  if (!link) notFound();
  if (link.type === "portfolio") redirect(`/${link.slug}`);
  return (
    <main className="min-h-screen bg-zinc-200 py-10 px-4 flex flex-col items-center gap-4">
      <p className="text-sm text-zinc-600 print:hidden">{link.title} · chia sẻ qua DevHub</p>
      <div className="max-w-full overflow-x-auto">
        <CvSheet content={link.content} />
      </div>
    </main>
  );
}
