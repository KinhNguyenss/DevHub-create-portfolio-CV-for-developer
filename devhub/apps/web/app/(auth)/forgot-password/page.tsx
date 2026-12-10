"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import type { MessageResponse } from "@devhub/shared-types";
import { AuthHeading, Field, FormError, Notice, SubmitButton } from "@/components/auth/auth-form-parts";
import { apiPost, errorMessage } from "@/lib/api";

export default function ForgotPasswordPage() {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const email = String(new FormData(e.currentTarget).get("email") ?? "").trim();
    setPending(true);
    setError(null);
    try {
      setDone((await apiPost<MessageResponse>("/auth/forgot-password", { email })).message);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      <AuthHeading title="Quên mật khẩu" subtitle="Nhập email đã đăng ký, chúng tôi sẽ gửi liên kết đặt lại mật khẩu (hiệu lực 1 giờ)." />
      <div className="space-y-6">
        {done ? (
          <Notice message={done} />
        ) : (
          <form className="space-y-5" onSubmit={onSubmit}>
            <Field id="email" label="Địa chỉ Email" icon="✉" type="email" autoComplete="email" placeholder="ban@example.com" required />
            <FormError message={error} />
            <SubmitButton pending={pending}>Gửi liên kết đặt lại</SubmitButton>
          </form>
        )}
        <Link href="/login" className="block text-center text-sm text-primary font-semibold hover:underline">
          ← Quay lại đăng nhập
        </Link>
      </div>
    </>
  );
}
