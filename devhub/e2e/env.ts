// Environment for the browser E2E run. Every value is fake except the throwaway
// database (E2E_DATABASE_URL), and AI always runs in mock mode: no real keys, ever.
// Default ports: the web build bakes API_INTERNAL_URL (localhost:4000) into its /api rewrite.
export const API_PORT = 4000;
export const WEB_PORT = 3000;
export const WEB_URL = `http://localhost:${WEB_PORT}`;
export const EMAIL_DOMAIN = 'e2e-browser.devhub.test';
export const USER = { name: 'Phạm Minh E2E', email: `dev@${EMAIL_DOMAIN}`, password: 'e2e-password-123' };
export const ADMIN = { name: 'Quản Trị E2E', email: `admin@${EMAIL_DOMAIN}`, password: 'e2e-admin-password-123' };

export function e2eEnv(): Record<string, string> {
  const db = process.env.E2E_DATABASE_URL;
  if (!db) throw new Error('Set E2E_DATABASE_URL to a throwaway Postgres database (never production).');
  return {
    NODE_ENV: 'test',
    DATABASE_URL: db,
    DIRECT_URL: db,
    API_PORT: String(API_PORT),
    FRONTEND_URL: WEB_URL,
    API_INTERNAL_URL: `http://localhost:${API_PORT}`,
    JWT_SECRET: 'e2e-jwt-secret-00000000000000000000000000',
    JWT_REFRESH_SECRET: 'e2e-jwt-refresh-secret-000000000000000000',
    TOKEN_ENCRYPTION_KEY: Buffer.alloc(32, 7).toString('base64'),
    REVALIDATE_SECRET: 'e2e-revalidate-secret-0000000000000000000',
    GITHUB_CLIENT_ID: 'e2e-client-id',
    GITHUB_CLIENT_SECRET: 'e2e-client-secret',
    AI_PROVIDER: 'mock',
    NEXT_TELEMETRY_DISABLED: '1',
  };
}
