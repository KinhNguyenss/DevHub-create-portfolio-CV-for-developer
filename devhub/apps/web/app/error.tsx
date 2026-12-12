"use client";

import Link from "next/link";
import { useEffect } from "react";

/** Catches unexpected render errors so the user gets a way out instead of a blank screen. */
export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  // Server errors arrive as Error with a digest that matches the server logs; never show the message itself.
  const digest = error instanceof Error && "digest" in error && typeof error.digest === "string" ? error.digest : null;

  return (
    <main className="flex-1 flex flex-col items-center justify-center gap-6 px-6 py-24 text-center bg-background text-on-surface">
      <h1 className="text-3xl font-bold tracking-tight">Đã có lỗi xảy ra</h1>
      <p className="max-w-md text-sm text-on-surface-variant">
        Trang gặp sự cố ngoài ý muốn. Bạn có thể thử lại; nếu lỗi vẫn còn, hãy quay lại sau ít phút.
      </p>
      {digest && <p className="font-mono text-xs text-outline">Mã lỗi: {digest}</p>}
      <div className="flex flex-wrap items-center justify-center gap-3">
        <button type="button" onClick={() => retry()} className="px-4 py-2 rounded-lg bg-primary text-on-primary text-sm font-medium hover:bg-primary-fixed">
          Thử lại
        </button>
        <Link href="/" className="px-4 py-2 rounded-lg bg-surface-container-high text-on-surface text-sm font-medium hover:bg-surface-container-highest">
          Về trang chủ
        </Link>
      </div>
    </main>
  );
}
