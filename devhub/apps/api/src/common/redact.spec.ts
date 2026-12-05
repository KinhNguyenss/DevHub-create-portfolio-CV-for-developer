import { REDACTED, redact, redactString } from './redact.js';

const env = {
  GEMINI_API_KEY: 'AQ.fake-gemini-key-1234567890',
  DATABASE_URL: 'postgresql://owner:db-password-123@ep-x-pooler.neon.tech/db',
} as NodeJS.ProcessEnv;

describe('redactString', () => {
  it('removes the exact values of sensitive env vars', () => {
    expect(redactString(`calling with ${env.GEMINI_API_KEY}`, env)).toBe(`calling with ${REDACTED}`);
  });

  it('removes a database password even when it appears alone', () => {
    expect(redactString('auth failed for db-password-123', env)).not.toContain('db-password-123');
  });

  it('masks well-known key shapes and bearer tokens not present in env', () => {
    const out = redactString('Bearer abc.def.ghi gsk_ABCDEFGHIJKLMNOP re_1234567890abcdef', {});
    expect(out).not.toMatch(/abc\.def|gsk_A|re_12/);
  });

  it('masks passwords inside connection strings', () => {
    expect(redactString('postgres://u:hunter2hunter2@host/db', {})).toBe(`postgres://u:${REDACTED}@host/db`);
  });
});

describe('redact', () => {
  it('masks sensitive field names at any depth', () => {
    const out = redact({ headers: { authorization: 'x', cookie: 'y', accept: 'json' }, body: { password: 'p', name: 'n' } }, {});
    expect(out).toEqual({ headers: { authorization: REDACTED, cookie: REDACTED, accept: 'json' }, body: { password: REDACTED, name: 'n' } });
  });

  it('redacts error messages and stacks', () => {
    const out = redact(new Error(`boom ${env.GEMINI_API_KEY}`), env) as { message: string; stack: string };
    expect(out.message).toBe(`boom ${REDACTED}`);
    expect(out.stack).not.toContain(env.GEMINI_API_KEY);
  });
});
