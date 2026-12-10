"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { DeleteAccountResult } from "@devhub/shared-types";
import { Button, Notice } from "@/components/portfolio/fields";
import { errorMessage } from "@/lib/api";
import { authRequest, logout, useSession } from "@/lib/session";

const input =
  "w-full h-10 px-3 rounded-lg bg-surface-container-lowest border border-surface-variant focus:border-primary focus:ring-1 focus:ring-primary text-sm text-on-surface";

/** NFR-05 (Nghị định 13/2023): download all personal data, or delete the account. */
export function AccountPrivacy() {
  const router = useRouter();
  const { user } = useSession();
  const [exporting, setExporting] = useState(false);
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function exportData() {
    setExporting(true);
    setError(null);
    try {
      const data = await authRequest<unknown>("/account/export");
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `devhub-data-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setExporting(false);
    }
  }

  async function remove(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await authRequest<DeleteAccountResult>("/account", { method: "DELETE", body: { confirmEmail: email, password: password || undefined } });
      await logout();
      router.replace("/");
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      {error && <Notice kind="error">{error}</Notice>}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="text-sm font-medium text-on-surface">Tải về dữ liệu của bạn</div>
          <div className="text-xs text-on-surface-variant">Một file JSON gồm tài khoản, hồ sơ GitHub, portfolio, CV và lịch sử AI. Không chứa mật khẩu hay token.</div>
        </div>
        <Button onClick={() => void exportData()} disabled={exporting}>{exporting ? "Đang chuẩn bị…" : "Tải dữ liệu (JSON)"}</Button>
      </div>

      <div className="border-t border-surface-container pt-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="text-sm font-medium text-on-surface">Xóa tài khoản và toàn bộ dữ liệu</div>
            <div className="text-xs text-on-surface-variant">
              Mọi portfolio bị gỡ khỏi Internet ngay, link rút gọn ngừng hoạt động, bạn bị đăng xuất khỏi mọi thiết bị. Dữ liệu được xóa vĩnh viễn sau 30 ngày.
            </div>
          </div>
          {!open && <Button variant="danger" onClick={() => setOpen(true)}>Xóa tài khoản…</Button>}
        </div>
        {open && (
          <form onSubmit={(e) => void remove(e)} className="rounded-lg border border-error/40 p-4 space-y-3">
            <p className="text-sm">Hành động này không thể hoàn tác. Nhập lại email{user ? <> <b>{user.email}</b></> : null} để xác nhận.</p>
            <input className={input} type="email" autoComplete="off" placeholder="Email của bạn" value={email} onChange={(e) => setEmail(e.target.value)} required maxLength={150} aria-label="Email xác nhận" />
            <input className={input} type="password" autoComplete="current-password" placeholder="Mật khẩu (bỏ trống nếu bạn chỉ đăng nhập bằng GitHub)" value={password} onChange={(e) => setPassword(e.target.value)} maxLength={200} aria-label="Mật khẩu" />
            <div className="flex gap-2">
              <Button variant="danger" type="submit" disabled={busy || !email}>{busy ? "Đang xóa…" : "Xóa vĩnh viễn tài khoản"}</Button>
              <Button onClick={() => (setOpen(false), setEmail(""), setPassword(""))} disabled={busy}>Hủy</Button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
