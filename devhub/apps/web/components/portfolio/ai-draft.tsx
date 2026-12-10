"use client";

import { useState, type ReactNode } from "react";
import type { AiDraft, AiKind, AiSource } from "@devhub/shared-types";
import { errorMessage } from "@/lib/api";
import { aiApi } from "@/lib/portfolio";
import { Button, Notice } from "./fields";

const SOURCE_LABEL: Record<AiSource, string> = {
  gemini: "Gemini",
  groq: "Groq",
  mock: "Mô phỏng",
  cache: "Bản đã tạo trước đó",
  rules: "Bộ quy tắc (dự phòng)",
};

/** Remembers the original AI text so the user can return to it after editing (US-007). */
export const aiOriginal = {
  key: (portfolioId: string, name: string) => `devhub:ai:${portfolioId}:${name}`,
  get(portfolioId: string, name: string): string | null {
    try {
      return localStorage.getItem(this.key(portfolioId, name));
    } catch {
      return null;
    }
  },
  set(portfolioId: string, name: string, text: string) {
    try {
      localStorage.setItem(this.key(portfolioId, name), text);
    } catch {
      /* private mode: revert just is not offered */
    }
  },
};

/**
 * "AI gợi ý" panel. AI output is always a draft: nothing reaches the portfolio
 * until the user presses an apply button inside `children`.
 */
export function AiPanel<K extends AiKind>({
  kind,
  title,
  children,
}: {
  kind: K;
  title: string;
  children: (draft: AiDraft<K>, close: () => void) => ReactNode;
}) {
  const [draft, setDraft] = useState<AiDraft<K> | null>(null);
  const [language, setLanguage] = useState<"vi" | "en">("vi");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run(fresh: boolean) {
    setBusy(true);
    setError(null);
    try {
      const next = await aiApi.generate(kind, language, fresh);
      setDraft(next);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rounded-xl border border-dashed border-primary/40 bg-primary/5 p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm font-medium text-primary">✨ {title}</p>
        <div className="flex items-center gap-2">
          <label className="sr-only" htmlFor={`ai-lang-${kind}`}>
            Ngôn ngữ
          </label>
          <select id={`ai-lang-${kind}`} value={language} onChange={(e) => setLanguage(e.target.value as "vi" | "en")} className="rounded-md bg-surface-container-lowest border border-surface-container-high text-xs px-2 py-1">
            <option value="vi">Tiếng Việt</option>
            <option value="en">English</option>
          </select>
          {draft ? (
            <Button onClick={() => void run(true)} disabled={busy}>
              {busy ? "Đang tạo…" : "↻ Sinh lại"}
            </Button>
          ) : (
            <Button variant="primary" onClick={() => void run(false)} disabled={busy}>
              {busy ? "Đang tạo…" : "Gợi ý bằng AI"}
            </Button>
          )}
        </div>
      </div>
      {error && <Notice kind="error">{error}</Notice>}
      {draft && (
        <div className="space-y-3">
          <p className="flex flex-wrap items-center gap-2 text-[11px] text-on-surface-variant">
            <span className="rounded-full bg-primary/20 text-primary px-2 py-0.5 font-mono uppercase tracking-wider">AI gợi ý</span>
            Nguồn: {SOURCE_LABEL[draft.source]}
            {draft.usedFallback && " · model chính không trả lời được nên dùng bản dự phòng"}
            <span>· Hãy kiểm tra lại trước khi dùng.</span>
          </p>
          {children(draft, () => setDraft(null))}
        </div>
      )}
    </div>
  );
}
