export type ProviderName = 'gemini' | 'groq' | 'mock';

export interface LlmMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface LlmRequest {
  system: string;
  /** Conversation after the system prompt; a repair attempt appends to it. */
  messages: LlmMessage[];
  jsonSchema: Record<string, unknown>;
  temperature: number;
  maxOutputTokens: number;
}

export interface LlmResponse {
  text: string;
  model: string;
  inputTokens?: number;
  outputTokens?: number;
}

export interface LlmProvider {
  readonly name: ProviderName;
  readonly model: string;
  generate(request: LlmRequest, signal: AbortSignal): Promise<LlmResponse>;
}

export type ProviderErrorCode = 'timeout' | 'rate_limited' | 'server' | 'auth' | 'bad_request' | 'empty' | 'network';

/** Messages never include response bodies or headers (they could echo keys). */
export class ProviderError extends Error {
  constructor(
    readonly code: ProviderErrorCode,
    readonly status = 0,
  ) {
    super(`LLM provider error: ${code}${status ? ` (${status})` : ''}`);
  }

  /** Plan 11.3: retry only 429 and 5xx. */
  get retryable(): boolean {
    return this.code === 'rate_limited' || this.code === 'server';
  }
}

export async function postJson(url: string, headers: Record<string, string>, body: unknown, signal: AbortSignal): Promise<unknown> {
  let res: Response;
  try {
    res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body), signal });
  } catch (err) {
    const name = (err as { name?: string })?.name;
    throw new ProviderError(name === 'TimeoutError' || name === 'AbortError' ? 'timeout' : 'network');
  }
  if (!res.ok) {
    const code: ProviderErrorCode = res.status === 429 ? 'rate_limited' : res.status >= 500 ? 'server' : res.status === 401 || res.status === 403 ? 'auth' : 'bad_request';
    throw new ProviderError(code, res.status);
  }
  try {
    return await res.json();
  } catch {
    throw new ProviderError('empty', res.status);
  }
}
