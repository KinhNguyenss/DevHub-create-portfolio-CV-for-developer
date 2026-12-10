"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Divider, Field, FormError, GithubButton, SubmitButton } from "@/components/auth/auth-form-parts";
import { ApiError, apiPost } from "@/lib/api";

const PASSWORD_MIN_LENGTH = 8;

export default function RegisterPage() {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const password = String(form.get("password") ?? "");
    if (password.length < PASSWORD_MIN_LENGTH) {
      setError(`Mật khẩu cần tối thiểu ${PASSWORD_MIN_LENGTH} ký tự.`);
      return;
    }
    setPending(true);
    setError(null);
    try {
      // Implemented by the API in stage 4; it then sends a verification email.
      await apiPost("/auth/register", {
        name: String(form.get("fullname") ?? "").trim(),
        email: String(form.get("email") ?? "").trim(),
        password,
      });
      router.push("/onboarding/goal");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Đã có lỗi xảy ra. Vui lòng thử lại.");
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      <div className="space-y-2">
        <h2 className="text-2xl font-semibold text-on-surface tracking-tight">Tạo tài khoản DevHub</h2>
        <p className="text-sm text-on-surface-variant">
          Bắt đầu xây dựng Portfolio và CV chuyên nghiệp cho sự nghiệp lập trình viên của bạn.
        </p>
      </div>

      <div className="space-y-6">
        <GithubButton label="Tiếp tục với GitHub" />
        <Divider label="Hoặc đăng ký với email" />

        <form className="space-y-5" onSubmit={onSubmit}>
          <Field id="fullname" label="Họ và tên" icon="👤" type="text" autoComplete="name" placeholder="Nguyễn Văn An" required maxLength={100} />
          <Field id="email" label="Địa chỉ Email" icon="✉" type="email" autoComplete="email" placeholder="ban@example.com" required />
          <Field
            id="password"
            label="Mật khẩu"
            icon="🔒"
            hint={`Tối thiểu ${PASSWORD_MIN_LENGTH} ký tự`}
            type="password"
            autoComplete="new-password"
            placeholder="Tạo mật khẩu an toàn"
            required
            minLength={PASSWORD_MIN_LENGTH}
          />
          <FormError message={error} />
          <SubmitButton pending={pending}>Tạo tài khoản miễn phí</SubmitButton>
        </form>

        <div className="text-center pt-2">
          <span className="text-sm text-on-surface-variant">Đã có tài khoản? </span>
          <Link href="/login" className="text-sm text-primary font-semibold hover:underline">
            Đăng nhập
          </Link>
        </div>
      </div>
    </>
  );
}
