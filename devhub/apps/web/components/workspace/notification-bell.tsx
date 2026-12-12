"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import type { NotificationDto, NotificationList } from "@devhub/shared-types";
import { notificationApi, timeAgo } from "@/lib/notifications";
import { useSession } from "@/lib/session";

const POLL_MS = 60_000;
const SAFE_LINK = /^\/(?!\/)[\w\-/]*$/;

/** In-app notifications: unread badge, dropdown list, mark as read. */
export function NotificationBell() {
  const router = useRouter();
  const { status } = useSession();
  const [data, setData] = useState<NotificationList | null>(null);
  const [open, setOpen] = useState(false);
  const [now, setNow] = useState(0);
  const box = useRef<HTMLDivElement>(null);

  const refresh = useCallback(() => {
    notificationApi.list().then(setData, () => undefined);
  }, []);

  useEffect(() => {
    if (status !== "authenticated") return;
    let active = true;
    const tick = () => notificationApi.list().then((d) => active && setData(d), () => undefined);
    void tick();
    const id = setInterval(() => {
      if (document.visibilityState === "visible") void tick();
    }, POLL_MS);
    return () => {
      active = false;
      clearInterval(id);
    };
  }, [status]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  function toggle() {
    setNow(Date.now());
    setOpen((o) => !o);
    if (!open) refresh();
  }

  function openItem(n: NotificationDto) {
    if (!n.readAt) notificationApi.markRead([n.id]).then(setData, () => undefined);
    setOpen(false);
    if (n.link && SAFE_LINK.test(n.link)) router.push(n.link);
  }

  if (status !== "authenticated") return null;
  const unread = data?.unread ?? 0;

  return (
    <div className="relative" ref={box}>
      <button
        type="button"
        onClick={toggle}
        aria-expanded={open}
        aria-haspopup="true"
        aria-label={unread > 0 ? `Thông báo, ${unread} chưa đọc` : "Thông báo"}
        className="relative w-9 h-9 rounded-full flex items-center justify-center hover:bg-surface-container text-lg"
      >
        <span aria-hidden="true">🔔</span>
        {unread > 0 && (
          <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-error text-on-error text-[10px] font-bold flex items-center justify-center">
            {unread > 99 ? "99+" : unread}
          </span>
        )}
      </button>
      {open && (
        <div className="absolute right-0 mt-2 w-96 max-w-[90vw] rounded-xl bg-surface-container-low border border-surface-container shadow-2xl z-50">
          <div className="flex items-center justify-between px-4 py-3 border-b border-surface-container">
            <span className="text-sm font-semibold">Thông báo</span>
            {unread > 0 && (
              <button type="button" className="text-xs text-primary hover:underline" onClick={() => notificationApi.markRead().then(setData, () => undefined)}>
                Đánh dấu đã đọc tất cả
              </button>
            )}
          </div>
          <ul aria-label="Danh sách thông báo" className="max-h-[60vh] overflow-y-auto divide-y divide-surface-container">
            {!data ? (
              <li className="px-4 py-6 text-sm text-on-surface-variant">Đang tải…</li>
            ) : data.items.length === 0 ? (
              <li className="px-4 py-6 text-sm text-on-surface-variant">Chưa có thông báo nào.</li>
            ) : (
              data.items.map((n) => (
                <li key={n.id}>
                  <button type="button" onClick={() => openItem(n)} className={`w-full text-left px-4 py-3 hover:bg-surface-container ${n.readAt ? "opacity-70" : ""}`}>
                    <div className="flex items-start gap-2">
                      {!n.readAt && <span className="mt-1.5 w-2 h-2 rounded-full bg-primary shrink-0" role="img" aria-label="Chưa đọc" />}
                      <div className="min-w-0">
                        <div className="text-sm font-medium">{n.title}</div>
                        <div className="text-xs text-on-surface-variant mt-0.5 whitespace-pre-line">{n.body}</div>
                        <div className="text-[11px] text-outline mt-1">{timeAgo(n.createdAt, now)}</div>
                      </div>
                    </div>
                  </button>
                </li>
              ))
            )}
          </ul>
        </div>
      )}
    </div>
  );
}
