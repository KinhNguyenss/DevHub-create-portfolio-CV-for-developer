"use client";

import { useState } from "react";
import { errorMessage } from "@/lib/api";
import { connectGithub } from "@/lib/github";

export function ConnectGithubButton() {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onClick() {
    setPending(true);
    setError(null);
    try {
      await connectGithub();
    } catch (err) {
      setError(errorMessage(err));
      setPending(false);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={onClick}
        disabled={pending}
        className="flex items-center justify-center gap-2 w-full py-3.5 rounded-xl bg-on-surface text-background font-semibold text-sm hover:opacity-90 disabled:opacity-60 disabled:cursor-wait"
      >
        {pending ? "Đang chuyển tới GitHub…" : "Kết nối với GitHub"}
      </button>
      {error && <p role="alert" className="text-sm text-error">{error}</p>}
    </>
  );
}
