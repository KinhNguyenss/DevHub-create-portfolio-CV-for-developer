import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Không tìm thấy trang · DevHub" };

/** Shown for unknown URLs and whenever a page calls notFound() (unpublished portfolio, revoked link…). */
export default function NotFound() {
  return (
    <main className="flex-1 flex flex-col items-center justify-center gap-6 px-6 py-24 text-center bg-background text-on-surface">
      <p className="font-mono text-sm text-primary">404</p>
      <h1 className="text-3xl font-bold tracking-tight">Không tìm thấy trang</h1>
      <p className="max-w-md text-sm text-on-surface-variant">
        Trang bạn tìm không tồn tại, đã bị gỡ hoặc link chia sẻ đã bị thu hồi. Hãy kiểm tra lại địa chỉ.
      </p>
      <div className="flex flex-wrap items-center justify-center gap-3">
        <Link href="/" className="px-4 py-2 rounded-lg bg-primary text-on-primary text-sm font-medium hover:bg-primary-fixed">
          Về trang chủ
        </Link>
        <Link href="/workspace" className="px-4 py-2 rounded-lg bg-surface-container-high text-on-surface text-sm font-medium hover:bg-surface-container-highest">
          Mở Workspace
        </Link>
      </div>
    </main>
  );
}
