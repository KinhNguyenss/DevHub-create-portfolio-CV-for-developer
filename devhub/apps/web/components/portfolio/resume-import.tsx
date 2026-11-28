"use client";

import { useEffect, useState, type ChangeEvent } from "react";
import { RESUME_TEXT_MAX, RESUME_TEXT_MIN, type ImportSection, type PortfolioDto, type ResumeImportDraft } from "@devhub/shared-types";
import { errorMessage } from "@/lib/api";
import { portfolioApi, SECTION_LABELS } from "@/lib/portfolio";
import { Button, Notice } from "./fields";

const MAX_FILE_BYTES = 100 * 1024;

/** One line per section so the user can judge the draft before applying it. */
function summary(type: ImportSection, d: ResumeImportDraft): string {
  switch (type) {
    case "about":
      return [d.about.fullName, d.about.headline, d.about.location, d.about.bio && `${d.about.bio.slice(0, 80)}${d.about.bio.length > 80 ? "…" : ""}`].filter(Boolean).join(" · ");
    case "skills":
      return d.skills.items.join(", ");
    case "experience":
      return d.experience.items.map((i) => [i.role, i.company].filter(Boolean).join(" @ ") + (i.start ? ` (${i.start}–${i.end || "nay"})` : "")).join("; ");
    case "education":
      return d.education.items.map((i) => [i.school, i.degree].filter(Boolean).join(" – ")).join("; ");
    case "certificates":
      return d.certificates.items.map((i) => i.name).join("; ");
    case "contact":
      return Object.values(d.contact).filter(Boolean).join(" · ");
  }
}

/**
 * FR-INT-02: fill the portfolio from an old CV or a LinkedIn profile.
 * The text is parsed on the server without AI; the user picks which sections to
 * apply, and applying only fills empty fields and adds new list items.
 */
export function ResumeImport({ portfolioId, disabled, onApplied }: { portfolioId: string; disabled?: boolean; onApplied: (p: PortfolioDto) => void }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [draft, setDraft] = useState<ResumeImportDraft | null>(null);
  const [picked, setPicked] = useState<ImportSection[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  function show() {
    setOpen(true);
    setDraft(null);
    setError(null);
  }

  async function readFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (file.size > MAX_FILE_BYTES) return setError("Tệp quá lớn (tối đa 100 KB). Hãy dán phần nội dung chính.");
    setError(null);
    setText((await file.text()).slice(0, RESUME_TEXT_MAX));
    setDraft(null);
  }

  async function analyse() {
    setBusy(true);
    setError(null);
    try {
      const d = await portfolioApi.importPreview(text);
      setDraft(d);
      setPicked(d.found);
      if (d.found.length === 0) setError("Không nhận ra mục nào. Hãy giữ các tiêu đề như “Kinh nghiệm”, “Học vấn”, “Kỹ năng”.");
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function apply() {
    setBusy(true);
    setError(null);
    try {
      onApplied(await portfolioApi.importApply(portfolioId, text, picked));
      setOpen(false);
      setText("");
      setDraft(null);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  const toggle = (s: ImportSection) => setPicked((p) => (p.includes(s) ? p.filter((x) => x !== s) : [...p, s]));
  const tooShort = text.trim().length < RESUME_TEXT_MIN;

  return (
    <>
      <Button onClick={show} disabled={disabled} title={disabled ? "Đợi lưu xong các thay đổi" : undefined}>
        Nhập từ CV / LinkedIn
      </Button>
      {open && (
        <div role="dialog" aria-modal="true" aria-labelledby="resume-import-title" className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="w-full max-w-2xl max-h-[90vh] overflow-auto rounded-2xl bg-surface-container-lowest border border-surface-container p-6 space-y-4 shadow-2xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 id="resume-import-title" className="text-lg font-semibold">Nhập từ CV cũ hoặc LinkedIn</h2>
                <p className="text-sm text-on-surface-variant">
                  Dán nội dung CV, hoặc trên LinkedIn chọn <em>More → Save to PDF</em> rồi sao chép chữ trong tệp. Chỉ các ô còn trống được điền thêm, dữ liệu bạn đã nhập được giữ nguyên.
                </p>
              </div>
              <Button variant="ghost" onClick={() => setOpen(false)}>Đóng</Button>
            </div>

            {!draft ? (
              <>
                <label htmlFor="resume-text" className="sr-only">Nội dung CV</label>
                <textarea
                  id="resume-text"
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  maxLength={RESUME_TEXT_MAX}
                  rows={12}
                  placeholder={"Nguyễn Văn A\nLập trình viên Backend\n\nKinh nghiệm\nCông ty ABC - Backend Developer\n03/2021 - Hiện tại\n…"}
                  className="w-full rounded-lg bg-surface-container px-3 py-2 text-sm font-mono outline-none focus:ring-2 focus:ring-primary"
                />
                <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-on-surface-variant">
                  <label className="cursor-pointer hover:text-primary">
                    Hoặc chọn tệp .txt / .md
                    <input type="file" accept=".txt,.md,text/plain,text/markdown" className="sr-only" onChange={(e) => void readFile(e)} />
                  </label>
                  <span>
                    {text.length.toLocaleString("vi-VN")}/{RESUME_TEXT_MAX.toLocaleString("vi-VN")} ký tự
                  </span>
                </div>
                {error && <Notice kind="error">{error}</Notice>}
                <div className="flex justify-end">
                  <Button variant="primary" onClick={() => void analyse()} disabled={busy || tooShort}>
                    {busy ? "Đang phân tích…" : "Phân tích"}
                  </Button>
                </div>
              </>
            ) : (
              <>
                <fieldset className="space-y-2">
                  <legend className="text-sm font-medium mb-1">Chọn mục muốn thêm vào portfolio</legend>
                  {draft.found.map((s) => (
                    <label key={s} className="flex items-start gap-3 rounded-lg bg-surface-container px-3 py-2 text-sm cursor-pointer">
                      <input type="checkbox" checked={picked.includes(s)} onChange={() => toggle(s)} className="mt-1" />
                      <span>
                        <span className="font-medium">{SECTION_LABELS[s]}</span>
                        <span className="block text-on-surface-variant break-words">{summary(s, draft)}</span>
                      </span>
                    </label>
                  ))}
                </fieldset>
                {error && <Notice kind="error">{error}</Notice>}
                <div className="flex justify-between gap-2">
                  <Button onClick={() => setDraft(null)} disabled={busy}>← Sửa nội dung</Button>
                  <Button variant="primary" onClick={() => void apply()} disabled={busy || picked.length === 0}>
                    {busy ? "Đang áp dụng…" : `Áp dụng ${picked.length} mục`}
                  </Button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </>
  );
}
