import type { GithubLinkTicket } from "@devhub/shared-types";
import { authRequest, ensureSession } from "./session";

/** Messages for ?github=<code> (connect from the workspace) and ?error=<code> (sign in). */
export const GITHUB_RESULT_MESSAGES: Record<string, string> = {
  connected: "Đã kết nối GitHub. Đang đồng bộ dự án…",
  github_denied: "Bạn đã hủy kết nối GitHub.",
  github_state: "Phiên kết nối GitHub đã hết hạn. Vui lòng thử lại.",
  github_email: "Tài khoản GitHub cần có email chính đã xác thực.",
  github_taken: "Tài khoản GitHub này đã liên kết với một tài khoản DevHub khác (hoặc tài khoản của bạn đã liên kết GitHub khác).",
  github_deleted: "Tài khoản đã bị xóa.",
  github_locked: "Tài khoản đã bị quản trị viên khóa. Vui lòng liên hệ hỗ trợ.",
  github_failed: "Không kết nối được GitHub. Vui lòng thử lại sau.",
  link_expired: "Liên kết kết nối GitHub đã hết hạn. Vui lòng thử lại.",
};

/**
 * Signed in: attach GitHub to the current account (via a 5-minute link ticket).
 * Not signed in: sign in / sign up with GitHub.
 */
export async function connectGithub(): Promise<void> {
  let url = "/api/auth/github";
  if (await ensureSession()) {
    const { ticket } = await authRequest<GithubLinkTicket>("/auth/github/link-ticket", { method: "POST" });
    url += `?link=${encodeURIComponent(ticket)}`;
  }
  // A full navigation on purpose: /api/auth/github is an API redirect to GitHub, not a page.
  // eslint-disable-next-line @next/next/no-location-assign-relative-destination
  window.location.assign(url);
}
