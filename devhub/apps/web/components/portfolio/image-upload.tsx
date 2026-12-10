"use client";

import { useId, useRef, useState } from "react";
import { UPLOAD_MAX_BYTES, UPLOAD_TYPES, type UploadKind, type UploadResult } from "@devhub/shared-types";
import { errorMessage } from "@/lib/api";
import { authRequest } from "@/lib/session";
import { Button } from "./fields";

/** FR-PF-03: pick an image, check it in the browser, upload through the API (which re-checks it). */
export function ImageUpload({ label, kind, value, onChange }: { label: string; kind: UploadKind; value: string; onChange: (url: string) => void }) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function upload(file: File) {
    setError(null);
    if (!(UPLOAD_TYPES as readonly string[]).includes(file.type)) return setError("Chỉ nhận ảnh JPG, PNG hoặc WebP");
    if (file.size > UPLOAD_MAX_BYTES) return setError("Ảnh tối đa 5 MB");
    setBusy(true);
    try {
      const form = new FormData();
      form.set("file", file);
      const res = await authRequest<UploadResult>(`/uploads/image?kind=${kind}`, { method: "POST", body: form });
      onChange(res.url);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  }

  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-xs font-medium text-on-surface-variant">{label}</label>
      <div className="flex items-center gap-3">
        {value ? (
          // eslint-disable-next-line @next/next/no-img-element -- user image from Cloudinary or GitHub; CSP limits hosts
          <img src={value} alt="" className={`${kind === "avatar" ? "w-14 h-14 rounded-full" : "w-24 h-14 rounded-md"} object-cover border border-surface-container-high`} />
        ) : (
          <div className={`${kind === "avatar" ? "w-14 h-14 rounded-full" : "w-24 h-14 rounded-md"} bg-surface-container-lowest border border-dashed border-surface-container-high`} />
        )}
        <input id={id} ref={input} type="file" accept={UPLOAD_TYPES.join(",")} className="sr-only" onChange={(e) => e.target.files?.[0] && void upload(e.target.files[0])} />
        <Button onClick={() => input.current?.click()} disabled={busy}>{busy ? "Đang tải…" : value ? "Đổi ảnh" : "Tải ảnh lên"}</Button>
        {value && <Button variant="ghost" onClick={() => onChange("")} disabled={busy}>Gỡ</Button>}
      </div>
      <p className="text-[11px] text-on-surface-variant/80">{error ? <span className="text-error">{error}</span> : "JPG, PNG hoặc WebP, tối đa 5 MB."}</p>
    </div>
  );
}
