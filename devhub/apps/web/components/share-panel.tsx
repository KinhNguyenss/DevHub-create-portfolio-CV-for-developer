"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";
import type { ShareLinkDto } from "@devhub/shared-types";
import { Button, Notice } from "@/components/portfolio/fields";
import { errorMessage } from "@/lib/api";
import { authRequest } from "@/lib/session";

type Target = { portfolioId: string } | { cvId: string };

const query = (t: Target) => ("portfolioId" in t ? `portfolioId=${t.portfolioId}` : `cvId=${t.cvId}`);

/** FR-PUB-04: short link + QR for a portfolio or a CV. */
export function SharePanel({ target, note }: { target: Target; note?: string }) {
  const [link, setLink] = useState<ShareLinkDto | null>(null);
  const [qr, setQr] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const key = query(target);

  useEffect(() => {
    let active = true;
    authRequest<{ link: ShareLinkDto | null }>(`/share-links?${key}`).then(
      (res) => {
        if (!active) return;
        setLink(res.link);
        setLoaded(true);
      },
      (err: unknown) => active && (setError(errorMessage(err)), setLoaded(true)),
    );
    return () => {
      active = false;
    };
  }, [key]);

  const url = link ? `${window.location.origin}${link.path}` : null;

  useEffect(() => {
    if (!url) return;
    let active = true;
    QRCode.toDataURL(url, { width: 512, margin: 2, errorCorrectionLevel: "M" }).then((data) => active && setQr(data), () => undefined);
    return () => {
      active = false;
    };
  }, [url]);

  async function create() {
    setBusy(true);
    setError(null);
    try {
      setLink(await authRequest<ShareLinkDto>("/share-links", { method: "POST", body: target }));
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function revoke() {
    if (!link || !window.confirm("Thu hồi link? Ai đang giữ link hoặc mã QR này sẽ không mở được nữa.")) return;
    setBusy(true);
    try {
      await authRequest<void>(`/share-links/${link.code}`, { method: "DELETE" });
      setLink(null);
      setQr(null);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function copy() {
    if (!url) return;
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      setError("Không sao chép được. Hãy chọn và chép link thủ công.");
      return;
    }
    setError(null);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  return (
    <details className="rounded-xl bg-surface-container-low border border-surface-container p-5">
      <summary className="cursor-pointer text-sm font-semibold">🔗 Link rút gọn và mã QR</summary>
      <div className="mt-4 space-y-3">
        {error && <Notice kind="error">{error}</Notice>}
        {note && <p className="text-xs text-on-surface-variant">{note}</p>}
        {!loaded ? (
          <p className="text-sm text-on-surface-variant">Đang tải…</p>
        ) : !link ? (
          <Button variant="primary" onClick={() => void create()} disabled={busy}>Tạo link rút gọn</Button>
        ) : (
          <div className="flex flex-wrap items-start gap-5">
            {qr && (
              // eslint-disable-next-line @next/next/no-img-element -- generated data: URL
              <img src={qr} alt={`Mã QR dẫn tới ${url}`} width={160} height={160} className="rounded-lg bg-white" />
            )}
            <div className="space-y-2 min-w-0">
              <p className="font-mono text-sm break-all">{url}</p>
              <p className="text-xs text-on-surface-variant">{link.clicks} lượt mở</p>
              <div className="flex flex-wrap gap-2">
                <Button onClick={() => void copy()}>{copied ? "Đã chép ✓" : "Sao chép"}</Button>
                {qr && (
                  <a href={qr} download={`devhub-qr-${link.code}.png`} className="inline-flex items-center px-3 py-1.5 rounded-lg text-sm font-medium bg-surface-container-high hover:bg-surface-container-highest">
                    Tải mã QR
                  </a>
                )}
                <Button variant="danger" onClick={() => void revoke()} disabled={busy}>Thu hồi</Button>
              </div>
            </div>
          </div>
        )}
      </div>
    </details>
  );
}
