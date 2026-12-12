import Link from "next/link";
import type { ReactNode } from "react";

// Shared shell for /login and /register: header, branding column and a card slot
// for the form. The (auth) folder is a route group, so it does not appear in URLs.
export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="bg-background text-on-surface min-h-screen flex flex-col selection:bg-primary selection:text-on-primary">
      <header className="w-full py-6 px-6 md:px-12 flex items-center justify-between">
        <Link href="/" aria-label="DevHub — Trang chủ" className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-surface-container-high flex items-center justify-center text-primary">
            <span className="font-bold">D</span>
          </div>
          <span className="text-xl font-semibold text-on-surface tracking-tight">DevHub</span>
        </Link>
        <Link href="/" className="text-sm text-on-surface-variant hover:text-on-surface transition-colors">
          ← Về trang chủ
        </Link>
      </header>

      <main className="flex-1 flex items-center justify-center w-full px-4 md:px-12">
        <div className="w-full max-w-[1280px] mx-auto py-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-0 overflow-hidden rounded-xl bg-surface-container-lowest shadow-2xl">
            <section className="hidden lg:flex lg:col-span-5 relative flex-col justify-between p-10 lg:p-14 bg-surface-container-low overflow-hidden">
              <div className="absolute inset-0 pointer-events-none opacity-20 bg-[radial-gradient(#6366f1_1px,transparent_1px)] [background-size:20px_20px]" />
              <div className="absolute -top-24 -left-24 w-96 h-96 bg-primary/10 rounded-full blur-3xl pointer-events-none" />
              <div className="absolute bottom-10 right-0 w-80 h-80 bg-secondary/10 rounded-full blur-3xl pointer-events-none" />

              <div className="relative z-10">
                <h1 className="text-4xl font-semibold text-on-surface mb-4 leading-tight tracking-tight">
                  Xây dựng Portfolio giúp bạn luôn nổi bật.
                </h1>
                <p className="text-base text-on-surface-variant max-w-md mb-8 leading-relaxed">
                  Kết nối GitHub, trưng bày các dự án tốt nhất và tạo Portfolio &amp; CV chuẩn ATS chỉ trong vài phút.
                </p>
                <ul className="space-y-3 text-sm text-on-surface-variant">
                  <li className="flex items-center gap-2"><span className="text-secondary">✓</span> Nhập dự án tự động từ GitHub</li>
                  <li className="flex items-center gap-2"><span className="text-secondary">✓</span> AI gợi ý mô tả dự án, bạn duyệt trước khi lưu</li>
                  <li className="flex items-center gap-2"><span className="text-secondary">✓</span> Miễn phí hoàn toàn, mọi mẫu giao diện đều dùng được</li>
                </ul>
              </div>
            </section>

            <div className="col-span-1 lg:col-span-7 flex flex-col items-center justify-center p-6 lg:p-12">
              <div className="w-full max-w-[480px] bg-surface-container-low rounded-xl p-8 lg:p-10 shadow-2xl space-y-8">
                {children}
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
