"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import type { AuthSession } from "@devhub/shared-types";
import { AuthHeading, Divider, Field, FormError, GithubButton, SubmitButton } from "@/components/auth/auth-form-parts";
import { ResendVerification } from "@/components/auth/resend-verification";
import { ApiError, apiPost, errorMessage } from "@/lib/api";
import { safeNext, setSession } from "@/lib/session";

const GITHUB_ERRORS: Record<string, string> = {
  github_denied: "Bạn đã hủy đăng nhập với GitHub.",
  github_state: "Phiên đăng nhập GitHub đã hết hạn. Vui lòng thử lại.",
  github_email: "Tài khoản GitHub cần có email chính đã xác thực, hoặc email này đã liên kết với tài khoản GitHub khác.",
  github_failed: "Không đăng nhập được với GitHub. Vui lòng thử lại sau.",
};

export function LoginForm({ next, errorCode }: { next?: string; errorCode?: string }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(errorCode ? (GITHUB_ERRORS[errorCode] ?? null) : null);
  const [unverifiedEmail, setUnverifiedEmail] = useState<string | null>(null);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const email = String(form.get("email") ?? "").trim();
    setPending(true);
    setError(null);
    setUnverifiedEmail(null);
    try {
      const session = await apiPost<AuthSession>("/auth/login", { email, password: String(form.get("password") ?? "") });
      setSession(session);
      router.replace(safeNext(next));
    } catch (err) {
      setError(errorMessage(err));
      if (err instanceof ApiError && err.status === 403 && err.message.includes("xác thực email")) setUnverifiedEmail(email);
      setPending(false);
    }
  }

  return (
    <>
      <AuthHeading title="Đăng nhập DevHub" subtitle="Chào mừng trở lại. Vui lòng đăng nhập vào tài khoản của bạn." />

      <div className="space-y-6">
        <GithubButton label="Đăng nhập với GitHub" />
        <Divider label="Hoặc đăng nhập bằng email" />

        <form className="space-y-5" onSubmit={onSubmit}>
          <Field id="email" label="Địa chỉ Email" icon="✉" type="email" autoComplete="email" placeholder="ban@example.com" required />
          <Field id="password" label="Mật khẩu" icon="🔒" type="password" autoComplete="current-password" placeholder="Nhập mật khẩu của bạn" required />
          <div className="flex justify-end -mt-2">
            <Link href="/forgot-password" className="text-xs text-primary hover:underline">
              Quên mật khẩu?
            </Link>
          </div>
          <FormError message={error} />
          {unverifiedEmail && <ResendVerification email={unverifiedEmail} />}
          <SubmitButton pending={pending}>Đăng nhập</SubmitButton>
        </form>

        <div className="text-center pt-2">
          <span className="text-sm text-on-surface-variant">Chưa có tài khoản? </span>
          <Link href="/register" className="text-sm text-primary font-semibold hover:underline">
            Tạo tài khoản miễn phí
          </Link>
        </div>
      </div>
    </>
  );
}
