import { createHash, timingSafeEqual } from "node:crypto";
import { revalidatePath } from "next/cache";

// Called by the API after publish / visibility / slug changes so /{slug} updates
// right away (FR-PUB-01). This file route wins over the /api/* proxy rewrite.

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function sameSecret(given: string | null): boolean {
  const expected = process.env.REVALIDATE_SECRET;
  if (!expected || !given) return false;
  // Compare fixed-length digests so the check does not leak the secret's length.
  const a = createHash("sha256").update(given).digest();
  const b = createHash("sha256").update(expected).digest();
  return timingSafeEqual(a, b);
}

export async function POST(req: Request): Promise<Response> {
  if (!sameSecret(req.headers.get("x-revalidate-secret"))) return Response.json({ message: "Unauthorized" }, { status: 401 });
  const body: unknown = await req.json().catch(() => null);
  const slugs = typeof body === "object" && body !== null && "slugs" in body && Array.isArray(body.slugs) ? body.slugs : [];
  const valid = slugs.filter((s): s is string => typeof s === "string" && s.length <= 100 && SLUG.test(s)).slice(0, 10);
  if (valid.length === 0) return Response.json({ message: "No valid slug" }, { status: 400 });
  for (const slug of valid) revalidatePath(`/${slug}`);
  return Response.json({ revalidated: valid });
}
