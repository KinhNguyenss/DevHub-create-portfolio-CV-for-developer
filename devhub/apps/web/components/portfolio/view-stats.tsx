"use client";

import { useEffect, useState } from "react";
import { VIEW_STATS_RANGES, type ViewStatsDto, type ViewStatsRange } from "@devhub/shared-types";
import { Notice } from "@/components/portfolio/fields";
import { errorMessage } from "@/lib/api";
import { portfolioApi } from "@/lib/portfolio";

const W = 640;
const H = 160;
const PAD_TOP = 18;
const PAD_BOTTOM = 20;

const dayLabel = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;

/** FR-PUB-05: views per day (Vietnam time), the owner's own visits excluded. */
export function ViewStats({ portfolioId }: { portfolioId: string }) {
  const [range, setRange] = useState<ViewStatsRange>(30);
  const [result, setResult] = useState<{ key: string; stats: ViewStatsDto | null; error: string | null } | null>(null);
  const [hover, setHover] = useState<number | null>(null);
  const key = `${portfolioId}:${range}`;

  useEffect(() => {
    let active = true;
    portfolioApi.views(portfolioId, range).then(
      (stats) => active && setResult({ key, stats, error: null }),
      (err: unknown) => active && setResult({ key, stats: null, error: errorMessage(err) }),
    );
    return () => {
      active = false;
    };
  }, [portfolioId, range, key]);

  const current = result?.key === key ? result : null;
  const stats = current?.stats ?? null;

  return (
    <details className="rounded-xl bg-surface-container-low border border-surface-container p-5">
      <summary className="cursor-pointer text-sm font-semibold">📈 Thống kê lượt xem</summary>
      <div className="mt-4 space-y-4">
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Khoảng thời gian">
          {VIEW_STATS_RANGES.map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => (setRange(r), setHover(null))}
              aria-pressed={r === range}
              className={`px-3 py-1 rounded-full text-xs font-medium ${r === range ? "bg-primary text-on-primary" : "bg-surface-container-high hover:bg-surface-container-highest"}`}
            >
              {r} ngày
            </button>
          ))}
        </div>

        {current?.error && <Notice kind="error">{current.error}</Notice>}
        {!current ? (
          <p className="text-sm text-on-surface-variant">Đang tải…</p>
        ) : stats ? (
          <>
            <div className="flex flex-wrap gap-8">
              <div>
                <div className="text-3xl font-semibold tabular-nums">{stats.rangeTotal.toLocaleString("vi-VN")}</div>
                <div className="text-xs text-on-surface-variant">lượt xem trong {range} ngày</div>
              </div>
              <div>
                <div className="text-3xl font-semibold tabular-nums">{stats.total.toLocaleString("vi-VN")}</div>
                <div className="text-xs text-on-surface-variant">tổng từ trước tới nay</div>
              </div>
            </div>
            <Chart stats={stats} hover={hover} onHover={setHover} />
            {stats.sources.length > 0 && (
              <div>
                <div className="text-xs font-medium text-on-surface-variant mb-1">Nguồn truy cập</div>
                <ul className="text-sm space-y-0.5">
                  {stats.sources.map((s) => (
                    <li key={s.source} className="flex justify-between max-w-xs gap-4">
                      <span className="truncate">{s.source === "direct" ? "Truy cập trực tiếp / QR" : s.source === "devhub" ? "Từ DevHub" : s.source}</span>
                      <span className="tabular-nums text-on-surface-variant">{s.count}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <p className="text-xs text-on-surface-variant">Không tính lượt xem của chính bạn khi đang đăng nhập. Mỗi trình duyệt chỉ được tính một lần mỗi ngày.</p>
          </>
        ) : null}
      </div>
    </details>
  );
}

function Chart({ stats, hover, onHover }: { stats: ViewStatsDto; hover: number | null; onHover: (i: number | null) => void }) {
  const n = stats.days.length;
  const max = Math.max(1, ...stats.days.map((d) => d.count));
  const slot = W / n;
  const gap = Math.min(2, slot * 0.25);
  const barW = Math.max(1, Math.min(28, slot - gap));
  const plotH = H - PAD_TOP - PAD_BOTTOM;
  const base = H - PAD_BOTTOM;
  const r = Math.min(4, barW / 2);
  const every = Math.ceil(n / 7);
  const active = hover === null ? null : stats.days[hover];

  return (
    <figure className="m-0">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto" role="img" aria-label={`Biểu đồ lượt xem ${n} ngày, cao nhất ${max} lượt một ngày`} onMouseLeave={() => onHover(null)}>
        <line x1={0} x2={W} y1={base} y2={base} className="stroke-surface-variant" strokeWidth={1} />
        <text x={0} y={10} className="fill-on-surface-variant" fontSize={10}>{max}</text>
        <line x1={0} x2={W} y1={PAD_TOP} y2={PAD_TOP} className="stroke-surface-container-high" strokeWidth={1} strokeDasharray="2 4" />
        {stats.days.map((d, i) => {
          const h = d.count === 0 ? 0 : Math.max(2, (d.count / max) * plotH);
          const x = i * slot + (slot - barW) / 2;
          const y = base - h;
          const rr = Math.min(r, h);
          // Rounded top corners only; the bar stays anchored to the baseline.
          const path = h === 0 ? "" : `M${x},${base} V${y + rr} Q${x},${y} ${x + rr},${y} H${x + barW - rr} Q${x + barW},${y} ${x + barW},${y + rr} V${base} Z`;
          return (
            <g key={d.date}>
              {path && <path d={path} className={hover === null || hover === i ? "fill-primary" : "fill-primary/40"} />}
              {/* Hit target spans the whole column, larger than the mark. */}
              <rect x={i * slot} y={0} width={slot} height={H} fill="transparent" onMouseEnter={() => onHover(i)} onFocus={() => onHover(i)} />
              {i % every === (n - 1) % every && (
                <text x={x + barW / 2} y={H - 6} textAnchor="middle" className="fill-on-surface-variant" fontSize={10}>{dayLabel(d.date)}</text>
              )}
            </g>
          );
        })}
      </svg>
      <figcaption className="mt-1 text-xs text-on-surface-variant h-4" aria-live="polite">
        {active ? `${dayLabel(active.date)}/${active.date.slice(0, 4)}: ${active.count} lượt xem` : "Rê chuột lên cột để xem số lượt theo ngày."}
      </figcaption>
      <details className="mt-2 text-xs">
        <summary className="cursor-pointer text-on-surface-variant">Xem dạng bảng</summary>
        <table className="mt-2 text-left">
          <thead>
            <tr><th className="pr-6 font-medium">Ngày</th><th className="font-medium">Lượt xem</th></tr>
          </thead>
          <tbody>
            {[...stats.days].reverse().map((d) => (
              <tr key={d.date}><td className="pr-6">{dayLabel(d.date)}/{d.date.slice(0, 4)}</td><td className="tabular-nums">{d.count}</td></tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}
