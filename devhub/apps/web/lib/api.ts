// Browser-side helper for calling the NestJS API through the same-origin proxy
// (/api/* is rewritten to API_INTERNAL_URL in next.config.ts). Cookies travel with
// the request, so no token is ever stored in JavaScript.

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

export async function apiPost<T>(path: string, body: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api${path}`, {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, NETWORK_ERROR);
  }

  const data: unknown = await res.json().catch(() => null);
  if (!res.ok) {
    // The API's exception filter always answers { statusCode, error, message }
    // and never leaks internals, so its message is safe to show.
    const message =
      res.status === 404
        ? "Tính năng này chưa sẵn sàng. Vui lòng quay lại sau."
        : typeof data === "object" && data !== null && "message" in data && typeof data.message === "string"
          ? data.message
          : NETWORK_ERROR;
    throw new ApiError(res.status, message);
  }
  return data as T;
}
