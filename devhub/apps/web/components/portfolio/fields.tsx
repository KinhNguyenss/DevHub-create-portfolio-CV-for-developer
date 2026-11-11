"use client";

import { useId, useState, type ReactNode } from "react";

const inputCls =
  "w-full rounded-lg bg-surface-container-lowest border border-surface-container-high px-3 py-2 text-sm text-on-surface placeholder:text-on-surface-variant/60 focus:outline-none focus:ring-2 focus:ring-primary/60";

export function Field({ label, hint, children }: { label: string; hint?: string; children: (id: string) => ReactNode }) {
  const id = useId();
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-xs font-medium text-on-surface-variant">
        {label}
      </label>
      {children(id)}
      {hint && <p className="text-[11px] text-on-surface-variant/80">{hint}</p>}
    </div>
  );
}

export function TextInput({
  label,
  value,
  onChange,
  type = "text",
  placeholder,
  maxLength,
  hint,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  type?: "text" | "url" | "email" | "tel" | "month";
  placeholder?: string;
  maxLength?: number;
  hint?: string;
}) {
  return (
    <Field label={label} hint={hint}>
      {(id) => <input id={id} type={type === "month" ? "text" : type} inputMode={type === "month" ? "numeric" : undefined} className={inputCls} value={value} placeholder={placeholder ?? (type === "month" ? "YYYY-MM" : type === "url" ? "https://" : undefined)} maxLength={maxLength} onChange={(e) => onChange(e.target.value)} />}
    </Field>
  );
}

export function TextArea({ label, value, onChange, rows = 4, maxLength, hint }: { label: string; value: string; onChange: (v: string) => void; rows?: number; maxLength?: number; hint?: string }) {
  return (
    <Field label={label} hint={hint ?? (maxLength ? `${value.length}/${maxLength}` : undefined)}>
      {(id) => <textarea id={id} rows={rows} className={`${inputCls} resize-y`} value={value} maxLength={maxLength} onChange={(e) => onChange(e.target.value)} />}
    </Field>
  );
}

/** Chips with Enter/comma to add and × to remove. */
export function TagsInput({ label, value, onChange, max, placeholder }: { label: string; value: string[]; onChange: (v: string[]) => void; max: number; placeholder?: string }) {
  const [draft, setDraft] = useState("");
  const add = (raw: string) => {
    const parts = raw.split(",").map((s) => s.trim()).filter(Boolean);
    const next = [...value];
    for (const p of parts) if (!next.some((v) => v.toLowerCase() === p.toLowerCase()) && next.length < max) next.push(p.slice(0, 50));
    onChange(next);
    setDraft("");
  };
  return (
    <Field label={label} hint={`${value.length}/${max} · Enter hoặc dấu phẩy để thêm`}>
      {(id) => (
        <div className={`${inputCls} flex flex-wrap gap-1.5 items-center`}>
          {value.map((tag) => (
            <span key={tag} className="inline-flex items-center gap-1 rounded-full bg-surface-container-high px-2.5 py-0.5 text-xs">
              {tag}
              <button type="button" aria-label={`Xóa ${tag}`} className="text-on-surface-variant hover:text-error" onClick={() => onChange(value.filter((v) => v !== tag))}>
                ×
              </button>
            </span>
          ))}
          <input
            id={id}
            className="flex-1 min-w-[8rem] bg-transparent outline-none"
            value={draft}
            placeholder={value.length >= max ? "Đã đủ" : placeholder}
            disabled={value.length >= max}
            onChange={(e) => (e.target.value.includes(",") ? add(e.target.value) : setDraft(e.target.value))}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                add(draft);
              } else if (e.key === "Backspace" && !draft && value.length) onChange(value.slice(0, -1));
            }}
            onBlur={() => draft && add(draft)}
          />
        </div>
      )}
    </Field>
  );
}

export function Button({
  children,
  onClick,
  variant = "secondary",
  disabled,
  type = "button",
  title,
}: {
  children: ReactNode;
  onClick?: () => void;
  variant?: "primary" | "secondary" | "ghost" | "danger";
  disabled?: boolean;
  type?: "button" | "submit";
  title?: string;
}) {
  const styles = {
    primary: "bg-primary text-on-primary hover:opacity-90",
    secondary: "bg-surface-container-high text-on-surface hover:bg-surface-container-highest",
    ghost: "text-on-surface-variant hover:text-on-surface hover:bg-surface-container",
    danger: "text-error hover:bg-error/10",
  }[variant];
  return (
    <button type={type} title={title} onClick={onClick} disabled={disabled} className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition disabled:opacity-50 disabled:cursor-not-allowed ${styles}`}>
      {children}
    </button>
  );
}

export function Notice({ kind, children, onClose }: { kind: "ok" | "error" | "info"; children: ReactNode; onClose?: () => void }) {
  const cls = { ok: "bg-green-500/10 text-green-300 border-green-500/30", error: "bg-error/10 text-error border-error/30", info: "bg-primary/10 text-primary border-primary/30" }[kind];
  return (
    <div role={kind === "error" ? "alert" : "status"} className={`flex items-start justify-between gap-4 rounded-lg border px-4 py-3 text-sm ${cls}`}>
      <div>{children}</div>
      {onClose && (
        <button type="button" aria-label="Đóng" onClick={onClose} className="opacity-70 hover:opacity-100">
          ×
        </button>
      )}
    </div>
  );
}
