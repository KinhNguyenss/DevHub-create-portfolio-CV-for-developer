"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { ensureSession, refreshSession, useSession } from "@/lib/session";

// Client-side guard: the refresh cookie is scoped to /api/auth, so pages cannot
// see it on the server. Real authorization happens in the API on every request.
export function RequireAuth({ children }: { children: ReactNode }) {
  const { status } = useSession();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (status === "unknown") void ensureSession();
    if (status === "anonymous") router.replace(`/login?next=${encodeURIComponent(pathname)}`);
  }, [status, router, pathname]);

  if (status === "authenticated") return <>{children}</>;
  return (
    <div className="flex-1 flex items-center justify-center p-12 text-sm text-on-surface-variant">
      {status === "offline" ? (
        <div className="text-center space-y-3">
          <p>Không kết nối được máy chủ.</p>
          <button type="button" onClick={() => void refreshSession()} className="text-primary font-semibold hover:underline">
            Thử lại
          </button>
        </div>
      ) : (
        "Đang tải…"
      )}
    </div>
  );
}
