"use client";

import Link from "next/link";
import { useState } from "react";
import type { AuthUser } from "@devhub/shared-types";
import { Button, Notice, TextInput } from "@/components/portfolio/fields";
import { AccountPrivacy } from "@/components/workspace/account-privacy";
import { Card, PageHeader } from "@/components/workspace/page-header";
import { errorMessage } from "@/lib/api";
import { authRequest, refreshSession, useSession } from "@/lib/session";

export default function SettingsPage() {
  const { user } = useSession();

  return (
    <div className="w-full max-w-[1240px] mx-auto p-8 space-y-8">
      <PageHeader title="Cài đặt" description="Thông tin tài khoản, kết nối GitHub và quyền đối với dữ liệu cá nhân của bạn." />

      <Card title="Tài khoản">{user ? <ProfileForm key={user.fullName} user={user} /> : <p className="text-sm text-on-surface-variant">Đang tải…</p>}</Card>

      <Card title="Kết nối">
        <div className="flex items-center justify-between gap-4">
          <div>
            <div className="text-sm font-medium text-on-surface">GitHub</div>
            <div className="text-xs text-on-surface-variant">
              {user?.githubLogin ? (
                <>
                  Đã kết nối với{" "}
                  <a href={`https://github.com/${user.githubLogin}`} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">
                    @{user.githubLogin}
                  </a>
                </>
              ) : (
                "Chưa kết nối. Kết nối để nhập dự án và dùng AI soạn nội dung."
              )}
            </div>
          </div>
          {user?.githubLogin ? (
            <Link href="/workspace/projects" className="text-sm text-primary hover:underline shrink-0">Quản lý dự án →</Link>
          ) : (
            <Link href="/onboarding/github" className="text-sm text-primary hover:underline shrink-0">Kết nối GitHub →</Link>
          )}
        </div>
      </Card>

      <Card title="Dữ liệu cá nhân và tài khoản">
        <AccountPrivacy />
      </Card>
    </div>
  );
}

/** FR-AUTH-06: the name is stored on the server and used for new portfolios and CVs. */
function ProfileForm({ user }: { user: AuthUser }) {
  const [fullName, setFullName] = useState(user.fullName);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const changed = fullName.trim() !== user.fullName && fullName.trim().length > 0;

  async function save() {
    setBusy(true);
    setNotice(null);
    try {
      await authRequest<AuthUser>("/account/profile", { method: "PATCH", body: { fullName } });
      await refreshSession();
      setNotice({ kind: "ok", text: "Đã lưu họ tên." });
    } catch (err) {
      setNotice({ kind: "error", text: errorMessage(err) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      {notice && <Notice kind={notice.kind} onClose={() => setNotice(null)}>{notice.text}</Notice>}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <TextInput label="Họ và tên" value={fullName} onChange={setFullName} maxLength={100} hint="Dùng làm tên mặc định khi tạo portfolio và CV mới." />
        <div>
          <div className="text-sm font-medium text-on-surface mb-1.5">Email đăng nhập</div>
          <div className="px-3 py-2 rounded-lg bg-surface-container text-sm text-on-surface-variant break-all">{user.email}</div>
          <p className="mt-1 text-xs text-on-surface-variant">Email dùng để đăng nhập nên không đổi được ở đây.</p>
        </div>
      </div>
      <Button variant="primary" onClick={() => void save()} disabled={busy || !changed}>{busy ? "Đang lưu…" : "Lưu thay đổi"}</Button>
    </div>
  );
}
