import { SENSITIVE_ENV_KEYS } from '../config/env.js';

export const REDACTED = '[REDACTED]';

const SENSITIVE_FIELD = /authorization|cookie|x-goog-api-key|token|secret|key|password|passwd/i;
const MAX_DEPTH = 6;

function sensitiveEnvValues(env: NodeJS.ProcessEnv): string[] {
  const values: string[] = [];
  for (const name of SENSITIVE_ENV_KEYS) {
    const v = env[name];
    if (!v || v.length < 8) continue;
    values.push(v);
    // Connection strings carry the password separately from the full URL.
    try {
      const pw = decodeURIComponent(new URL(v).password);
      if (pw.length >= 8) values.push(pw);
    } catch {
      // not a URL
    }
  }
  return values.sort((a, b) => b.length - a.length);
}

export function redactString(text: string, env: NodeJS.ProcessEnv = process.env): string {
  let out = text;
  for (const v of sensitiveEnvValues(env)) out = out.split(v).join(REDACTED);
  return out
    .replace(/(Bearer\s+)[A-Za-z0-9._~+/=-]+/gi, `$1${REDACTED}`)
    .replace(/\b(gsk_|re_|AIza)[A-Za-z0-9_-]{10,}/g, REDACTED)
    .replace(/(postgres(?:ql)?:\/\/[^:\s/]+:)[^@\s]+@/gi, `$1${REDACTED}@`)
    .replace(/(cloudinary:\/\/[^:\s]+:)[^@\s]+@/gi, `$1${REDACTED}@`);
}

export function redact(value: unknown, env: NodeJS.ProcessEnv = process.env, depth = 0): unknown {
  if (typeof value === 'string') return redactString(value, env);
  if (value === null || typeof value !== 'object') return value;
  if (depth >= MAX_DEPTH) return '[Object]';
  if (value instanceof Error) {
    return { name: value.name, message: redactString(value.message, env), stack: value.stack && redactString(value.stack, env) };
  }
  if (Array.isArray(value)) return value.map((v) => redact(v, env, depth + 1));
  return Object.fromEntries(
    Object.entries(value).map(([k, v]) => [k, SENSITIVE_FIELD.test(k) ? REDACTED : redact(v, env, depth + 1)]),
  );
}
