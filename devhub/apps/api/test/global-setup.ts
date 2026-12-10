import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

// Auth e2e tests need a real Postgres. Apply migrations once if one is configured.
export default function setup() {
  const url = process.env.TEST_DATABASE_URL;
  if (!url) return;
  const prisma = fileURLToPath(new URL('../../../node_modules/prisma/build/index.js', import.meta.url));
  execFileSync(process.execPath, [prisma, 'migrate', 'deploy'], {
    cwd: fileURLToPath(new URL('..', import.meta.url)),
    env: { ...process.env, DATABASE_URL: url, DIRECT_URL: url },
    stdio: ['ignore', 'ignore', 'inherit'],
  });
}
