"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { CvSummaryDto, PortfolioSummaryDto } from "@devhub/shared-types";
import { Button, Notice } from "@/components/portfolio/fields";
import { PageHeader } from "@/components/workspace/page-header";
import { errorMessage } from "@/lib/api";
import { cvApi } from "@/lib/cv";
import { portfolioApi } from "@/lib/portfolio";

const fmt = (iso: string | null) => (iso ? new Date(iso).toLocaleString("vi-VN") : "Chưa xuất");

export default function CvListPage() {
  const router = useRouter();
  const [cvs, setCvs] = useState<CvSummaryDto[] | null>(null);
  const [portfolios, setPortfolios] = useState<PortfolioSummaryDto[] | null>(null);
  const [source, setSource] = useState("");
  const [title, setTitle] = useState("CV của tôi");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    cvApi.list().then(setCvs, (err: unknown) => setError(errorMessage(err)));
    portfolioApi.list().then(
      (list) => {
        setPortfolios(list);
        if (list[0]) setSource(list[0].id);
      },
      () => setPortfolios([]),
    );
  }, []);

  async function create() {
    setBusy(true);
    setError(null);
    try {
      const cv = await cvApi.create({ title: title.trim() || "CV của tôi", ...(source ? { portfolioId: source } : {}) });
      router.push(`/workspace/cv/${cv.id}`);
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
      setCvs(await cvApi.list());
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="w-full max-w-[1240px] mx-auto p-8 space-y-8">
      <PageHeader title="Quản lý CV / Resume" description="CV một cột chuẩn ATS. Mỗi phiên bản (VD: Backend, Fullstack) là một CV riêng, tải về PDF khổ A4." />
      {error && <Notice kind="error" onClose={() => setError(null)}>{error}</Notice>}

      <section className="p-6 rounded-xl bg-surface-container-low border border-surface-container space-y-4">
        <h2 className="text-lg font-semibold">Tạo CV mới</h2>
        <div className="flex flex-wrap items-end gap-3">
          <label className="space-y-1.5 text-xs text-on-surface-variant">
            <span className="block">Tên phiên bản</span>
            <input value={title} maxLength={150} onChange={(e) => setTitle(e.target.value)} className="rounded-lg bg-surface-container-lowest border border-surface-container-high px-3 py-2 text-sm text-on-surface w-64" />
          </label>
          <label className="space-y-1.5 text-xs text-on-surface-variant">
            <span className="block">Lấy dữ liệu từ</span>
            <select value={source} onChange={(e) => setSource(e.target.value)} className="rounded-lg bg-surface-container-lowest border border-surface-container-high px-3 py-2 text-sm text-on-surface w-64">
              {(portfolios ?? []).map((p) => (
                <option key={p.id} value={p.id}>Portfolio: {p.title}</option>
              ))}
              <option value="">CV trống</option>
            </select>
          </label>
          {/* Wait for the portfolio list so the CV is not created empty by accident. */}
          <Button variant="primary" onClick={() => void create()} disabled={busy || portfolios === null}>
            {busy ? "Đang tạo…" : "+ Tạo CV"}
          </Button>
        </div>
        {portfolios?.length === 0 && (
          <p className="text-xs text-on-surface-variant">
            Mẹo: <Link href="/workspace/portfolio" className="text-primary hover:underline">tạo portfolio</Link> trước để CV được điền sẵn dự án và kỹ năng.
          </p>
        )}
      </section>

      {!cvs && !error && <p className="text-sm text-on-surface-variant">Đang tải…</p>}
      {cvs && cvs.length > 0 && (
        <ul className="grid gap-4 md:grid-cols-2">
          {cvs.map((cv) => (
            <li key={cv.id} className="p-5 rounded-xl bg-surface-container-low border border-surface-container space-y-3">
              <Link href={`/workspace/cv/${cv.id}`} className="text-lg font-semibold hover:text-primary">{cv.title}</Link>
              <p className="text-xs text-on-surface-variant">
                Sửa lần cuối {fmt(cv.updatedAt)} · Xuất PDF: {fmt(cv.lastExportedAt)}
              </p>
              <div className="flex flex-wrap gap-2">
                <Link href={`/workspace/cv/${cv.id}`} className="px-3 py-1.5 rounded-lg text-sm font-medium bg-primary text-on-primary">Chỉnh sửa</Link>
                <Button onClick={() => void act(() => cvApi.duplicate(cv.id))} disabled={busy}>Nhân bản</Button>
                <Button variant="danger" disabled={busy} onClick={() => window.confirm(`Xóa “${cv.title}”?`) && void act(() => cvApi.remove(cv.id))}>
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
