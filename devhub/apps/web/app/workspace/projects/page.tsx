"use client";

import Image from "next/image";
import { useCallback, useEffect, useMemo, useState } from "react";
import { MAX_FEATURED_REPOS, type GithubOverview, type GithubRepoDto } from "@devhub/shared-types";
import { PageHeader } from "@/components/workspace/page-header";
import { errorMessage } from "@/lib/api";
import { connectGithub, GITHUB_RESULT_MESSAGES } from "@/lib/github";
import { authRequest } from "@/lib/session";

type Sort = "updated" | "stars" | "name";
const ALL_LANGS = "Tất cả ngôn ngữ";
type Connected = Extract<GithubOverview, { connected: true }>;

const formatDate = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString("vi-VN") : "—");
const formatTime = (iso: string) => new Date(iso).toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" });

export default function GithubProjectsPage() {
  const [overview, setOverview] = useState<GithubOverview | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [connecting, setConnecting] = useState(false);

  const sync = useCallback(async () => {
    setSyncing(true);
    setNotice(null);
    try {
      const next = await authRequest<GithubOverview>("/github/sync", { method: "POST" });
      setOverview(next);
      if (next.connected) setNotice({ kind: "ok", text: `Đã đồng bộ ${next.repos.length} dự án công khai.` });
    } catch (err) {
      setNotice({ kind: "error", text: errorMessage(err) });
      authRequest<GithubOverview>("/github").then(setOverview, () => undefined);
    } finally {
      setSyncing(false);
    }
  }, []);

  useEffect(() => {
    // ?github=<code> is set by the API after the GitHub connect round trip.
    const code = new URLSearchParams(window.location.search).get("github");
    if (code) window.history.replaceState(null, "", window.location.pathname);
    let active = true;
    authRequest<GithubOverview>("/github").then(
      (data) => {
        if (!active) return;
        setOverview(data);
        if (code && code !== "connected") setNotice({ kind: "error", text: GITHUB_RESULT_MESSAGES[code] ?? GITHUB_RESULT_MESSAGES.github_failed });
        // First connection: pull the repos right away.
        if (data.connected && !data.profile.lastSyncedAt && data.profile.tokenValid) void sync();
      },
      (err: unknown) => active && setLoadError(errorMessage(err)),
    );
    return () => {
      active = false;
    };
  }, [sync]);

  async function onConnect() {
    setConnecting(true);
    try {
      await connectGithub();
    } catch (err) {
      setNotice({ kind: "error", text: errorMessage(err) });
      setConnecting(false);
    }
  }

  async function toggle(repo: GithubRepoDto, key: "isFeatured" | "isVisible") {
    if (!overview?.connected) return;
    const value = !repo[key];
    const patch = (list: GithubRepoDto[], v: boolean) => list.map((r) => (r.id === repo.id ? { ...r, [key]: v } : r));
    setOverview({ ...overview, repos: patch(overview.repos, value) });
    try {
      await authRequest<GithubRepoDto>(`/github/repos/${repo.id}`, { method: "PATCH", body: { [key]: value } });
    } catch (err) {
      setOverview((o) => (o?.connected ? { ...o, repos: patch(o.repos, !value) } : o));
      setNotice({ kind: "error", text: errorMessage(err) });
    }
  }

  if (loadError) return <Shell><Banner kind="error" text={loadError} /></Shell>;
  if (!overview) return <Shell><p className="text-sm text-on-surface-variant">Đang tải…</p></Shell>;

  if (!overview.connected) {
    return (
      <Shell>
        {notice && <Banner {...notice} />}
        <div className="p-10 rounded-xl bg-surface-container-lowest border border-surface-container text-center space-y-4">
          <div className="text-4xl">🐙</div>
          <h2 className="text-xl font-semibold">Kết nối GitHub để nhập dự án</h2>
          <p className="text-sm text-on-surface-variant max-w-lg mx-auto">
            DevHub chỉ đọc hồ sơ và các repo <strong>công khai</strong> (quyền <code className="font-mono text-xs">read:user</code>), không đọc mã nguồn riêng tư.
          </p>
          <button type="button" onClick={onConnect} disabled={connecting} className="px-5 py-2.5 rounded-lg bg-primary text-on-primary text-sm font-semibold disabled:opacity-60">
            {connecting ? "Đang chuyển tới GitHub…" : "Kết nối GitHub"}
          </button>
        </div>
      </Shell>
    );
  }

  return <ConnectedView overview={overview} notice={notice} syncing={syncing} connecting={connecting} onSync={sync} onConnect={onConnect} onToggle={toggle} />;
}

function ConnectedView({
  overview,
  notice,
  syncing,
  connecting,
  onSync,
  onConnect,
  onToggle,
}: {
  overview: Connected;
  notice: { kind: "ok" | "error"; text: string } | null;
  syncing: boolean;
  connecting: boolean;
  onSync: () => void;
  onConnect: () => void;
  onToggle: (repo: GithubRepoDto, key: "isFeatured" | "isVisible") => void;
}) {
  const { profile, repos } = overview;
  const [query, setQuery] = useState("");
  const [lang, setLang] = useState(ALL_LANGS);
  const [sort, setSort] = useState<Sort>("updated");
  const [activeOnly, setActiveOnly] = useState(false);

  const languages = useMemo(() => [...new Set(repos.map((p) => p.language).filter((l): l is string => Boolean(l)))].sort(), [repos]);
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return repos
      .filter((p) => !activeOnly || p.isVisible)
      .filter((p) => lang === ALL_LANGS || p.language === lang)
      .filter((p) => !q || `${p.name} ${p.description ?? ""} ${p.language ?? ""} ${p.topics.join(" ")}`.toLowerCase().includes(q))
      .sort((a, b) =>
        sort === "stars" ? b.stars - a.stars : sort === "name" ? a.name.localeCompare(b.name) : (b.pushedAt ?? "").localeCompare(a.pushedAt ?? ""),
      );
  }, [repos, query, lang, sort, activeOnly]);

  const featuredCount = repos.filter((p) => p.isFeatured).length;
  const coolingDown = Boolean(profile.nextSyncAt);

  return (
    <div className="w-full max-w-[1240px] mx-auto p-8 space-y-8">
      <PageHeader
        title="Quản lý Dự án GitHub"
        description="Chọn, sắp xếp và làm nổi bật các kho mã nguồn sẽ hiển thị trên Portfolio và CV."
        actions={
          <button
            type="button"
            onClick={onSync}
            disabled={syncing || coolingDown || !profile.tokenValid}
            title={coolingDown ? `Có thể đồng bộ lại lúc ${formatTime(profile.nextSyncAt!)}` : undefined}
            className="flex items-center gap-2 px-4 py-2 rounded-lg bg-surface-container text-on-surface text-sm font-medium border border-surface-variant hover:bg-surface-container-high disabled:opacity-60 disabled:cursor-not-allowed"
          >
            <span className={`text-primary ${syncing ? "animate-spin" : ""}`}>↻</span>
            {syncing ? "Đang đồng bộ…" : coolingDown ? `Đồng bộ lại lúc ${formatTime(profile.nextSyncAt!)}` : "Đồng bộ GitHub"}
          </button>
        }
      />

      {notice && <Banner {...notice} />}
      {!profile.tokenValid && (
        <div className="flex items-center justify-between gap-4 text-sm rounded-lg px-4 py-3 bg-error-container/20 text-error">
          <span>GitHub đã thu hồi quyền truy cập của DevHub. Kết nối lại để tiếp tục đồng bộ.</span>
          <button type="button" onClick={onConnect} disabled={connecting} className="shrink-0 font-semibold underline">
            Kết nối lại
          </button>
        </div>
      )}

      <div className="flex items-center gap-4 p-4 rounded-xl bg-surface-container-lowest border border-surface-container">
        {profile.avatarUrl && <Image src={profile.avatarUrl} alt="" width={48} height={48} className="w-12 h-12 rounded-full" />}
        <div className="flex-1 min-w-0">
          <a href={profile.htmlUrl} target="_blank" rel="noreferrer" className="font-semibold text-on-surface hover:text-primary">
            {profile.name ?? profile.login} <span className="text-on-surface-variant font-normal">@{profile.login}</span>
          </a>
          {profile.bio && <p className="text-sm text-on-surface-variant truncate">{profile.bio}</p>}
        </div>
        <div className="text-xs text-on-surface-variant text-right">
          <div>{profile.followers} người theo dõi</div>
          <div>Đồng bộ lần cuối: {profile.lastSyncedAt ? `${formatTime(profile.lastSyncedAt)} ${formatDate(profile.lastSyncedAt)}` : "chưa"}</div>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Stat label="Tổng dự án" value={repos.length} />
        <Stat label="Đang hiển thị" value={repos.filter((p) => p.isVisible).length} accent="text-primary" />
        <Stat label="Dự án nổi bật" value={featuredCount} suffix={`/${MAX_FEATURED_REPOS}`} accent="text-secondary" />
        <Stat label="Ngôn ngữ" value={languages.length} />
      </div>

      <div className="flex flex-col md:flex-row gap-4 items-center justify-between p-2 rounded-lg bg-surface-container-low border border-surface-container">
        <div className="flex-1 w-full relative">
          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant" aria-hidden="true">🔍</span>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="Tìm kiếm dự án"
            placeholder="Tìm theo tên, mô tả, ngôn ngữ, topic..."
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
        {repos.length === 0 && !syncing && <p className="text-sm text-on-surface-variant text-center py-12">Chưa có dự án công khai nào. Bấm “Đồng bộ GitHub” sau khi tạo repo.</p>}
        {repos.length > 0 && shown.length === 0 && <p className="text-sm text-on-surface-variant text-center py-12">Không có dự án nào khớp bộ lọc.</p>}
        {shown.map((p) => (
          <div key={p.id} className={`flex flex-col md:flex-row md:items-center justify-between gap-6 p-5 rounded-xl border transition-all ${p.isVisible ? "bg-surface-container-lowest border-surface-container hover:border-primary/30 shadow-sm" : "bg-surface-container-lowest/50 border-surface-container/50 opacity-75"}`}>
            <div className="flex-1 flex gap-4 min-w-0">
              <button
                type="button"
                onClick={() => onToggle(p, "isFeatured")}
                disabled={!p.isFeatured && featuredCount >= MAX_FEATURED_REPOS}
                aria-pressed={p.isFeatured}
                aria-label={p.isFeatured ? `Bỏ nổi bật ${p.name}` : `Đánh dấu nổi bật ${p.name}`}
                title={!p.isFeatured && featuredCount >= MAX_FEATURED_REPOS ? `Tối đa ${MAX_FEATURED_REPOS} dự án nổi bật` : undefined}
                className={`w-10 h-10 shrink-0 rounded-lg flex items-center justify-center text-xl transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${p.isFeatured ? "bg-secondary/10 text-secondary" : "bg-surface-container text-on-surface-variant hover:text-secondary"}`}
              >
                {p.isFeatured ? "★" : "☆"}
              </button>
              <div className="space-y-2 min-w-0">
                <div className="flex items-center gap-3 flex-wrap">
                  <a href={p.htmlUrl} target="_blank" rel="noreferrer" className="text-base font-semibold text-primary hover:underline">{p.name}</a>
                  {p.isFeatured && <span className="font-mono text-[10px] text-secondary bg-secondary-container/20 px-2 py-0.5 rounded-full uppercase tracking-wider font-bold">Nổi bật</span>}
                  {p.isFork && <span className="font-mono text-[10px] text-on-surface-variant bg-surface-container px-2 py-0.5 rounded-full">fork</span>}
                  {p.isFeatured && !p.hasReadme && <span className="font-mono text-[10px] text-on-surface-variant" title="README được lấy ở lần đồng bộ tiếp theo">chưa có README</span>}
                </div>
                {p.description && <p className="text-sm text-on-surface-variant leading-relaxed max-w-3xl">{p.description}</p>}
                <div className="flex items-center gap-4 pt-1 font-mono text-[11px] text-on-surface-variant flex-wrap">
                  {p.language && <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-primary-fixed" /> {p.language}</span>}
                  <span>⭐ {p.stars.toLocaleString("vi-VN")}</span>
                  <span>⑂ {p.forks.toLocaleString("vi-VN")}</span>
                  <span>Cập nhật {formatDate(p.pushedAt)}</span>
                </div>
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={p.isVisible}
              aria-label={`Hiển thị ${p.name} trên Portfolio`}
              onClick={() => onToggle(p, "isVisible")}
              className="flex items-center gap-2 shrink-0 ml-14 md:ml-0"
            >
              <span className={`text-xs font-medium ${p.isVisible ? "text-on-surface" : "text-on-surface-variant"}`}>{p.isVisible ? "Hiển thị" : "Đã ẩn"}</span>
              <span className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${p.isVisible ? "bg-primary" : "bg-surface-variant"}`}>
                <span className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${p.isVisible ? "translate-x-[18px]" : "translate-x-1"}`} />
              </span>
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="w-full max-w-[1240px] mx-auto p-8 space-y-8">
      <PageHeader title="Quản lý Dự án GitHub" description="Chọn, sắp xếp và làm nổi bật các kho mã nguồn sẽ hiển thị trên Portfolio và CV." />
      {children}
    </div>
  );
}

function Banner({ kind, text }: { kind: "ok" | "error"; text: string }) {
  return (
    <p role={kind === "error" ? "alert" : "status"} className={`text-sm rounded-lg px-4 py-3 ${kind === "error" ? "bg-error-container/20 text-error" : "bg-secondary-container/20 text-secondary"}`}>
      {text}
    </p>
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
