"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { CvSummaryDto, PortfolioSummaryDto } from "@devhub/shared-types";
import { Notice } from "@/components/portfolio/fields";
import { Card, PageHeader } from "@/components/workspace/page-header";
import { errorMessage } from "@/lib/api";
import { cvApi } from "@/lib/cv";
import { portfolioApi, STATUS_LABELS } from "@/lib/portfolio";
import { useSession } from "@/lib/session";

interface Data {
  portfolios: PortfolioSummaryDto[];
  cvs: CvSummaryDto[];
}

export default function OverviewPage() {
  const { user } = useSession();
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([portfolioApi.list(), cvApi.list()]).then(
      ([portfolios, cvs]) => setData({ portfolios, cvs }),
      (err: unknown) => setError(errorMessage(err)),
    );
  }, []);

  const firstName = (user?.fullName ?? "").trim().split(/\s+/).pop() || "bạn";
  const portfolios = data?.portfolios ?? [];
  const cvs = data?.cvs ?? [];
  const published = portfolios.filter((p) => p.status === "published");
  const main = published[0] ?? portfolios[0];

  // Progress is derived from real server state, not from local drafts.
  const steps = [
    { label: "Kết nối GitHub và nhập dự án", done: Boolean(user?.githubLogin), href: user?.githubLogin ? "/workspace/projects" : "/onboarding/github" },
    { label: "Tạo Portfolio", done: portfolios.length > 0, href: "/workspace/portfolio" },
    { label: "Xuất bản Portfolio", done: published.length > 0, href: main ? `/workspace/portfolio/${main.id}` : "/workspace/portfolio" },
    { label: "Tạo CV và xuất PDF", done: cvs.some((c) => c.lastExportedAt), href: "/workspace/cv" },
  ];
  const doneCount = steps.filter((s) => s.done).length;
  const percent = Math.round((doneCount / steps.length) * 100);

  return (
    <div className="w-full max-w-[1240px] mx-auto p-8 space-y-8">
      <PageHeader title={`Xin chào, ${firstName}!`} description="Đây là tình trạng Portfolio và CV của bạn." />

      {error && <Notice kind="error">{error}</Notice>}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Stat label="Tiến độ thiết lập" value={data ? `${percent}%` : "…"} accent="text-primary" />
        <Stat label="Portfolio" value={data ? `${portfolios.length} (${published.length} đã xuất bản)` : "…"} accent="text-secondary" />
        <Stat label="CV" value={data ? String(cvs.length) : "…"} accent="text-on-surface" />
      </div>

      {main && (
        <Card title="Portfolio chính">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="text-sm font-medium text-on-surface">{main.title}</div>
              <div className="text-xs text-on-surface-variant">
                {STATUS_LABELS[main.status]}
                {main.hasUnpublishedChanges && main.status === "published" ? " · có thay đổi chưa xuất bản" : ""}
              </div>
            </div>
            <div className="flex gap-4 text-sm">
              {main.status === "published" && (
                <a href={`/${main.slug}`} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">Xem trang công khai ↗</a>
              )}
              <Link href={`/workspace/portfolio/${main.id}`} className="text-primary hover:underline">Chỉnh sửa →</Link>
            </div>
          </div>
        </Card>
      )}

      <Card title="Các bước tiếp theo">
        <div className="w-full h-1.5 rounded-full bg-surface-container overflow-hidden" aria-hidden="true">
          <div className="h-full bg-gradient-to-r from-primary to-secondary rounded-full transition-all" style={{ width: `${data ? percent : 0}%` }} />
        </div>
        <ul className="divide-y divide-surface-container">
          {steps.map((s) => (
            <li key={s.label} className="flex items-center justify-between gap-4 py-3">
              <span className={`flex items-center gap-3 text-sm ${s.done ? "text-on-surface-variant line-through" : "text-on-surface"}`}>
                <span className={s.done ? "text-secondary" : "text-outline"}>{s.done ? "✓" : "○"}</span>
                {s.label}
              </span>
              <Link href={s.href} className="text-sm text-primary hover:underline shrink-0">
                {s.done ? "Xem" : "Làm ngay"} →
              </Link>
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
