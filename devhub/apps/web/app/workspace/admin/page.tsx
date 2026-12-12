"use client";

import { useEffect, useState } from "react";
import type { AdminPortfolioRow, AdminStats, AdminUserRow, ModerationAction, ModerationLogRow, Page } from "@devhub/shared-types";
import { TemplateAdmin } from "@/components/admin/template-admin";
import { Button, Notice } from "@/components/portfolio/fields";
import { Card, PageHeader } from "@/components/workspace/page-header";
import { errorMessage } from "@/lib/api";
import { STATUS_LABELS } from "@/lib/portfolio";
import { authRequest, useSession } from "@/lib/session";

type Tab = "overview" | "users" | "portfolios" | "templates" | "log";
const TABS: Array<{ key: Tab; label: string }> = [
  { key: "overview", label: "Tổng quan" },
  { key: "users", label: "Người dùng" },
  { key: "portfolios", label: "Portfolio" },
  { key: "templates", label: "Mẫu giao diện" },
  { key: "log", label: "Nhật ký kiểm duyệt" },
];

const USER_STATUS: Record<AdminUserRow["status"], string> = {
  unverified: "Chưa xác thực",
  active: "Hoạt động",
  locked: "Đã khóa",
  deleted: "Đã xóa",
};

const ACTION_LABELS: Record<ModerationAction, string> = {
  hide_portfolio: "Ẩn portfolio",
  restore_portfolio: "Bỏ ẩn portfolio",
  lock_user: "Khóa tài khoản",
  unlock_user: "Mở khóa tài khoản",
  update_template: "Cập nhật mẫu",
};

const input =
  "h-9 px-3 rounded-lg bg-surface-container-lowest border border-surface-variant focus:border-primary focus:ring-1 focus:ring-primary text-sm text-on-surface";
const fmt = (iso: string) => new Date(iso).toLocaleString("vi-VN", { dateStyle: "short", timeStyle: "short" });

/** Loads a JSON resource for the current key; stale responses are dropped. */
function useLoad<T>(path: string, version: number): { data: T | null; error: string | null } {
  const [state, setState] = useState<{ key: string; data: T | null; error: string | null } | null>(null);
  const key = `${path}#${version}`;
  useEffect(() => {
    let active = true;
    authRequest<T>(path).then(
      (data) => active && setState({ key, data, error: null }),
      (err: unknown) => active && setState({ key, data: null, error: errorMessage(err) }),
    );
    return () => {
      active = false;
    };
  }, [path, key]);
  const current = state?.key === key ? state : null;
  return { data: current?.data ?? null, error: current?.error ?? null };
}

export default function AdminPage() {
  const { user } = useSession();
  const [tab, setTab] = useState<Tab>("overview");

  if (user && user.role !== "admin") {
    return (
      <div className="w-full max-w-[1240px] mx-auto p-8">
        <Notice kind="error">Bạn không có quyền truy cập trang quản trị.</Notice>
      </div>
    );
  }

  return (
    <div className="w-full max-w-[1240px] mx-auto p-8 space-y-6">
      <PageHeader title="Quản trị" description="Theo dõi hệ thống, kiểm duyệt portfolio và quản lý tài khoản. Mọi thao tác đều được ghi vào nhật ký." />
      <div className="flex flex-wrap gap-2" role="tablist">
        {TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            role="tab"
            aria-selected={tab === t.key}
            onClick={() => setTab(t.key)}
            className={`px-4 py-2 rounded-lg text-sm font-medium ${tab === t.key ? "bg-primary text-on-primary" : "bg-surface-container-high hover:bg-surface-container-highest"}`}
          >
            {t.label}
          </button>
        ))}
      </div>
      {tab === "overview" && <Overview />}
      {tab === "users" && <Users selfId={user?.id ?? ""} />}
      {tab === "portfolios" && <Portfolios />}
      {tab === "templates" && <TemplateAdmin />}
      {tab === "log" && <Log />}
    </div>
  );
}

function Stat({ label, value, sub }: { label: string; value: number; sub?: string }) {
  return (
    <div className="p-5 rounded-xl bg-surface-container-low border border-surface-container">
      <div className="text-3xl font-semibold tabular-nums">{value.toLocaleString("vi-VN")}</div>
      <div className="text-sm text-on-surface mt-1">{label}</div>
      {sub && <div className="text-xs text-on-surface-variant mt-0.5">{sub}</div>}
    </div>
  );
}

function Overview() {
  const { data: s, error } = useLoad<AdminStats>("/admin/stats", 0);
  if (error) return <Notice kind="error">{error}</Notice>;
  if (!s) return <p className="text-sm text-on-surface-variant">Đang tải…</p>;
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      <Stat label="Người dùng" value={s.users.total} sub={`${s.users.active} hoạt động · ${s.users.unverified} chưa xác thực · +${s.users.newLast7Days} trong 7 ngày`} />
      <Stat label="Tài khoản bị khóa / đã xóa" value={s.users.locked + s.users.deleted} sub={`${s.users.locked} khóa · ${s.users.deleted} chờ xóa vĩnh viễn`} />
      <Stat label="Portfolio công khai" value={s.portfolios.public} sub={`${s.portfolios.total} tổng · ${s.portfolios.published} đã xuất bản · ${s.portfolios.hidden} bị ẩn`} />
      <Stat label="CV" value={s.cvs} />
      <Stat label="Lượt xem 7 ngày" value={s.views.last7Days} sub={`${s.views.last30Days.toLocaleString("vi-VN")} lượt trong 30 ngày`} />
      <Stat label="Lượt gọi AI hôm nay" value={s.ai.today} sub={`${s.ai.failedToday} lỗi`} />
    </div>
  );
}

function Pager({ page, total, pageSize, onPage }: { page: number; total: number; pageSize: number; onPage: (p: number) => void }) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  return (
    <div className="flex items-center justify-between text-xs text-on-surface-variant pt-2">
      <span>{total.toLocaleString("vi-VN")} kết quả</span>
      <div className="flex items-center gap-2">
        <Button onClick={() => onPage(page - 1)} disabled={page <= 1}>‹ Trước</Button>
        <span>Trang {page}/{pages}</span>
        <Button onClick={() => onPage(page + 1)} disabled={page >= pages}>Sau ›</Button>
      </div>
    </div>
  );
}

/** Inline "reason" form used before hiding a portfolio or locking a user. */
function ReasonForm({ title, confirm, onSubmit, onCancel }: { title: string; confirm: string; onSubmit: (reason: string) => Promise<void>; onCancel: () => void }) {
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <form
      className="rounded-lg border border-error/40 p-4 space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        setBusy(true);
        void onSubmit(reason.trim()).finally(() => setBusy(false));
      }}
    >
      <p className="text-sm font-medium">{title}</p>
      <textarea
        className="w-full min-h-20 p-3 rounded-lg bg-surface-container-lowest border border-surface-variant text-sm"
        placeholder="Lý do (người dùng sẽ thấy lý do này)"
        aria-label="Lý do"
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        minLength={5}
        maxLength={500}
        required
      />
      <div className="flex gap-2">
        <Button variant="danger" type="submit" disabled={busy || reason.trim().length < 5}>{busy ? "Đang xử lý…" : confirm}</Button>
        <Button onClick={onCancel} disabled={busy}>Hủy</Button>
      </div>
    </form>
  );
}

function Users({ selfId }: { selfId: string }) {
  const [q, setQ] = useState("");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [version, setVersion] = useState(0);
  const [locking, setLocking] = useState<AdminUserRow | null>(null);
  const [message, setMessage] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const { data, error } = useLoad<Page<AdminUserRow>>(`/admin/users?page=${page}${query ? `&q=${encodeURIComponent(query)}` : ""}`, version);

  async function setLocked(u: AdminUserRow, locked: boolean, reason?: string) {
    try {
      await authRequest<AdminUserRow>(`/admin/users/${u.id}/lock`, { method: "PATCH", body: { locked, reason } });
      setMessage({ kind: "ok", text: locked ? `Đã khóa tài khoản ${u.email}.` : `Đã mở khóa tài khoản ${u.email}.` });
      setLocking(null);
      setVersion((v) => v + 1);
    } catch (err) {
      setMessage({ kind: "error", text: errorMessage(err) });
    }
  }

  return (
    <Card>
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          setPage(1);
          setQuery(q.trim());
        }}
      >
        <input className={`${input} flex-1`} placeholder="Tìm theo email, tên hoặc GitHub" aria-label="Tìm người dùng" value={q} onChange={(e) => setQ(e.target.value)} maxLength={100} />
        <Button type="submit">Tìm</Button>
      </form>
      {message && <Notice kind={message.kind} onClose={() => setMessage(null)}>{message.text}</Notice>}
      {locking && (
        <ReasonForm
          title={`Khóa tài khoản ${locking.email}? Người dùng bị đăng xuất, không đăng nhập được và mọi portfolio công khai bị gỡ.`}
          confirm="Khóa tài khoản"
          onSubmit={(reason) => setLocked(locking, true, reason)}
          onCancel={() => setLocking(null)}
        />
      )}
      {error && <Notice kind="error">{error}</Notice>}
      {!data ? (
        <p className="text-sm text-on-surface-variant">Đang tải…</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-left text-xs text-on-surface-variant">
              <tr>
                <th className="py-2 pr-4 font-medium">Người dùng</th>
                <th className="py-2 pr-4 font-medium">Trạng thái</th>
                <th className="py-2 pr-4 font-medium">Portfolio</th>
                <th className="py-2 pr-4 font-medium">Ngày tạo</th>
                <th className="py-2 font-medium sr-only">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-surface-container">
              {data.items.map((u) => (
                <tr key={u.id}>
                  <td className="py-2 pr-4">
                    <div className="font-medium">{u.fullName}{u.role === "admin" && <span className="ml-2 text-[10px] px-1.5 py-0.5 rounded bg-primary/20 text-primary">ADMIN</span>}</div>
                    <div className="text-xs text-on-surface-variant">{u.email}{u.githubLogin && ` · @${u.githubLogin}`}</div>
                  </td>
                  <td className={`py-2 pr-4 ${u.status === "locked" ? "text-error" : ""}`}>{USER_STATUS[u.status]}</td>
                  <td className="py-2 pr-4 tabular-nums">{u.portfolios}</td>
                  <td className="py-2 pr-4 text-xs text-on-surface-variant">{fmt(u.createdAt)}</td>
                  <td className="py-2 text-right">
                    {u.id !== selfId && u.role !== "admin" && u.status !== "deleted" && (
                      u.status === "locked" ? (
                        <Button onClick={() => void setLocked(u, false)}>Mở khóa</Button>
                      ) : (
                        <Button variant="danger" onClick={() => (setLocking(u), setMessage(null))}>Khóa</Button>
                      )
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <Pager page={data.page} total={data.total} pageSize={data.pageSize} onPage={setPage} />
        </div>
      )}
    </Card>
  );
}

function Portfolios() {
  const [q, setQ] = useState("");
  const [query, setQuery] = useState("");
  const [onlyHidden, setOnlyHidden] = useState(false);
  const [page, setPage] = useState(1);
  const [version, setVersion] = useState(0);
  const [hiding, setHiding] = useState<AdminPortfolioRow | null>(null);
  const [message, setMessage] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const path = `/admin/portfolios?page=${page}${onlyHidden ? "&hidden=1" : ""}${query ? `&q=${encodeURIComponent(query)}` : ""}`;
  const { data, error } = useLoad<Page<AdminPortfolioRow>>(path, version);

  async function act(p: AdminPortfolioRow, action: "hide" | "restore", reason?: string) {
    try {
      await authRequest<AdminPortfolioRow>(`/admin/portfolios/${p.id}/${action}`, { method: "POST", body: action === "hide" ? { reason } : {} });
      setMessage({ kind: "ok", text: action === "hide" ? `Đã ẩn /${p.slug}. Chủ sở hữu đã nhận thông báo kèm lý do.` : `Đã bỏ ẩn /${p.slug}. Chủ sở hữu có thể công khai lại.` });
      setHiding(null);
      setVersion((v) => v + 1);
    } catch (err) {
      setMessage({ kind: "error", text: errorMessage(err) });
    }
  }

  return (
    <Card>
      <form
        className="flex flex-wrap gap-2 items-center"
        onSubmit={(e) => {
          e.preventDefault();
          setPage(1);
          setQuery(q.trim());
        }}
      >
        <input className={`${input} flex-1 min-w-60`} placeholder="Tìm theo đường dẫn, tên hoặc email chủ sở hữu" aria-label="Tìm portfolio" value={q} onChange={(e) => setQ(e.target.value)} maxLength={100} />
        <Button type="submit">Tìm</Button>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={onlyHidden} onChange={(e) => (setOnlyHidden(e.target.checked), setPage(1))} /> Chỉ portfolio bị ẩn
        </label>
      </form>
      {message && <Notice kind={message.kind} onClose={() => setMessage(null)}>{message.text}</Notice>}
      {hiding && (
        <ReasonForm
          title={`Ẩn portfolio /${hiding.slug}? Trang công khai sẽ trả về 404 và chủ sở hữu không thể công khai lại cho tới khi được bỏ ẩn.`}
          confirm="Ẩn portfolio"
          onSubmit={(reason) => act(hiding, "hide", reason)}
          onCancel={() => setHiding(null)}
        />
      )}
      {error && <Notice kind="error">{error}</Notice>}
      {!data ? (
        <p className="text-sm text-on-surface-variant">Đang tải…</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-left text-xs text-on-surface-variant">
              <tr>
                <th className="py-2 pr-4 font-medium">Portfolio</th>
                <th className="py-2 pr-4 font-medium">Chủ sở hữu</th>
                <th className="py-2 pr-4 font-medium">Trạng thái</th>
                <th className="py-2 pr-4 font-medium">Lượt xem</th>
                <th className="py-2 font-medium sr-only">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-surface-container">
              {data.items.map((p) => (
                <tr key={p.id}>
                  <td className="py-2 pr-4">
                    {p.isPublic && p.status === "published" ? (
                      <a href={`/${p.slug}`} target="_blank" rel="noopener noreferrer" className="font-medium text-primary hover:underline">/{p.slug} ↗</a>
                    ) : (
                      <span className="font-medium">/{p.slug}</span>
                    )}
                    <div className="text-xs text-on-surface-variant">{p.title}</div>
                  </td>
                  <td className="py-2 pr-4 text-xs">
                    <div>{p.owner.fullName}</div>
                    <div className="text-on-surface-variant">{p.owner.email}</div>
                  </td>
                  <td className={`py-2 pr-4 text-xs ${p.status === "hidden" ? "text-error" : ""}`}>
                    {STATUS_LABELS[p.status]}
                    {p.status === "published" && (p.isPublic ? " · Công khai" : " · Riêng tư")}
                    {p.hiddenReason && <div className="text-on-surface-variant">Lý do: {p.hiddenReason}</div>}
                  </td>
                  <td className="py-2 pr-4 tabular-nums">{p.viewCount}</td>
                  <td className="py-2 text-right">
                    {p.status === "hidden" ? (
                      <Button onClick={() => void act(p, "restore")}>Bỏ ẩn</Button>
                    ) : (
                      <Button variant="danger" onClick={() => (setHiding(p), setMessage(null))}>Ẩn</Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <Pager page={data.page} total={data.total} pageSize={data.pageSize} onPage={setPage} />
        </div>
      )}
    </Card>
  );
}

function Log() {
  const [page, setPage] = useState(1);
  const { data, error } = useLoad<Page<ModerationLogRow>>(`/admin/log?page=${page}`, 0);
  if (error) return <Notice kind="error">{error}</Notice>;
  if (!data) return <p className="text-sm text-on-surface-variant">Đang tải…</p>;
  return (
    <Card>
      {data.items.length === 0 ? (
        <p className="text-sm text-on-surface-variant">Chưa có thao tác kiểm duyệt nào.</p>
      ) : (
        <ul className="divide-y divide-surface-container">
          {data.items.map((r) => (
            <li key={r.id} className="py-3 text-sm">
              <div>
                <span className="font-medium">{ACTION_LABELS[r.action]}</span>{" "}
                <span className="text-on-surface-variant">
                  {r.targetType === "portfolio" ? `/${r.targetLabel ?? r.targetId}` : r.targetType === "template" ? (r.targetLabel ?? r.targetId) : (r.targetLabel ?? `${r.targetId.slice(0, 8)}…`)}
                </span>
              </div>
              {r.reason && <div className="text-xs text-on-surface-variant mt-0.5">{r.targetType === "template" ? r.reason : `Lý do: ${r.reason}`}</div>}
              <div className="text-[11px] text-outline mt-0.5">{fmt(r.createdAt)} · bởi {r.admin ?? "(tài khoản đã xóa)"}</div>
            </li>
          ))}
        </ul>
      )}
      <Pager page={data.page} total={data.total} pageSize={data.pageSize} onPage={setPage} />
    </Card>
  );
}
