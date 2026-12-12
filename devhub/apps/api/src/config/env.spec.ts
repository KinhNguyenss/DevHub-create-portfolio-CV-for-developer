import { testEnv } from '../../test/test-env.js';
import { validateEnv } from './env.js';

describe('validateEnv', () => {
  it('accepts a complete environment and applies defaults', () => {
    const env = validateEnv({ ...testEnv, AI_PROVIDER: undefined });
    expect(env.AI_PROVIDER).toBe('auto');
    expect(env.API_PORT).toBe(4000);
    expect(env.AI_DAILY_LIMIT_PER_USER).toBe(10);
  });

  it('treats empty strings as missing', () => {
    expect(() => validateEnv({ ...testEnv, JWT_SECRET: '' })).toThrow(/JWT_SECRET/);
  });

  it('names missing variables without echoing any value', () => {
    const leaky = 'super-secret-value-that-must-not-appear';
    let message = '';
    try {
      validateEnv({ ...testEnv, DATABASE_URL: leaky, GITHUB_CLIENT_ID: undefined });
    } catch (e) {
      message = (e as Error).message;
    }
    expect(message).toContain('DATABASE_URL');
    expect(message).toContain('GITHUB_CLIENT_ID');
    expect(message).not.toContain(leaky);
  });

  it('rejects an encryption key that is not 32 bytes', () => {
    expect(() => validateEnv({ ...testEnv, TOKEN_ENCRYPTION_KEY: Buffer.alloc(16).toString('base64') })).toThrow(/TOKEN_ENCRYPTION_KEY/);
  });

  it('requires a model name when an AI key is set', () => {
    expect(() => validateEnv({ ...testEnv, GROQ_API_KEY: 'gsk_x' })).toThrow(/GROQ_MODEL/);
    expect(validateEnv({ ...testEnv, GROQ_API_KEY: 'gsk_x', GROQ_MODEL: 'm' }).GROQ_MODEL).toBe('m');
  });

  it('Google sign-in is optional, but its id and secret come as a pair', () => {
    expect(validateEnv({ ...testEnv, GOOGLE_CLIENT_ID: undefined, GOOGLE_CLIENT_SECRET: undefined }).GOOGLE_CLIENT_ID).toBeUndefined();
    expect(() => validateEnv({ ...testEnv, GOOGLE_CLIENT_SECRET: undefined })).toThrow(/GOOGLE_CLIENT_SECRET/);
    expect(() => validateEnv({ ...testEnv, GOOGLE_CLIENT_ID: '' })).toThrow(/GOOGLE_CLIENT_ID/);
  });
});
