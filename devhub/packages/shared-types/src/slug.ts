import { z } from 'zod';

export const SLUG_MAX_LENGTH = 100;

export const RESERVED_SLUGS: ReadonlySet<string> = new Set([
  'admin', 'api', 'login', 'logout', 'register', 'auth', 'onboarding', 'workspace',
  'settings', 'health', 'static', '_next', 'favicon.ico', 'robots.txt', 'sitemap.xml',
  'about', 'help', 'privacy', 'terms', 'templates', 'u', 's',
  // Web routes that would shadow a portfolio at /{slug}.
  'forgot-password', 'reset-password', 'verify-email',
]);

/** Trims leading and trailing "-" in linear time (a `-+$` regex is quadratic on long dash runs). */
function trimDashes(s: string): string {
  let start = 0;
  let end = s.length;
  while (start < end && s[start] === '-') start++;
  while (end > start && s[end - 1] === '-') end--;
  return s.slice(start, end);
}

export function normalizeSlug(input: string): string {
  const dashed = input
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/gi, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-');
  return trimDashes(trimDashes(dashed).slice(0, SLUG_MAX_LENGTH));
}

export const slugSchema = z
  .string()
  .min(3)
  .max(SLUG_MAX_LENGTH)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Slug chỉ gồm chữ thường, số và dấu gạch ngang')
  .refine((s) => !RESERVED_SLUGS.has(s), 'Slug này đã được hệ thống dành riêng');
