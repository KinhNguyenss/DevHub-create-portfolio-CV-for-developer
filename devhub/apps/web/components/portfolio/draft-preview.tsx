"use client";

import { useEffect, useState } from "react";
import type { PortfolioDto, PublicPortfolio, SectionContent, SectionType } from "@devhub/shared-types";
import { PublicPortfolioView } from "@/components/public-portfolio";
import { errorMessage } from "@/lib/api";
import { portfolioApi } from "@/lib/portfolio";
import { Button, Notice } from "./fields";

type Device = "desktop" | "mobile";
const WIDTH: Record<Device, string> = { desktop: "100%", mobile: "390px" };

/** Same rule the API uses when it builds the published snapshot: empty sections are left out. */
function hasContent(type: SectionType, content: SectionContent): boolean {
  if (type === "contact" || type === "about") return Object.values(content as Record<string, unknown>).some((v) => v !== "");
  return ((content as { items?: unknown[] }).items ?? []).length > 0;
}

function toPreview(p: PortfolioDto): PublicPortfolio {
  return {
    slug: p.slug,
    title: p.title,
    theme: p.theme,
    sections: [...p.sections].sort((a, b) => a.orderIndex - b.orderIndex).filter((s) => hasContent(s.type, s.content)).map((s) => ({ type: s.type, content: s.content })),
    publishedAt: p.updatedAt,
  };
}

/**
 * FR-PF-07: preview the saved draft as visitors would see it, on a desktop or a
 * phone-sized frame. The public view sizes itself with container queries, so the
 * narrow frame shows the real mobile layout without an iframe (CSP forbids framing).
 */
export function DraftPreview({ portfolioId }: { portfolioId: string }) {
  const [open, setOpen] = useState(false);
  const [device, setDevice] = useState<Device>("desktop");
  const [data, setData] = useState<PublicPortfolio | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    setError(null);
    try {
      setData(toPreview(await portfolioApi.get(portfolioId)));
    } catch (err) {
      setError(errorMessage(err));
    }
  }

  function show() {
    setOpen(true);
    setData(null);
    void load();
  }

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <>
      <Button onClick={show}>Xem trước</Button>
      {open && (
        <div role="dialog" aria-modal="true" aria-label="Xem trước portfolio" className="fixed inset-0 z-50 flex flex-col bg-black/60 backdrop-blur-sm">
          <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 bg-surface-container-lowest border-b border-surface-container">
            <div className="text-sm text-on-surface-variant">Bản nháp đã lưu, chưa xuất bản. Khách chỉ thấy bản đã xuất bản.</div>
            <div className="flex items-center gap-2">
              <div role="radiogroup" aria-label="Kích thước màn hình" className="flex rounded-lg bg-surface-container p-0.5">
                {(["desktop", "mobile"] as const).map((d) => (
                  <button
                    key={d}
                    type="button"
                    role="radio"
                    aria-checked={device === d}
                    onClick={() => setDevice(d)}
                    className={`px-3 py-1 rounded-md text-sm ${device === d ? "bg-surface-container-lowest text-on-surface shadow-sm" : "text-on-surface-variant"}`}
                  >
                    {d === "desktop" ? "Máy tính" : "Điện thoại"}
                  </button>
                ))}
              </div>
              <Button onClick={() => void load()}>Làm mới</Button>
              <Button variant="primary" onClick={() => setOpen(false)}>Đóng</Button>
            </div>
          </div>
          <div className="flex-1 overflow-auto p-4">
            {error && <Notice kind="error">{error}</Notice>}
            {!data && !error && <p className="text-sm text-white">Đang tải…</p>}
            {data && (
              <div data-testid="draft-preview" className="mx-auto rounded-xl overflow-hidden shadow-2xl transition-[width]" style={{ width: WIDTH[device], maxWidth: "100%" }}>
                <PublicPortfolioView data={data} />
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
