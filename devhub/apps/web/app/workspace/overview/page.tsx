"use client";

import Link from "next/link";
import { Card, ComingSoon, PageHeader } from "@/components/workspace/page-header";
import { useOnboardingDraft } from "@/lib/onboarding-draft";
import { useSession } from "@/lib/session";
import { findTemplate } from "@/lib/templates";

export default function OverviewPage() {
  const [draft] = useOnboardingDraft();
  const { user } = useSession();
  const firstName = (user?.fullName ?? draft.fullName).trim().split(/\s+/).pop() || "bạn";

  // Progress is derived from what the user has actually filled in.
  const steps = [
    { label: "Hoàn thiện hồ sơ (họ tên, chức danh, giới thiệu)", done: Boolean(draft.fullName && draft.title && draft.bio), href: "/onboarding/profile" },
    { label: "Chọn mẫu giao diện", done: Boolean(draft.templateId), href: "/workspace/templates" },
    { label: "Kết nối GitHub và nhập dự án", done: false, href: "/onboarding/github", soon: true },
    { label: "Xuất bản Portfolio", done: false, href: "/workspace/portfolio", soon: true },
  ];
  const doneCount = steps.filter((s) => s.done).length;
  const percent = Math.round((doneCount / steps.length) * 100);

  return (
    <div className="w-full max-w-[1240px] mx-auto p-8 space-y-8">
      <PageHeader title={`Xin chào, ${firstName}!`} description="Đây là tình trạng Portfolio và CV của bạn." />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Stat label="Tiến độ thiết lập" value={`${percent}%`} accent="text-primary" />
        <Stat label="Mẫu giao diện" value={findTemplate(draft.templateId).name} accent="text-secondary" />
        <Stat label="Trạng thái" value="Bản nháp" accent="text-on-surface" />
      </div>

      <Card title="Các bước tiếp theo">
        <div className="w-full h-1.5 rounded-full bg-surface-container overflow-hidden" aria-hidden="true">
          <div className="h-full bg-gradient-to-r from-primary to-secondary rounded-full transition-all" style={{ width: `${percent}%` }} />
        </div>
        <ul className="divide-y divide-surface-container">
          {steps.map((s) => (
            <li key={s.label} className="flex items-center justify-between gap-4 py-3">
              <span className={`flex items-center gap-3 text-sm ${s.done ? "text-on-surface-variant line-through" : "text-on-surface"}`}>
                <span className={s.done ? "text-secondary" : "text-outline"}>{s.done ? "✓" : "○"}</span>
                {s.label}
              </span>
              {s.soon ? (
                <ComingSoon />
              ) : (
                <Link href={s.href} className="text-sm text-primary hover:underline shrink-0">
                  {s.done ? "Chỉnh sửa" : "Làm ngay"} →
                </Link>
              )}
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}

function Stat({ label, value, accent }: { label: string; value: string; accent: string }) {
  return (
    <div className="p-5 rounded-xl bg-surface-container-lowest border border-surface-container shadow-sm">
      <div className="text-on-surface-variant text-sm mb-2">{label}</div>
      <div className={`text-2xl font-bold truncate ${accent}`}>{value}</div>
    </div>
  );
}
