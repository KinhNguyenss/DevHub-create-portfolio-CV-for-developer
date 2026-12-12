"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { initialsOf } from "@/lib/onboarding-draft";
import { logout, useSession } from "@/lib/session";

export function UserBadge() {
  const { user } = useSession();
  const router = useRouter();
  if (!user) return null;

  async function onLogout() {
    await logout();
    router.replace("/login");
  }

  return (
    <div className="flex items-center gap-3 px-2 py-2">
      {user.avatarUrl ? (
        <Image src={user.avatarUrl} alt="" width={32} height={32} className="w-8 h-8 rounded-full" />
      ) : (
        <div className="w-8 h-8 rounded-full bg-surface-container-highest flex items-center justify-center text-primary font-bold text-xs">
          {initialsOf(user.fullName)}
        </div>
      )}
      <div className="flex-1 overflow-hidden">
        <div className="text-sm font-medium text-on-surface truncate" title={user.fullName}>{user.fullName}</div>
        <div className="text-xs text-on-surface-variant truncate">{user.githubLogin ? `@${user.githubLogin}` : user.email}</div>
      </div>
      <button type="button" onClick={onLogout} title="Đăng xuất" aria-label="Đăng xuất" className="text-on-surface-variant hover:text-error text-lg px-1 rounded focus-visible:outline-2 focus-visible:outline-primary">
        ⎋
      </button>
    </div>
  );
}
