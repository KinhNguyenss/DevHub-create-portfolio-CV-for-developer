"use client";

import Link from "next/link";
import { use, useCallback, useEffect, useMemo, useState } from "react";
import { normalizeSlug, type PortfolioDto, type PortfolioSectionDto, type SectionType, type ThemeConfig } from "@devhub/shared-types";
import { Button, Notice, TextInput } from "@/components/portfolio/fields";
import { SectionEditor } from "@/components/portfolio/section-editors";
import { SharePanel } from "@/components/share-panel";
import { ViewStats } from "@/components/portfolio/view-stats";
import { DraftPreview } from "@/components/portfolio/draft-preview";
import { ResumeImport } from "@/components/portfolio/resume-import";
import { ApiError, errorMessage } from "@/lib/api";
import { portfolioApi, publicUrl, SECTION_LABELS, STATUS_LABELS } from "@/lib/portfolio";
import { findTemplate } from "@/lib/templates";
import { useTemplates } from "@/lib/use-templates";
import { useSectionAutosave, useUnsavedWarning, type SaveState } from "@/lib/use-autosave";

const SAVE_LABEL: Record<SaveState, string> = {
  saved: "Đã lưu",
  dirty: "Chưa lưu…",
  saving: "Đang lưu…",
  conflict: "Xung đột",
  error: "Lỗi lưu",
};

export default function PortfolioEditorPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [portfolio, setPortfolio] = useState<PortfolioDto | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ kind: "ok" | "error" | "info"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [states, setStates] = useState<Partial<Record<SectionType, SaveState>>>({});
  const [reloadKey, setReloadKey] = useState(0);

  const load = useCallback(async () => {
    try {
      setPortfolio(await portfolioApi.get(id));
      setLoadError(null);
    } catch (err) {
      setLoadError(errorMessage(err));
    }
  }, [id]);

  useEffect(() => {
    let active = true;
    portfolioApi.get(id).then(
      (data) => active && setPortfolio(data),
      (err: unknown) => active && setLoadError(errorMessage(err)),
    );
    return () => {
      active = false;
    };
  }, [id]);

  const dirty = Object.values(states).some((s) => s && s !== "saved");
  useUnsavedWarning(dirty);

  const onSectionState = useCallback((type: SectionType, s: SaveState) => setStates((prev) => (prev[type] === s ? prev : { ...prev, [type]: s })), []);
  const markEdited = useCallback(() => setPortfolio((p) => (p && p.publishedAt ? { ...p, hasUnpublishedChanges: true } : p)), []);

  if (loadError) return <Shell><Notice kind="error">{loadError}</Notice><Link href="/workspace/portfolio" className="text-sm text-primary">← Danh sách portfolio</Link></Shell>;
  if (!portfolio) return <Shell><p className="text-sm text-on-surface-variant">Đang tải…</p></Shell>;

  const p = portfolio;
  const anyConflict = Object.values(states).includes("conflict");

  async function run(action: () => Promise<PortfolioDto>, ok: string) {
    setBusy(true);
    setNotice(null);
    try {
      setPortfolio(await action());
      setNotice({ kind: "ok", text: ok });
    } catch (err) {
      setNotice({ kind: "error", text: errorMessage(err) });
      if (err instanceof ApiError && err.status === 409) void load();
    } finally {
      setBusy(false);
    }
  }

  async function publish() {
    if (dirty) {
      setNotice({ kind: "info", text: "Đang lưu các thay đổi cuối cùng, vui lòng bấm lại sau giây lát." });
      return;
    }
    await run(() => portfolioApi.publish(p.id), "Đã xuất bản. Trang công khai sẽ cập nhật trong vài giây.");
  }

  async function move(type: SectionType, d: -1 | 1) {
    const order = p.sections.map((s) => s.type);
    const i = order.indexOf(type);
    [order[i], order[i + d]] = [order[i + d]!, order[i]!];
    setPortfolio({ ...p, sections: order.map((t, orderIndex) => ({ ...p.sections.find((s) => s.type === t)!, orderIndex })) });
    try {
      setPortfolio(await portfolioApi.reorder(p.id, order));
    } catch (err) {
      setNotice({ kind: "error", text: errorMessage(err) });
      void load();
    }
  }

  return (
    <Shell>
      <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
        <div className="space-y-1">
          <Link href="/workspace/portfolio" className="text-xs text-on-surface-variant hover:text-primary">← Tất cả portfolio</Link>
          <h1 className="text-2xl font-bold tracking-tight">{p.title}</h1>
          <p className="text-sm text-on-surface-variant">
            {STATUS_LABELS[p.status]}
            {p.status === "published" && (p.isPublic ? " · Công khai" : " · Đang ẩn")}
            {p.hasUnpublishedChanges && " · Có thay đổi chưa xuất bản"}
            {" · "}
            <span aria-live="polite">{dirty ? SAVE_LABEL[Object.values(states).find((s) => s && s !== "saved")!] : "Đã lưu mọi thay đổi"}</span>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <ResumeImport
            portfolioId={p.id}
            disabled={dirty || busy}
            onApplied={(fresh) => {
              setPortfolio(fresh);
              setStates({});
              setReloadKey((k) => k + 1);
              setNotice({ kind: "ok", text: "Đã nhập dữ liệu từ CV. Hãy kiểm tra lại từng mục." });
            }}
          />
          <DraftPreview portfolioId={p.id} />
          {p.publishedAt && p.isPublic && (
            <a href={`/${p.slug}`} target="_blank" rel="noopener noreferrer" className="text-sm text-primary hover:underline px-2">
              Xem trang ↗
            </a>
          )}
          {p.publishedAt && p.status !== "hidden" && (
            <Button onClick={() => void run(() => portfolioApi.setPublic(p.id, !p.isPublic), p.isPublic ? "Đã ẩn trang công khai." : "Trang đã công khai trở lại.")} disabled={busy}>
              {p.isPublic ? "Tắt công khai" : "Bật công khai"}
            </Button>
          )}
          <Button variant="primary" onClick={() => void publish()} disabled={busy || p.status === "hidden" || anyConflict}>
            {busy ? "Đang xử lý…" : p.publishedAt ? "Xuất bản cập nhật" : "Xuất bản"}
          </Button>
        </div>
      </div>

      {p.status === "hidden" && (
        <Notice kind="error">
          Portfolio đang bị quản trị viên ẩn nên không thể công khai.{p.hiddenReason ? ` Lý do: ${p.hiddenReason}` : ""} Hãy sửa nội dung và liên hệ hỗ trợ để được xem xét lại.
        </Notice>
      )}
      {notice && <Notice kind={notice.kind} onClose={() => setNotice(null)}>{notice.text}</Notice>}
      {anyConflict && (
        <Notice kind="error">
          Portfolio đã được sửa ở tab hoặc thiết bị khác. Bản của bạn vẫn được giữ tạm trên trình duyệt.{" "}
          <button type="button" className="underline" onClick={() => (setStates({}), setReloadKey((k) => k + 1), void load())}>Tải bản mới nhất</button>
        </Notice>
      )}

      <Settings portfolio={p} onChange={setPortfolio} onNotice={setNotice} />
      <SharePanel target={{ portfolioId: p.id }} note="Link rút gọn dẫn tới trang công khai, chỉ mở được khi portfolio đang công khai." />
      {p.publishedAt && <ViewStats portfolioId={p.id} />}

      <div className="space-y-4" key={reloadKey}>
        {p.sections.map((s, i) => (
          <SectionCard
            key={s.type}
            portfolioId={p.id}
            section={s}
            first={i === 0}
            last={i === p.sections.length - 1}
            onMove={(d) => void move(s.type, d)}
            onState={onSectionState}
            onSaved={markEdited}
          />
        ))}
      </div>
    </Shell>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return <div className="w-full max-w-[1000px] mx-auto p-8 space-y-6">{children}</div>;
}

function SectionCard({
  portfolioId,
  section,
  first,
  last,
  onMove,
  onState,
  onSaved,
}: {
  portfolioId: string;
  section: PortfolioSectionDto;
  first: boolean;
  last: boolean;
  onMove: (d: -1 | 1) => void;
  onState: (type: SectionType, s: SaveState) => void;
  onSaved: () => void;
}) {
  const auto = useSectionAutosave(portfolioId, section, onSaved);
  useEffect(() => onState(section.type, auto.state), [auto.state, onState, section.type]);
  return (
    <section aria-labelledby={`h-${section.type}`} className="rounded-xl bg-surface-container-low border border-surface-container p-5 space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h2 id={`h-${section.type}`} className="text-lg font-semibold">{SECTION_LABELS[section.type]}</h2>
        <div className="flex items-center gap-1">
          <span className={`text-xs mr-2 ${auto.state === "saved" ? "text-on-surface-variant" : auto.state === "conflict" || auto.state === "error" ? "text-error" : "text-primary"}`}>
            {SAVE_LABEL[auto.state]}
          </span>
          <Button variant="ghost" disabled={first} onClick={() => onMove(-1)} title="Đưa mục lên">↑</Button>
          <Button variant="ghost" disabled={last} onClick={() => onMove(1)} title="Đưa mục xuống">↓</Button>
        </div>
      </div>
      {auto.backup && (
        <Notice kind="info">
          Có thay đổi chưa đồng bộ từ lần trước.{" "}
          <button type="button" className="underline" onClick={auto.restoreBackup}>Khôi phục</button>{" · "}
          <button type="button" className="underline" onClick={auto.dismissBackup}>Bỏ</button>
        </Notice>
      )}
      {auto.state === "error" && auto.error && (
        <Notice kind="error">
          {auto.error} <button type="button" className="underline" onClick={() => void auto.flush()}>Thử lại</button>
        </Notice>
      )}
      <SectionEditor type={section.type} portfolioId={portfolioId} value={auto.content as never} onChange={auto.update as never} />
    </section>
  );
}

function Settings({ portfolio: p, onChange, onNotice }: { portfolio: PortfolioDto; onChange: (p: PortfolioDto) => void; onNotice: (n: { kind: "ok" | "error" | "info"; text: string } | null) => void }) {
  const [title, setTitle] = useState(p.title);
  const [slug, setSlug] = useState(p.slug);
  const [accent, setAccent] = useState(p.theme.accent);
  // Active templates, plus the current one even if an admin has since hidden it.
  const templates = useTemplates();
  const templateOptions = templates.some((t) => t.id === p.theme.template) ? templates : [...templates, findTemplate(p.theme.template)];
  const [checked, setChecked] = useState<{ slug: string; ok: boolean; text: string; suggestion?: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const normalized = useMemo(() => normalizeSlug(slug), [slug]);
  // A result only counts for the slug it was checked for.
  const slugInfo = checked && checked.slug === normalized && normalized !== p.slug ? checked : null;

  useEffect(() => {
    if (!normalized || normalized === p.slug) return;
    const t = setTimeout(() => {
      portfolioApi.checkSlug(normalized, p.id).then(
        (r) => setChecked(r.available ? { slug: normalized, ok: true, text: "Dùng được" } : { slug: normalized, ok: false, text: r.reason ?? "Không dùng được", suggestion: r.suggestion }),
        () => setChecked(null),
      );
    }, 400);
    return () => clearTimeout(t);
  }, [normalized, p.id, p.slug]);

  async function save(patch: { title?: string; slug?: string; theme?: Partial<ThemeConfig> }, ok: string) {
    setSaving(true);
    try {
      const next = await portfolioApi.update(p.id, { updatedAt: p.updatedAt, ...patch });
      onChange(next);
      setTitle(next.title);
      setSlug(next.slug);
      setChecked(null);
      onNotice({ kind: "ok", text: ok });
    } catch (err) {
      onNotice({ kind: "error", text: errorMessage(err) });
      if (err instanceof ApiError && err.status === 409) onChange(await portfolioApi.get(p.id));
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="rounded-xl bg-surface-container-low border border-surface-container p-5 space-y-4">
      <h2 className="text-lg font-semibold">Cài đặt chung</h2>
      <div className="grid gap-4 md:grid-cols-2">
        <div className="space-y-2">
          <TextInput label="Tên portfolio (chỉ bạn thấy)" value={title} onChange={setTitle} maxLength={150} />
          <Button onClick={() => void save({ title }, "Đã đổi tên.")} disabled={saving || !title.trim() || title === p.title}>Lưu tên</Button>
        </div>
        <div className="space-y-2">
          <TextInput label="Đường dẫn công khai" value={slug} onChange={setSlug} maxLength={100} hint={normalized ? `${publicUrl(normalized)}` : undefined} />
          {slugInfo && (
            <p className={`text-xs ${slugInfo.ok ? "text-green-400" : "text-error"}`}>
              {slugInfo.text}
              {slugInfo.suggestion && (
                <>
                  {" · Gợi ý: "}
                  <button type="button" className="underline" onClick={() => setSlug(slugInfo.suggestion!)}>{slugInfo.suggestion}</button>
                </>
              )}
            </p>
          )}
          <Button onClick={() => void save({ slug: normalized }, p.isPublic ? "Đã đổi đường dẫn. Link cũ không còn hoạt động." : "Đã đổi đường dẫn.")} disabled={saving || !slugInfo?.ok}>
            Đổi đường dẫn
          </Button>
        </div>
      </div>
      <div className="flex flex-wrap items-end gap-4">
        <label className="space-y-1.5 text-xs text-on-surface-variant">
          <span className="block">Mẫu giao diện</span>
          <select value={p.theme.template} disabled={saving} onChange={(e) => void save({ theme: { template: e.target.value as ThemeConfig["template"] } }, "Đã đổi mẫu.")} className="rounded-lg bg-surface-container-lowest border border-surface-container-high px-3 py-2 text-sm text-on-surface">
            {templateOptions.map((t) => (
              <option key={t.id} value={t.id}>{t.name}</option>
            ))}
          </select>
        </label>
        <label className="space-y-1.5 text-xs text-on-surface-variant">
          <span className="block">Chế độ</span>
          <select value={p.theme.mode} disabled={saving} onChange={(e) => void save({ theme: { mode: e.target.value as ThemeConfig["mode"] } }, "Đã đổi chế độ.")} className="rounded-lg bg-surface-container-lowest border border-surface-container-high px-3 py-2 text-sm text-on-surface">
            <option value="dark">Tối</option>
            <option value="light">Sáng</option>
          </select>
        </label>
        <label className="space-y-1.5 text-xs text-on-surface-variant">
          <span className="block">Màu nhấn</span>
          <input
            type="color"
            value={accent}
            disabled={saving}
            onChange={(e) => setAccent(e.target.value)}
            onBlur={() => accent !== p.theme.accent && void save({ theme: { accent } }, "Đã đổi màu.")}
            className="h-10 w-16 rounded-lg bg-surface-container-lowest border border-surface-container-high"
          />
        </label>
        <p className="text-xs text-on-surface-variant pb-2">Thay đổi giao diện hiển thị trên trang công khai sau khi bấm “Xuất bản cập nhật”.</p>
      </div>
    </section>
  );
}
