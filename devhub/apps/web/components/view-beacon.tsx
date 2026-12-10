"use client";

import { useEffect } from "react";
import { apiRequest } from "@/lib/api";
import { authRequest, ensureSession } from "@/lib/session";

/**
 * FR-PUB-05: reports one view per browser per day. The public page is cached
 * (ISR), so views are counted from the browser. A signed-in owner sends their
 * token so the API can skip their own visits. Failures are ignored.
 */
export function ViewBeacon({ slug }: { slug: string }) {
  useEffect(() => {
    const key = `devhub:viewed:${slug}`;
    const today = new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Ho_Chi_Minh" });
    try {
      if (localStorage.getItem(key) === today) return;
      localStorage.setItem(key, today);
    } catch {
      // Storage blocked: still count, just without the per-day limit.
    }
    const path = `/public/portfolios/${encodeURIComponent(slug)}/views`;
    const body = { referrer: document.referrer.slice(0, 2000) || undefined };
    void (async () => {
      const signedIn = await ensureSession().catch(() => false);
      await (signedIn ? authRequest<void>(path, { method: "POST", body }) : apiRequest<void>(path, { method: "POST", body }));
    })().catch(() => undefined);
  }, [slug]);
  return null;
}
