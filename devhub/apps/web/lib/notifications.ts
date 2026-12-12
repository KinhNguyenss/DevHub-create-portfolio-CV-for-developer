import type { NotificationList } from "@devhub/shared-types";
import { authRequest } from "./session";

export const notificationApi = {
  list: () => authRequest<NotificationList>("/notifications"),
  markRead: (ids?: string[]) => authRequest<NotificationList>("/notifications/read", { method: "POST", body: ids ? { ids } : {} }),
};

/** "5 phút trước" style relative time in Vietnamese. */
export function timeAgo(iso: string, now = Date.now()): string {
  const t = Date.parse(iso);
  if (Number.isNaN(t)) return "";
  const s = Math.max(0, Math.round((now - t) / 1000));
  if (s < 60) return "vừa xong";
  const m = Math.round(s / 60);
  if (m < 60) return `${m} phút trước`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} giờ trước`;
  const d = Math.round(h / 24);
  if (d < 7) return `${d} ngày trước`;
  if (d < 30) return `${Math.floor(d / 7)} tuần trước`;
  return new Date(iso).toLocaleDateString("vi-VN");
}
