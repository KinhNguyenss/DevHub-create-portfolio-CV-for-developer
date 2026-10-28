"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { refreshSession, safeNext, useSession } from "@/lib/session";

// GitHub sign-in lands here after the API has set the refresh cookie; exchange
// it for an access token, then continue to the workspace.
export default function AuthCallbackPage() {
  const router = useRouter();
  const { status } = useSession();

  useEffect(() => {
    const next = safeNext(new URLSearchParams(window.location.search).get("next"));
    refreshSession().then((ok) => ok && router.replace(next));
  }, [router]);

  const failed = status === "anonymous" || status === "offline";
  return (
    <main className="min-h-screen flex items-center justify-center bg-background text-on-surface">
      <div className="text-center space-y-3">
        <p className="text-sm text-on-surface-variant">{failed ? "Không hoàn tất được đăng nhập." : "Đang hoàn tất đăng nhập…"}</p>
        {failed && (
          <Link href="/login" className="text-sm text-primary font-semibold hover:underline">
            Thử đăng nhập lại
          </Link>
        )}
      </div>
    </main>
  );
}
