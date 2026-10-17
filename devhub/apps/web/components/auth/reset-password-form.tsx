"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { PASSWORD_MIN_LENGTH, type MessageResponse } from "@devhub/shared-types";
import { AuthHeading, Field, FormError, Notice, SubmitButton } from "@/components/auth/auth-form-parts";
import { apiPost, errorMessage } from "@/lib/api";

export function ResetPasswordForm({ token }: { token: string }) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(token ? null : "Liên kết không hợp lệ hoặc đã hết hạn");
  const [done, setDone] = useState<string | null>(null);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const password = String(form.get("password") ?? "");
    if (password !== String(form.get("confirm") ?? "")) {
      setError("Hai mật khẩu không khớp.");
      return;
    }
    setPending(true);
    setError(null);
    try {
      setDone((await apiPost<MessageResponse>("/auth/reset-password", { token, password })).message);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      <AuthHeading title="Đặt lại mật khẩu" subtitle="Mật khẩu mới sẽ đăng xuất mọi phiên đăng nhập cũ." />
      <div className="space-y-6">
        {done ? (
          <>
            <Notice message={done} />
            <Link href="/login" className="block text-center text-sm text-primary font-semibold hover:underline">
              Đăng nhập
            </Link>
          </>
        ) : (
          <form className="space-y-5" onSubmit={onSubmit}>
            <Field id="password" label="Mật khẩu mới" icon="🔒" hint={`Tối thiểu ${PASSWORD_MIN_LENGTH} ký tự`} type="password" autoComplete="new-password" required minLength={PASSWORD_MIN_LENGTH} />
            <Field id="confirm" label="Nhập lại mật khẩu" icon="🔒" type="password" autoComplete="new-password" required minLength={PASSWORD_MIN_LENGTH} />
            <FormError message={error} />
            {!token && (
              <Link href="/forgot-password" className="block text-sm text-primary hover:underline">
                Yêu cầu liên kết mới
              </Link>
            )}
            <SubmitButton pending={pending}>Đặt lại mật khẩu</SubmitButton>
          </form>
        )}
      </div>
    </>
  );
}
