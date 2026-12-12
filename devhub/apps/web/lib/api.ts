// Browser-side helper for calling the NestJS API through the same-origin proxy
// (/api/* is rewritten to API_INTERNAL_URL in next.config.ts). The refresh token
// is an httpOnly cookie; the short-lived access token lives only in memory
// (lib/session.ts) and is passed in explicitly.

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

const NETWORK_ERROR = "Không kết nối được máy chủ. Vui lòng thử lại sau.";
const RATE_LIMITED = "Bạn thao tác quá nhanh. Vui lòng đợi một lát rồi thử lại.";

export interface ApiOptions {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
  accessToken?: string | null;
}

export async function apiRequest<T>(path: string, { method = "GET", body, accessToken }: ApiOptions = {}): Promise<T> {
  const headers: Record<string, string> = {};
  const isForm = typeof FormData !== "undefined" && body instanceof FormData;
  // FormData sets its own multipart Content-Type (with the boundary).
  if (body !== undefined && !isForm) headers["Content-Type"] = "application/json";
  if (accessToken) headers.Authorization = `Bearer ${accessToken}`;

  let res: Response;
  try {
    res = await fetch(`/api${path}`, {
      method,
      credentials: "same-origin",
      cache: "no-store",
      headers,
      body: body === undefined ? undefined : isForm ? body : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, NETWORK_ERROR);
  }

  if (res.status === 204) return undefined as T;
  const data: unknown = await res.json().catch(() => null);
  if (!res.ok) {
    // The API's exception filter always answers { statusCode, error, message }
    // and never leaks internals, so its message is safe to show.
    const serverMessage =
      typeof data === "object" && data !== null && "message" in data && typeof data.message === "string" ? data.message : null;
    // Our own errors carry a Vietnamese message. A bare 404 ("Cannot GET …") means the API is older than the web app.
    const ours = serverMessage !== null && /[^ -~]/.test(serverMessage);
    const message = ours
      ? serverMessage
      : res.status === 404
        ? "Tính năng này chưa sẵn sàng. Vui lòng quay lại sau."
        : res.status === 429
          ? RATE_LIMITED
          : (serverMessage ?? NETWORK_ERROR);
    throw new ApiError(res.status, message);
  }
  return data as T;
}

export function apiPost<T>(path: string, body: unknown = {}): Promise<T> {
  return apiRequest<T>(path, { method: "POST", body });
}

export function errorMessage(err: unknown): string {
  return err instanceof ApiError ? err.message : "Đã có lỗi xảy ra. Vui lòng thử lại.";
}
