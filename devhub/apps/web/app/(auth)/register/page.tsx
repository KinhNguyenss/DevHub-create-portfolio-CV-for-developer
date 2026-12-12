"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { PASSWORD_MIN_LENGTH, type MessageResponse } from "@devhub/shared-types";
import { AuthHeading, Divider, Field, FormError, GithubButton, Notice, SubmitButton } from "@/components/auth/auth-form-parts";
import { GoogleButton } from "@/components/auth/google-button";
import { ResendVerification } from "@/components/auth/resend-verification";
import { apiPost, errorMessage } from "@/lib/api";

export default function RegisterPage() {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState<{ email: string; message: string } | null>(null);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const password = String(form.get("password") ?? "");
    const email = String(form.get("email") ?? "").trim();
    if (password.length < PASSWORD_MIN_LENGTH) {
      setError(`Mật khẩu cần tối thiểu ${PASSWORD_MIN_LENGTH} ký tự.`);
      return;
    }
    setPending(true);
    setError(null);
    try {
      const res = await apiPost<MessageResponse>("/auth/register", { name: String(form.get("fullname") ?? "").trim(), email, password });
      setSent({ email, message: res.message });
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setPending(false);
    }
  }

  if (sent) {
    return (
      <>
        <AuthHeading title="Kiểm tra hộp thư của bạn" subtitle={`Chúng tôi đã gửi liên kết xác thực tới ${sent.email}.`} />
        <div className="space-y-5">
          <Notice message={sent.message} />
          <p className="text-sm text-on-surface-variant">Liên kết có hiệu lực 24 giờ. Không thấy email? Hãy kiểm tra thư mục Spam.</p>
          <ResendVerification email={sent.email} />
          <Link href="/login" className="block text-center text-sm text-primary font-semibold hover:underline">
            Đến trang đăng nhập
          </Link>
        </div>
      </>
    );
  }

  return (
    <>
      <AuthHeading title="Tạo tài khoản DevHub" subtitle="Bắt đầu xây dựng Portfolio và CV chuyên nghiệp cho sự nghiệp lập trình viên của bạn." />

      <div className="space-y-6">
        <GithubButton label="Tiếp tục với GitHub" />
        <GoogleButton label="Tiếp tục với Google" />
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
