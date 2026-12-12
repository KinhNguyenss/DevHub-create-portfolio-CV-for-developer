"use client";

import Link from "next/link";
import { use, useCallback, useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ATS_FIELDS, atsReport, CV_SYNC_PARTS, PORTFOLIO_LIMITS as L, type AtsField, type CvContent, type CvDto, type CvSyncPart, type PortfolioSummaryDto } from "@devhub/shared-types";
import { CvSheet } from "@/components/cv/cv-sheet";
import { SharePanel } from "@/components/share-panel";
import { Button, Notice, TextArea, TextInput } from "@/components/portfolio/fields";
import { CertificatesEditor, EducationEditor, ExperienceEditor, ItemList, ProjectsEditor, SkillsEditor } from "@/components/portfolio/section-editors";
import { ApiError, errorMessage } from "@/lib/api";
import { cvApi, CV_SYNC_LABELS } from "@/lib/cv";
import { portfolioApi } from "@/lib/portfolio";
import { useUnsavedWarning, type SaveState } from "@/lib/use-autosave";

const SAVE_LABEL: Record<SaveState, string> = { saved: "Đã lưu", dirty: "Chưa lưu…", saving: "Đang lưu…", conflict: "Xung đột", error: "Lỗi lưu" };

/** Debounced, sequential auto-save of the whole CV with the updatedAt lock. */
function useCvAutosave(initial: CvDto) {
  const [cv, setCv] = useState(initial);
  const [state, setState] = useState<SaveState>("saved");
  const [error, setError] = useState<string | null>(null);
  const updatedAt = useRef(initial.updatedAt);
  const pending = useRef<{ title?: string; content?: CvContent } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const running = useRef<Promise<boolean> | null>(null);

  const save = useCallback(async (): Promise<boolean> => {
    while (pending.current) {
      const next = pending.current;
      pending.current = null;
      setState("saving");
      try {
        const saved = await cvApi.update(initial.id, { updatedAt: updatedAt.current, ...next });
        updatedAt.current = saved.updatedAt;
        setCv((c) => ({ ...c, updatedAt: saved.updatedAt }));
      } catch (err) {
        // Keep the failed patch, with any newer edits made meanwhile on top.
        const newer = pending.current as { title?: string; content?: CvContent } | null;
        pending.current = { ...next, ...newer };
        setState(err instanceof ApiError && err.status === 409 ? "conflict" : "error");
        setError(errorMessage(err));
        return false;
      }
    }
    setState("saved");
    setError(null);
    return true;
  }, [initial.id]);

  /**
   * Saves now. If a save is already running, waits for it (it also picks up newer
   * edits), so callers such as PDF export and sync never read a stale server copy.
   * Resolves true when everything is saved.
   */
  const flush = useCallback((): Promise<boolean> => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    if (!running.current) {
      const run = save();
      running.current = run;
      void run.finally(() => {
        if (running.current === run) running.current = null;
      });
    }
    return running.current;
  }, [save]);

  const edit = useCallback(
    (patch: { title?: string; content?: CvContent }) => {
      setCv((c) => ({ ...c, ...patch }));
      pending.current = { ...pending.current, ...patch };
      setState((s) => (s === "conflict" ? s : "dirty"));
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => void flush(), 2000);
    },
    [flush],
  );

  /** Replace local state with a server copy (after sync or export). */
  const replace = useCallback((next: CvDto) => {
    updatedAt.current = next.updatedAt;
    pending.current = null;
    setCv(next);
    setState("saved");
  }, []);

  /** Records a PDF export without touching the content being edited. */
  const markExported = useCallback((next: CvDto) => {
    updatedAt.current = next.updatedAt;
    setCv((c) => ({ ...c, updatedAt: next.updatedAt, lastExportedAt: next.lastExportedAt }));
  }, []);

  useEffect(() => () => void flush(), [flush]);
  return { cv, edit, flush, replace, markExported, state, error };
}

export default function CvEditorPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [initial, setInitial] = useState<CvDto | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let active = true;
    cvApi.get(id).then(
      (data) => active && setInitial(data),
      (err: unknown) => active && setLoadError(errorMessage(err)),
    );
    return () => {
      active = false;
    };
  }, [id, version]);

  if (loadError) return <div className="p-8 space-y-4"><Notice kind="error">{loadError}</Notice><Link href="/workspace/cv" className="text-sm text-primary">← Danh sách CV</Link></div>;
  if (!initial) return <p className="p-8 text-sm text-on-surface-variant">Đang tải…</p>;
  return <Editor key={initial.updatedAt + version} initial={initial} onReload={() => (setInitial(null), setVersion((v) => v + 1))} />;
}

function Editor({ initial, onReload }: { initial: CvDto; onReload: () => void }) {
  const { cv, edit, flush, replace, markExported, state, error } = useCvAutosave(initial);
  const [notice, setNotice] = useState<{ kind: "ok" | "error" | "info"; text: string } | null>(null);
  const c = cv.content;
  const set = (patch: Partial<CvContent>) => edit({ content: { ...c, ...patch } });
  const setPersonal = (patch: Partial<CvContent["personal"]>) => set({ personal: { ...c.personal, ...patch } });
  useUnsavedWarning(state !== "saved");

  async function downloadPdf() {
    // Only stamp the export once the server has every edit; a failed save keeps its edits and lock.
    if (await flush()) {
      try {
        markExported(await cvApi.exported(cv.id));
      } catch {
        /* export timestamp is best-effort; printing still works */
      }
    }
    // The browser's print dialog saves an A4 PDF ("Save as PDF"); see @media print in globals.css.
    window.print();
  }

  return (
    <div className="w-full max-w-[1500px] mx-auto p-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <Link href="/workspace/cv" className="text-xs text-on-surface-variant hover:text-primary">← Tất cả CV</Link>
          <input aria-label="Tên CV" value={cv.title} maxLength={150} onChange={(e) => edit({ title: e.target.value })} className="block bg-transparent text-2xl font-bold tracking-tight outline-none focus:ring-2 focus:ring-primary/50 rounded px-1 -mx-1" />
          <p className="text-xs text-on-surface-variant" aria-live="polite">
            {SAVE_LABEL[state]} · Xuất PDF lần cuối: {cv.lastExportedAt ? new Date(cv.lastExportedAt).toLocaleString("vi-VN") : "chưa"}
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="primary" onClick={() => void downloadPdf()} disabled={state === "conflict"}>
            ⬇ Tải PDF
          </Button>
        </div>
      </div>
      {notice && <Notice kind={notice.kind} onClose={() => setNotice(null)}>{notice.text}</Notice>}
      {state === "conflict" && (
        <Notice kind="error">
          CV đã được sửa ở nơi khác. <button type="button" className="underline" onClick={onReload}>Tải bản mới nhất</button> (thay đổi chưa lưu ở đây sẽ mất).
        </Notice>
      )}
      {state === "error" && error && (
        <Notice kind="error">
          {error} <button type="button" className="underline" onClick={() => void flush()}>Thử lại</button>
        </Notice>
      )}
      <p className="text-xs text-on-surface-variant">Mẹo: trong hộp thoại in, chọn “Lưu dưới dạng PDF”, khổ A4, tắt “Đầu trang và chân trang”.</p>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_auto]">
        <div className="space-y-4 min-w-0">
          <SharePanel target={{ cvId: cv.id }} note="Ai có link sẽ xem được CV này (gồm email và số điện thoại). Thu hồi link bất cứ lúc nào." />
          <SyncPanel cv={cv} beforeSync={flush} onSynced={(next) => (replace(next), setNotice({ kind: "ok", text: "Đã đồng bộ từ portfolio." }))} onError={(text) => setNotice({ kind: "error", text })} />
          <AtsPanel content={c} onAddSkills={(skills) => set({ skills: [...c.skills, ...skills].slice(0, L.maxSkills) })} />

          <Card title="Thông tin cá nhân">
            <div className="grid gap-3 sm:grid-cols-2">
              <TextInput label="Họ tên" value={c.personal.fullName} onChange={(fullName) => setPersonal({ fullName })} maxLength={L.name} />
              <TextInput label="Chức danh" value={c.personal.headline} onChange={(headline) => setPersonal({ headline })} maxLength={L.headline} />
              <TextInput label="Email" type="email" value={c.personal.email} onChange={(email) => setPersonal({ email })} />
              <TextInput label="Điện thoại" type="tel" value={c.personal.phone} onChange={(phone) => setPersonal({ phone })} maxLength={30} />
              <TextInput label="Nơi sống" value={c.personal.location} onChange={(location) => setPersonal({ location })} maxLength={L.shortText} />
              <TextInput label="Website" type="url" value={c.personal.website} onChange={(website) => setPersonal({ website })} />
              <TextInput label="GitHub" type="url" value={c.personal.github} onChange={(github) => setPersonal({ github })} />
              <TextInput label="LinkedIn" type="url" value={c.personal.linkedin} onChange={(linkedin) => setPersonal({ linkedin })} />
            </div>
          </Card>
          <Card title="Mục tiêu nghề nghiệp">
            <TextArea label="2–4 câu, viết riêng cho vị trí ứng tuyển" value={c.objective} onChange={(objective) => set({ objective })} maxLength={1200} />
          </Card>
          <Card title="Kỹ năng">
            <SkillsEditor portfolioId={`cv-${cv.id}`} value={{ items: c.skills }} onChange={(v) => set({ skills: v.items })} />
          </Card>
          <Card title="Kinh nghiệm">
            <ExperienceEditor portfolioId={`cv-${cv.id}`} value={{ items: c.experience }} onChange={(v) => set({ experience: v.items })} />
          </Card>
          <Card title="Dự án">
            <ProjectsEditor portfolioId={`cv-${cv.id}`} value={{ items: c.projects }} onChange={(v) => set({ projects: v.items })} />
          </Card>
          <Card title="Học vấn">
            <EducationEditor portfolioId={`cv-${cv.id}`} value={{ items: c.education }} onChange={(v) => set({ education: v.items })} />
          </Card>
          <Card title="Chứng chỉ">
            <CertificatesEditor portfolioId={`cv-${cv.id}`} value={{ items: c.certificates }} onChange={(v) => set({ certificates: v.items })} />
          </Card>
          <Card title="Giải thưởng">
            <ItemList<CvContent["awards"][number]>
              items={c.awards}
              onChange={(awards) => set({ awards })}
              empty={{ name: "", issuer: "", year: "" }}
              addLabel="Thêm giải thưởng"
              title={(a) => a.name}
              render={(a, upd) => (
                <>
                  <TextInput label="Tên giải *" value={a.name} onChange={(name) => upd({ name })} maxLength={L.shortText} />
                  <TextInput label="Đơn vị trao" value={a.issuer} onChange={(issuer) => upd({ issuer })} maxLength={L.shortText} />
                  <TextInput label="Năm" value={a.year} onChange={(year) => upd({ year })} maxLength={7} placeholder="YYYY" />
                </>
              )}
            />
          </Card>
        </div>

        {/* Print-only copy directly under <body>: see .cv-print-root in globals.css. */}
        {createPortal(
          <div className="cv-print-root" aria-hidden="true">
            <CvSheet content={c} />
          </div>,
          document.body,
        )}
        <div className="xl:sticky xl:top-20 self-start">
          <p className="text-xs text-on-surface-variant mb-2">Xem trước A4</p>
          <div className="overflow-auto max-h-[calc(100vh-7rem)] rounded-lg bg-surface-container-lowest p-4">
            <div className="origin-top-left scale-[0.72] w-[210mm] -mb-[30%]">
              <CvSheet content={c} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  const headingId = useId();
  return (
    <section aria-labelledby={headingId} className="rounded-xl bg-surface-container-low border border-surface-container p-5 space-y-4">
      <h2 id={headingId} className="text-lg font-semibold">{title}</h2>
      {children}
    </section>
  );
}

function SyncPanel({ cv, beforeSync, onSynced, onError }: { cv: CvDto; beforeSync: () => Promise<boolean>; onSynced: (cv: CvDto) => void; onError: (text: string) => void }) {
  const [portfolios, setPortfolios] = useState<PortfolioSummaryDto[]>([]);
  const [source, setSource] = useState("");
  const [parts, setParts] = useState<CvSyncPart[]>([...CV_SYNC_PARTS]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    portfolioApi.list().then(
      (list) => {
        setPortfolios(list);
        if (list[0]) setSource(list[0].id);
      },
      () => undefined,
    );
  }, []);

  if (portfolios.length === 0) return null;

  async function sync() {
    if (!window.confirm(`Thay ${parts.map((p) => CV_SYNC_LABELS[p]).join(", ")} trong CV bằng dữ liệu từ portfolio?`)) return;
    setBusy(true);
    try {
      if (!(await beforeSync())) return; // unsaved edits stay; the save error is already shown
      const fresh = await cvApi.get(cv.id);
      onSynced(await cvApi.sync(cv.id, { updatedAt: fresh.updatedAt, portfolioId: source, parts }));
    } catch (err) {
      onError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <details className="rounded-xl bg-surface-container-low border border-surface-container p-5">
      <summary className="cursor-pointer text-sm font-semibold">↻ Đồng bộ từ portfolio</summary>
      <div className="mt-4 space-y-3">
        <select value={source} onChange={(e) => setSource(e.target.value)} aria-label="Portfolio nguồn" className="rounded-lg bg-surface-container-lowest border border-surface-container-high px-3 py-2 text-sm">
          {portfolios.map((p) => (
            <option key={p.id} value={p.id}>{p.title}</option>
          ))}
        </select>
        <fieldset className="flex flex-wrap gap-4 text-sm">
          <legend className="sr-only">Mục cần đồng bộ</legend>
          {CV_SYNC_PARTS.map((p) => (
            <label key={p} className="flex items-center gap-1.5">
              <input type="checkbox" checked={parts.includes(p)} onChange={(e) => setParts(e.target.checked ? [...parts, p] : parts.filter((x) => x !== p))} />
              {CV_SYNC_LABELS[p]}
            </label>
          ))}
        </fieldset>
        <p className="text-xs text-on-surface-variant">Các mục được chọn sẽ bị thay thế. Thông tin cá nhân và mục tiêu chỉ được điền khi đang trống.</p>
        <Button onClick={() => void sync()} disabled={busy || parts.length === 0 || !source}>{busy ? "Đang đồng bộ…" : "Đồng bộ"}</Button>
      </div>
    </details>
  );
}

function AtsPanel({ content, onAddSkills }: { content: CvContent; onAddSkills: (skills: string[]) => void }) {
  const [field, setField] = useState<AtsField>("fullstack");
  const [picked, setPicked] = useState<string[]>([]);
  const report = atsReport(content, field);
  const color = report.score >= 70 ? "bg-green-500" : report.score >= 40 ? "bg-yellow-500" : "bg-error";
  return (
    <details className="rounded-xl bg-surface-container-low border border-surface-container p-5" open>
      <summary className="cursor-pointer text-sm font-semibold">Gợi ý ATS · {report.score}% từ khóa phổ biến</summary>
      <div className="mt-4 space-y-3">
        <div className="flex items-center gap-3">
          <select value={field} onChange={(e) => (setField(e.target.value as AtsField), setPicked([]))} aria-label="Lĩnh vực ứng tuyển" className="rounded-lg bg-surface-container-lowest border border-surface-container-high px-3 py-2 text-sm">
            {(Object.keys(ATS_FIELDS) as AtsField[]).map((f) => (
              <option key={f} value={f}>{ATS_FIELDS[f].label}</option>
            ))}
          </select>
          <div className="flex-1 h-2 rounded-full bg-surface-container-high overflow-hidden" role="meter" aria-valuenow={report.score} aria-valuemin={0} aria-valuemax={100} aria-label="Độ phủ từ khóa">
            <div className={`h-full ${color}`} style={{ width: `${report.score}%` }} />
          </div>
        </div>
        {report.warnings.length > 0 && (
          <ul className="text-xs text-yellow-300 list-disc pl-5 space-y-0.5">
            {report.warnings.map((w) => <li key={w}>{w}</li>)}
          </ul>
        )}
        <p className="text-xs text-on-surface-variant">Đã có: {report.found.join(", ") || "—"}</p>
        {report.missing.length > 0 && (
          <div className="space-y-2">
            <p className="text-xs text-on-surface-variant">Còn thiếu (chỉ thêm kỹ năng bạn thực sự có):</p>
            <p className="flex flex-wrap gap-1.5">
              {report.missing.map((k) => (
                <button key={k} type="button" aria-pressed={picked.includes(k)} onClick={() => setPicked(picked.includes(k) ? picked.filter((x) => x !== k) : [...picked, k])} className={`rounded-full px-2.5 py-0.5 text-xs border ${picked.includes(k) ? "bg-primary text-on-primary border-primary" : "border-surface-container-high text-on-surface-variant"}`}>
                  {k}
                </button>
              ))}
            </p>
            <Button disabled={picked.length === 0} onClick={() => (onAddSkills(picked), setPicked([]))}>Thêm {picked.length} vào kỹ năng</Button>
          </div>
        )}
      </div>
    </details>
  );
}
