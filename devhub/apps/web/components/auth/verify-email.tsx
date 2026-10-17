"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { MessageResponse } from "@devhub/shared-types";
import { AuthHeading, FormError, Notice } from "@/components/auth/auth-form-parts";
import { apiPost, errorMessage } from "@/lib/api";

// The token is single-use: share one request per token so React's dev-mode
// double effect (and remounts) cannot burn it twice.
const requests = new Map<string, Promise<MessageResponse>>();
function verifyOnce(token: string) {
  let p = requests.get(token);
  if (!p) {
    p = apiPost<MessageResponse>("/auth/verify-email", { token });
    requests.set(token, p);
  }
  return p;
}

export function VerifyEmail({ token }: { token: string }) {
  const [result, setResult] = useState<{ ok: boolean; message: string } | null>(
    token ? null : { ok: false, message: "Liên kết không hợp lệ hoặc đã hết hạn" },
  );

  useEffect(() => {
    if (!token) return;
    let active = true;
    verifyOnce(token).then(
      (res) => active && setResult({ ok: true, message: res.message }),
      (err: unknown) => active && setResult({ ok: false, message: errorMessage(err) }),
    );
    return () => {
      active = false;
    };
  }, [token]);

  return (
    <>
      <AuthHeading title="Xác thực email" subtitle="Kích hoạt tài khoản DevHub của bạn." />
      <div className="space-y-5">
        {!result && <p className="text-sm text-on-surface-variant">Đang xác thực…</p>}
        {result?.ok && <Notice message={result.message} />}
        {result && !result.ok && <FormError message={`${result.message}. Hãy đăng nhập để yêu cầu gửi lại email xác thực.`} />}
        {result && (
          <Link href="/login" className="block text-center text-sm text-primary font-semibold hover:underline">
            Đến trang đăng nhập
          </Link>
        )}
      </div>
    </>
  );
}
