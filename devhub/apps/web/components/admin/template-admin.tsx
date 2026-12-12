"use client";

import { useEffect, useState } from "react";
import { DEFAULT_TEMPLATE_KEY, TEMPLATE_CATEGORIES, type TemplateCategory, type TemplateDto, type UpdateTemplateRequest } from "@devhub/shared-types";
import { Button, Notice } from "@/components/portfolio/fields";
import { TemplatePreview } from "@/components/template-preview";
import { errorMessage } from "@/lib/api";
import { authRequest } from "@/lib/session";
import { invalidateTemplates } from "@/lib/templates";

const input =
  "h-9 w-full px-3 rounded-lg bg-surface-container-lowest border border-surface-variant focus:border-primary focus:ring-1 focus:ring-primary text-sm text-on-surface";

/**
 * FR-TPL-02: admins edit the catalogue entry of each template (name, tagline,
 * categories, order) and hide or show it. Layouts are code, so a new layout
 * still needs a release; everything a user sees about it is managed here.
 */
export function TemplateAdmin() {
  const [rows, setRows] = useState<TemplateDto[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<{ kind: "ok" | "error"; text: string } | null>(null);

  useEffect(() => {
    let active = true;
    authRequest<TemplateDto[]>("/admin/templates").then(
      (r) => active && setRows(r),
      (err: unknown) => active && setError(errorMessage(err)),
    );
    return () => {
      active = false;
    };
  }, []);

  async function save(key: TemplateDto["key"], body: UpdateTemplateRequest, ok: string): Promise<boolean> {
    setMessage(null);
    try {
      const updated = await authRequest<TemplateDto>(`/admin/templates/${key}`, { method: "PATCH", body });
      setRows((r) => (r ?? []).map((t) => (t.key === key ? updated : t)).sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name)));
      invalidateTemplates();
      setMessage({ kind: "ok", text: ok });
      return true;
    } catch (err) {
      setMessage({ kind: "error", text: errorMessage(err) });
      return false;
    }
  }

  if (error) return <Notice kind="error">{error}</Notice>;
  if (!rows) return <p className="text-sm text-on-surface-variant">Đang tải…</p>;

  return (
    <div className="space-y-4">
      <p className="text-sm text-on-surface-variant">
        Mẫu bị ẩn không còn xuất hiện trong thư viện và không chọn được cho portfolio mới; portfolio đang dùng mẫu đó vẫn hiển thị bình thường. Thứ tự nhỏ hơn được xếp trước.
      </p>
      {message && <Notice kind={message.kind} onClose={() => setMessage(null)}>{message.text}</Notice>}
      <div className="grid gap-4 lg:grid-cols-2">
        {rows.map((t) => (
          <TemplateRow key={`${t.key}:${t.updatedAt}`} template={t} onSave={save} />
        ))}
      </div>
    </div>
  );
}

function TemplateRow({ template: t, onSave }: { template: TemplateDto; onSave: (key: TemplateDto["key"], body: UpdateTemplateRequest, ok: string) => Promise<boolean> }) {
  const [name, setName] = useState(t.name);
  const [tagline, setTagline] = useState(t.tagline);
  const [categories, setCategories] = useState<TemplateCategory[]>(t.categories);
  const [sortOrder, setSortOrder] = useState(String(t.sortOrder));
  const [busy, setBusy] = useState(false);

  const order = Number(sortOrder);
  const changed = name !== t.name || tagline !== t.tagline || order !== t.sortOrder || categories.join() !== t.categories.join();
  const valid = name.trim().length >= 2 && categories.length > 0 && Number.isInteger(order) && order >= 0 && order <= 999;
  const isDefault = t.key === DEFAULT_TEMPLATE_KEY;

  async function run(body: UpdateTemplateRequest, ok: string) {
    setBusy(true);
    await onSave(t.key, body, ok);
    setBusy(false);
  }

  const toggle = (c: TemplateCategory) =>
    setCategories((cur) => (cur.includes(c) ? cur.filter((x) => x !== c) : TEMPLATE_CATEGORIES.filter((x) => x === c || cur.includes(x))));

  return (
    <section aria-label={`Mẫu ${t.name}`} className={`rounded-xl border p-4 space-y-3 ${t.isActive ? "bg-surface-container-low border-surface-container" : "bg-surface-container-lowest border-dashed border-surface-variant opacity-80"}`}>
      <div className="flex gap-4">
        <div className="relative w-32 shrink-0 aspect-[4/3] rounded-lg overflow-hidden bg-surface-container-lowest">
          <TemplatePreview id={t.key} />
        </div>
        <div className="flex-1 min-w-0 space-y-1">
          <div className="flex items-center gap-2 text-xs">
            <code className="text-on-surface-variant">{t.key}</code>
            <span className={`px-2 py-0.5 rounded-full ${t.isActive ? "bg-green-500/10 text-green-300" : "bg-surface-container-high text-on-surface-variant"}`}>{t.isActive ? "Đang hiển thị" : "Đã ẩn"}</span>
            {isDefault && <span className="text-on-surface-variant">Mặc định</span>}
          </div>
          <label className="block text-xs text-on-surface-variant">
            Tên
            <input className={input} value={name} maxLength={100} onChange={(e) => setName(e.target.value)} />
          </label>
        </div>
      </div>
      <label className="block text-xs text-on-surface-variant">
        Mô tả ngắn
        <input className={input} value={tagline} maxLength={200} onChange={(e) => setTagline(e.target.value)} />
      </label>
      <fieldset className="text-xs text-on-surface-variant">
        <legend className="mb-1">Nhóm (dùng cho bộ lọc thư viện)</legend>
        <div className="flex flex-wrap gap-2">
          {TEMPLATE_CATEGORIES.map((c) => (
            <label key={c} className="inline-flex items-center gap-1.5 px-2 py-1 rounded-md bg-surface-container text-on-surface cursor-pointer">
              <input type="checkbox" checked={categories.includes(c)} onChange={() => toggle(c)} />
              {c}
            </label>
          ))}
        </div>
      </fieldset>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <label className="text-xs text-on-surface-variant">
          Thứ tự
          <input className={`${input} w-20`} type="number" min={0} max={999} value={sortOrder} onChange={(e) => setSortOrder(e.target.value)} />
        </label>
        <div className="flex gap-2">
          <Button
            variant={t.isActive ? "danger" : "secondary"}
            disabled={busy || (isDefault && t.isActive)}
            title={isDefault && t.isActive ? "Không thể ẩn mẫu mặc định" : undefined}
            onClick={() => void run({ isActive: !t.isActive }, t.isActive ? `Đã ẩn mẫu ${t.name}.` : `Đã hiển thị lại mẫu ${t.name}.`)}
          >
            {t.isActive ? "Ẩn mẫu" : "Hiển thị lại"}
          </Button>
          <Button
            variant="primary"
            disabled={busy || !changed || !valid}
            onClick={() => void run({ name: name.trim(), tagline: tagline.trim(), categories, sortOrder: order }, `Đã lưu mẫu ${name.trim()}.`)}
          >
            Lưu
          </Button>
        </div>
      </div>
    </section>
  );
}
