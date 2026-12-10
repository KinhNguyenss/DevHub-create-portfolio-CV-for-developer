"use client";

import { useMemo, useState } from "react";
import { ComingSoon, PageHeader } from "@/components/workspace/page-header";

interface Project {
  name: string;
  desc: string;
  stars: number;
  forks: number;
  lang: string;
  updatedAt: string; // ISO date
  featured: boolean;
  visible: boolean;
}

// Sample data until GitHub sync lands in stage 4; edits stay in memory only.
const SAMPLE_PROJECTS: Project[] = [
  { name: "distributed-cache-engine", desc: "Bộ nhớ đệm phân tán hỗ trợ LRU hai tầng, tuần tự hóa không cấp phát bộ nhớ.", stars: 2400, forks: 318, lang: "Rust", updatedAt: "2026-11-28", featured: true, visible: true },
  { name: "go-micro-auth", desc: "Microservice xác thực dùng Go và JWT, có sẵn giới hạn tần suất bằng Redis.", stars: 1200, forks: 145, lang: "Go", updatedAt: "2026-12-02", featured: true, visible: true },
  { name: "react-native-crypto-wallet", desc: "Ví tiền điện tử đa chuỗi trên di động.", stars: 890, forks: 84, lang: "TypeScript", updatedAt: "2026-10-15", featured: false, visible: true },
  { name: "k8s-auto-scaler-operator", desc: "Controller Kubernetes tự mở rộng pod theo metric từ Prometheus.", stars: 450, forks: 62, lang: "Go", updatedAt: "2026-09-03", featured: false, visible: false },
];

type Sort = "updated" | "stars" | "name";
const ALL_LANGS = "Tất cả ngôn ngữ";

export default function GithubProjectsPage() {
  const [projects, setProjects] = useState(SAMPLE_PROJECTS);
  const [query, setQuery] = useState("");
  const [lang, setLang] = useState(ALL_LANGS);
  const [sort, setSort] = useState<Sort>("updated");
  const [activeOnly, setActiveOnly] = useState(false);

  const languages = useMemo(() => [...new Set(projects.map((p) => p.lang))].sort(), [projects]);

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return projects
      .filter((p) => !activeOnly || p.visible)
      .filter((p) => lang === ALL_LANGS || p.lang === lang)
      .filter((p) => !q || `${p.name} ${p.desc} ${p.lang}`.toLowerCase().includes(q))
      .sort((a, b) =>
        sort === "stars" ? b.stars - a.stars : sort === "name" ? a.name.localeCompare(b.name) : b.updatedAt.localeCompare(a.updatedAt),
      );
  }, [projects, query, lang, sort, activeOnly]);

  const stats = {
    total: projects.length,
    visible: projects.filter((p) => p.visible).length,
    featured: projects.filter((p) => p.featured).length,
    languages: languages.length,
  };

  function toggle(name: string, key: "visible" | "featured") {
    setProjects((list) => list.map((p) => (p.name === name ? { ...p, [key]: !p[key] } : p)));
  }

  return (
    <div className="w-full max-w-[1240px] mx-auto p-8 space-y-8">
      <PageHeader
        title="Quản lý Dự án GitHub"
        description="Chọn, sắp xếp và làm nổi bật các kho mã nguồn sẽ hiển thị trên Portfolio và CV."
        actions={
          <button type="button" disabled className="flex items-center gap-2 px-4 py-2 rounded-lg bg-surface-container text-on-surface text-sm font-medium border border-surface-variant opacity-60 cursor-not-allowed">
            <span className="text-primary">↻</span> Đồng bộ GitHub <ComingSoon />
          </button>
        }
      />

      <p className="text-xs text-on-surface-variant bg-surface-container-low border border-surface-container rounded-lg px-4 py-3">
        Đang hiển thị <strong className="text-on-surface">dữ liệu mẫu</strong>. Dự án thật của bạn sẽ xuất hiện sau khi kết nối GitHub.
      </p>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Stat label="Tổng dự án" value={stats.total} />
        <Stat label="Đang hiển thị" value={stats.visible} accent="text-primary" />
        <Stat label="Dự án nổi bật" value={stats.featured} suffix={`/${stats.total}`} accent="text-secondary" />
        <Stat label="Ngôn ngữ" value={stats.languages} />
      </div>

      <div className="flex flex-col md:flex-row gap-4 items-center justify-between p-2 rounded-lg bg-surface-container-low border border-surface-container">
        <div className="flex-1 w-full relative">
          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant" aria-hidden="true">🔍</span>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="Tìm kiếm dự án"
            placeholder="Tìm theo tên, mô tả, ngôn ngữ..."
            className="w-full h-10 pl-9 pr-4 rounded-md bg-surface-container-lowest border border-transparent focus:border-primary/50 focus:ring-1 focus:ring-primary text-sm text-on-surface"
          />
        </div>
        <div className="flex items-center gap-3 w-full md:w-auto px-2">
          <select value={lang} onChange={(e) => setLang(e.target.value)} aria-label="Lọc theo ngôn ngữ" className="h-9 px-3 rounded-md bg-surface-container-highest border border-outline/30 text-sm text-on-surface min-w-[120px]">
            <option>{ALL_LANGS}</option>
            {languages.map((l) => <option key={l}>{l}</option>)}
          </select>
          <select value={sort} onChange={(e) => setSort(e.target.value as Sort)} aria-label="Sắp xếp" className="h-9 px-3 rounded-md bg-surface-container-highest border border-outline/30 text-sm text-on-surface">
            <option value="updated">Cập nhật gần nhất</option>
            <option value="stars">Nhiều sao nhất</option>
            <option value="name">Tên A–Z</option>
          </select>
          <label className="flex items-center gap-2 text-sm text-on-surface-variant cursor-pointer ml-2 whitespace-nowrap">
            <input type="checkbox" checked={activeOnly} onChange={(e) => setActiveOnly(e.target.checked)} className="w-4 h-4 rounded" />
            Chỉ hiện dự án đang bật
          </label>
        </div>
      </div>

      <div className="space-y-4">
        {shown.length === 0 && <p className="text-sm text-on-surface-variant text-center py-12">Không có dự án nào khớp bộ lọc.</p>}
        {shown.map((p) => (
          <div key={p.name} className={`flex flex-col md:flex-row md:items-center justify-between gap-6 p-5 rounded-xl border transition-all ${p.visible ? "bg-surface-container-lowest border-surface-container hover:border-primary/30 shadow-sm" : "bg-surface-container-lowest/50 border-surface-container/50 opacity-75"}`}>
            <div className="flex-1 flex gap-4">
              <button
                type="button"
                onClick={() => toggle(p.name, "featured")}
                aria-pressed={p.featured}
                aria-label={p.featured ? `Bỏ nổi bật ${p.name}` : `Đánh dấu nổi bật ${p.name}`}
                className={`w-10 h-10 shrink-0 rounded-lg flex items-center justify-center text-xl transition-colors ${p.featured ? "bg-secondary/10 text-secondary" : "bg-surface-container text-on-surface-variant hover:text-secondary"}`}
              >
                {p.featured ? "★" : "☆"}
              </button>
              <div className="space-y-2">
                <div className="flex items-center gap-3">
                  <h3 className="text-base font-semibold text-primary">{p.name}</h3>
                  {p.featured && <span className="font-mono text-[10px] text-secondary bg-secondary-container/20 px-2 py-0.5 rounded-full uppercase tracking-wider font-bold">Nổi bật</span>}
                </div>
                <p className="text-sm text-on-surface-variant leading-relaxed max-w-3xl">{p.desc}</p>
                <div className="flex items-center gap-4 pt-1 font-mono text-[11px] text-on-surface-variant">
                  <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-primary-fixed" /> {p.lang}</span>
                  <span>⭐ {p.stars.toLocaleString("vi-VN")}</span>
                  <span>⑂ {p.forks.toLocaleString("vi-VN")}</span>
                  <span>Cập nhật {p.updatedAt.split("-").reverse().join("/")}</span>
                </div>
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={p.visible}
              aria-label={`Hiển thị ${p.name} trên Portfolio`}
              onClick={() => toggle(p.name, "visible")}
              className="flex items-center gap-2 shrink-0 ml-14 md:ml-0"
            >
              <span className={`text-xs font-medium ${p.visible ? "text-on-surface" : "text-on-surface-variant"}`}>{p.visible ? "Hiển thị" : "Đã ẩn"}</span>
              <span className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${p.visible ? "bg-primary" : "bg-surface-variant"}`}>
                <span className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${p.visible ? "translate-x-[18px]" : "translate-x-1"}`} />
              </span>
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

function Stat({ label, value, suffix, accent = "text-on-surface" }: { label: string; value: number; suffix?: string; accent?: string }) {
  return (
    <div className="p-5 rounded-xl bg-surface-container-lowest border border-surface-container shadow-sm">
      <div className="text-on-surface-variant text-sm mb-2">{label}</div>
      <div className={`text-3xl font-bold ${accent}`}>
        {value}
        {suffix && <span className="text-lg text-outline">{suffix}</span>}
      </div>
    </div>
  );
}
