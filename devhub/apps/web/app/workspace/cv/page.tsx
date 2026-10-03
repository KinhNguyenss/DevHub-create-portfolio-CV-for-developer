"use client";

import Link from "next/link";
import { Card, ComingSoon, PageHeader } from "@/components/workspace/page-header";
import { useOnboardingDraft } from "@/lib/onboarding-draft";

export default function CvPage() {
  const [draft] = useOnboardingDraft();
  const contact = [draft.email, draft.location, draft.linkedin].filter(Boolean);

  return (
    <div className="w-full max-w-[1240px] mx-auto p-8 space-y-8">
      <PageHeader
        title="Quản lý CV / Resume"
        description="CV một cột chuẩn ATS, tạo từ cùng dữ liệu với Portfolio của bạn."
        actions={
          <button type="button" disabled className="flex items-center gap-2 px-4 py-2 rounded-lg bg-surface-container text-on-surface text-sm font-medium border border-surface-variant opacity-60 cursor-not-allowed">
            Xuất PDF <ComingSoon />
          </button>
        }
      />

      <Card title="Xem trước">
        <article className="mx-auto max-w-2xl bg-white text-zinc-900 rounded-lg shadow-xl p-10 space-y-6">
          <header className="space-y-1 border-b border-zinc-200 pb-4">
            <h2 className="text-2xl font-bold">{draft.fullName || "Họ và tên"}</h2>
            <p className="text-sm text-zinc-600">{draft.title || "Chức danh nghề nghiệp"}</p>
            {contact.length > 0 && <p className="text-xs text-zinc-500">{contact.join(" · ")}</p>}
          </header>
          <section className="space-y-2">
            <h3 className="text-xs font-semibold uppercase tracking-widest text-zinc-500">Tóm tắt</h3>
            <p className="text-sm leading-relaxed whitespace-pre-line">
              {draft.bio || "Phần giới thiệu bản thân sẽ hiển thị ở đây."}
            </p>
          </section>
          <section className="space-y-2">
            <h3 className="text-xs font-semibold uppercase tracking-widest text-zinc-500">Dự án</h3>
            <p className="text-sm text-zinc-500">Dự án sẽ được thêm sau khi bạn kết nối GitHub.</p>
          </section>
        </article>
        {!draft.fullName && (
          <p className="text-sm text-on-surface-variant text-center">
            CV đang trống. <Link href="/onboarding/profile" className="text-primary hover:underline">Hoàn thiện hồ sơ</Link> để điền nội dung.
          </p>
        )}
      </Card>
    </div>
  );
}
