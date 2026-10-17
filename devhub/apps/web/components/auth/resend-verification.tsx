"use client";

import { useState } from "react";
import type { MessageResponse } from "@devhub/shared-types";
import { apiPost, errorMessage } from "@/lib/api";

export function ResendVerification({ email }: { email: string }) {
  const [state, setState] = useState<{ pending: boolean; message: string | null }>({ pending: false, message: null });

  async function resend() {
    setState({ pending: true, message: null });
    try {
      const res = await apiPost<MessageResponse>("/auth/resend-verification", { email });
      setState({ pending: false, message: res.message });
    } catch (err) {
      setState({ pending: false, message: errorMessage(err) });
    }
  }

  return (
    <div className="text-sm text-on-surface-variant space-y-2">
      <button type="button" onClick={resend} disabled={state.pending || !email} className="text-primary font-semibold hover:underline disabled:opacity-60">
        {state.pending ? "Đang gửi…" : "Gửi lại email xác thực"}
      </button>
      {state.message && <p role="status">{state.message}</p>}
    </div>
  );
}
