import { defineConfig } from 'vitest/config';
import { testEnv } from './test/test-env.js';

export default defineConfig({
  test: {
    globals: true,
    root: './',
    env: testEnv,
    include: ['**/*.spec.ts'],
  },
});
