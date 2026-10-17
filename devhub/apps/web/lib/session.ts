import { useSyncExternalStore } from "react";
import type { AuthSession, AuthUser } from "@devhub/shared-types";
import { ApiError, apiPost, apiRequest, type ApiOptions } from "./api";

// Client-side session. The access token is kept in module memory only (never
// localStorage), so a page reload starts "unknown" and restores the session
// from the httpOnly refresh cookie via POST /api/auth/refresh.

export type SessionStatus = "unknown" | "authenticated" | "anonymous" | "offline";
export interface SessionState {
  status: SessionStatus;
  user: AuthUser | null;
}

const INITIAL: SessionState = { status: "unknown", user: null };
let state: SessionState = INITIAL;
let accessToken: string | null = null;
let expiresAt = 0;
let inflight: Promise<boolean> | null = null;
const listeners = new Set<() => void>();

function setState(next: SessionState) {
  state = next;
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useSession(): SessionState {
  return useSyncExternalStore(subscribe, () => state, () => INITIAL);
}

export function setSession(session: AuthSession) {
  accessToken = session.accessToken;
  expiresAt = Date.now() + session.expiresIn * 1000;
  setState({ status: "authenticated", user: session.user });
}

function clearSession(status: SessionStatus = "anonymous") {
  accessToken = null;
  expiresAt = 0;
  setState({ status, user: null });
}

/** Rotates the refresh cookie for a new access token. Concurrent callers share one request. */
export function refreshSession(): Promise<boolean> {
  inflight ??= apiPost<AuthSession>("/auth/refresh")
    .then((session) => {
      setSession(session);
      return true;
    })
    .catch((err: unknown) => {
      // A network/server failure is not a logout: keep the user on the page.
      if (err instanceof ApiError && (err.status === 401 || err.status === 403)) clearSession();
      else if (state.status !== "authenticated") setState({ status: "offline", user: null });
      return false;
    })
    .finally(() => {
      inflight = null;
    });
  return inflight;
}

/** True when a usable access token exists (refreshing it if it is about to expire). */
export async function ensureSession(): Promise<boolean> {
  if (accessToken && Date.now() < expiresAt - 30_000) return true;
  return refreshSession();
}

/** Authenticated API call; on 401 refreshes once and retries. */
export async function authRequest<T>(path: string, options: Omit<ApiOptions, "accessToken"> = {}): Promise<T> {
  if (!(await ensureSession())) throw new ApiError(401, "Phiên đăng nhập đã hết hạn");
  try {
    return await apiRequest<T>(path, { ...options, accessToken });
  } catch (err) {
    if (!(err instanceof ApiError && err.status === 401) || !(await refreshSession())) throw err;
    return apiRequest<T>(path, { ...options, accessToken });
  }
}

export async function logout() {
  await apiPost("/auth/logout").catch(() => undefined);
  clearSession();
}

/** Only same-site paths are allowed as a post-login destination (no open redirect). */
export function safeNext(next: string | null | undefined, fallback = "/workspace/overview"): string {
  return next && next.startsWith("/") && !next.startsWith("//") && !next.startsWith("/\\") ? next : fallback;
}
