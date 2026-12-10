"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Divider, Field, FormError, GithubButton, SubmitButton } from "@/components/auth/auth-form-parts";
import { ApiError, apiPost } from "@/lib/api";

export default function LoginPage() {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setPending(true);
    setError(null);
    try {
      // Implemented by the API in stage 4; sets httpOnly auth cookies on success.
      await apiPost("/auth/login", {
        email: String(form.get("email") ?? "").trim(),
        password: String(form.get("password") ?? ""),
      });
      router.push("/workspace/overview");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Đã có lỗi xảy ra. Vui lòng thử lại.");
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      <div className="space-y-2">
        <h2 className="text-2xl font-semibold text-on-surface tracking-tight">Đăng nhập DevHub</h2>
        <p className="text-sm text-on-surface-variant">Chào mừng trở lại. Vui lòng đăng nhập vào tài khoản của bạn.</p>
      </div>

      <div className="space-y-6">
        <GithubButton label="Đăng nhập với GitHub" />
        <Divider label="Hoặc đăng nhập bằng email" />

        <form className="space-y-5" onSubmit={onSubmit}>
          <Field id="email" label="Địa chỉ Email" icon="✉" type="email" autoComplete="email" placeholder="ban@example.com" required />
          <Field id="password" label="Mật khẩu" icon="🔒" type="password" autoComplete="current-password" placeholder="Nhập mật khẩu của bạn" required />
          <FormError message={error} />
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
