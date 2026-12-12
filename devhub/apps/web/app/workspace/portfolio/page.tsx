"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { PortfolioSummaryDto } from "@devhub/shared-types";
import { Button, Notice } from "@/components/portfolio/fields";
import { PageHeader } from "@/components/workspace/page-header";
import { errorMessage } from "@/lib/api";
import { useOnboardingDraft } from "@/lib/onboarding-draft";
import { portfolioApi, publicUrl, STATUS_LABELS } from "@/lib/portfolio";
import { DEFAULT_TEMPLATE_ID, fetchTemplates, findTemplate } from "@/lib/templates";

export default function PortfolioListPage() {
  const router = useRouter();
  const [draft] = useOnboardingDraft();
  const [items, setItems] = useState<PortfolioSummaryDto[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    portfolioApi.list().then(setItems, (err: unknown) => setError(errorMessage(err)));
  }, []);

  async function create() {
    setBusy(true);
    setError(null);
    try {
      const templates = await fetchTemplates();
      const p = await portfolioApi.create({
        title: "Portfolio của tôi",
        // A template hidden by an admin after onboarding falls back to the default.
        template: templates.some((t) => t.id === draft.templateId) ? draft.templateId : DEFAULT_TEMPLATE_ID,
      });
      router.push(`/workspace/portfolio/${p.id}`);
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  }

  async function act(fn: () => Promise<unknown>) {
    setBusy(true);
    setError(null);
    try {
      await fn();
      setItems(await portfolioApi.list());
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="w-full max-w-[1240px] mx-auto p-8 space-y-8">
      <PageHeader
        title="Portfolio Web"
        description="Tạo, chỉnh sửa và xuất bản trang Portfolio công khai của bạn."
        actions={
          <Button variant="primary" onClick={() => void create()} disabled={busy}>
            + Tạo portfolio
          </Button>
        }
      />
      {error && <Notice kind="error" onClose={() => setError(null)}>{error}</Notice>}
      {!items && !error && <p className="text-sm text-on-surface-variant">Đang tải…</p>}
      {items?.length === 0 && (
        <div className="p-10 rounded-xl bg-surface-container-lowest border border-surface-container text-center space-y-4">
          <p className="text-lg font-semibold">Bạn chưa có portfolio nào</p>
          <p className="text-sm text-on-surface-variant max-w-md mx-auto">
            DevHub sẽ điền sẵn họ tên, dự án nổi bật và kỹ năng từ GitHub. Bạn chỉnh lại, nhờ AI viết phần giới thiệu, rồi xuất bản.
          </p>
          <Button variant="primary" onClick={() => void create()} disabled={busy}>
            {busy ? "Đang tạo…" : "Tạo portfolio đầu tiên"}
          </Button>
        </div>
      )}
      {items && items.length > 0 && (
        <ul className="grid gap-4 md:grid-cols-2">
          {items.map((p) => (
            <li key={p.id} className="p-5 rounded-xl bg-surface-container-low border border-surface-container space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <Link href={`/workspace/portfolio/${p.id}`} className="text-lg font-semibold hover:text-primary">{p.title}</Link>
                  <p className="text-xs font-mono text-on-surface-variant truncate">{publicUrl(p.slug)}</p>
                </div>
                <span className={`shrink-0 text-[11px] px-2 py-0.5 rounded-full ${p.status === "published" && p.isPublic ? "bg-green-500/15 text-green-300" : p.status === "hidden" ? "bg-error/15 text-error" : "bg-surface-container-highest text-on-surface-variant"}`}>
                  {p.status === "published" && !p.isPublic ? "Đã tắt công khai" : STATUS_LABELS[p.status]}
                </span>
              </div>
              <p className="text-xs text-on-surface-variant">
                Mẫu {findTemplate(p.theme.template).name}
                {p.publishedAt && ` · Xuất bản ${new Date(p.publishedAt).toLocaleString("vi-VN")}`}
                {p.hasUnpublishedChanges && " · Có thay đổi chưa xuất bản"}
              </p>
              <div className="flex flex-wrap gap-2">
                <Link href={`/workspace/portfolio/${p.id}`} className="px-3 py-1.5 rounded-lg text-sm font-medium bg-primary text-on-primary">Chỉnh sửa</Link>
                {p.publishedAt && p.isPublic && (
                  <a href={`/${p.slug}`} target="_blank" rel="noopener noreferrer" className="px-3 py-1.5 rounded-lg text-sm text-primary hover:underline">Xem trang ↗</a>
                )}
                <Button onClick={() => void act(() => portfolioApi.duplicate(p.id))} disabled={busy}>Nhân bản</Button>
                <Button
                  variant="danger"
                  disabled={busy}
                  onClick={() => window.confirm(`Xóa “${p.title}”? Trang công khai (nếu có) sẽ ngừng hoạt động.`) && void act(() => portfolioApi.remove(p.id))}
                >
                  Xóa
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
