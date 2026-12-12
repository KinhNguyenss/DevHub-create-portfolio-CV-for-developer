export const testEnv = {
  NODE_ENV: 'test',
  DATABASE_URL: 'postgresql://user:pw-not-real@localhost:5432/devhub_test',
  JWT_SECRET: 'test-jwt-secret-000000000000000000000000',
  JWT_REFRESH_SECRET: 'test-jwt-refresh-secret-0000000000000000',
  TOKEN_ENCRYPTION_KEY: Buffer.alloc(32, 1).toString('base64'),
  REVALIDATE_SECRET: 'test-revalidate-secret-00000000000000000',
  GITHUB_CLIENT_ID: 'test-client-id',
  GITHUB_CLIENT_SECRET: 'test-client-secret',
  GOOGLE_CLIENT_ID: 'test-google-client-id',
  GOOGLE_CLIENT_SECRET: 'test-google-client-secret',
  AI_PROVIDER: 'mock',
  FRONTEND_URL: 'http://localhost:3000',
};
