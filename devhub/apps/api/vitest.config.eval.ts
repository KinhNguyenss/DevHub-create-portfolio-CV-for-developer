import { existsSync } from 'node:fs';
import { defineConfig } from 'vitest/config';

// Tiers 4–5 (plan 12): real models, run by hand. Keys come from devhub/.env and are never printed.
if (existsSync('../../.env')) process.loadEnvFile('../../.env');

export default defineConfig({
  test: {
    globals: true,
    root: './',
    include: ['test/ai-eval/**/*.eval.ts'],
    testTimeout: 30 * 60_000,
    fileParallelism: false,
  },
});
