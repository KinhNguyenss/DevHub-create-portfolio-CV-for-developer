import { normalizeSlug, SLUG_MAX_LENGTH, slugSchema } from '@devhub/shared-types';

describe('normalizeSlug', () => {
  it('turns Vietnamese titles into lowercase ASCII slugs', () => {
    expect(normalizeSlug('  Nguyễn Văn Đạt — Portfolio 2026! ')).toBe('nguyen-van-dat-portfolio-2026');
  });

  it('trims dashes on both ends and after the length cut', () => {
    expect(normalizeSlug('---abc---')).toBe('abc');
    const cut = normalizeSlug(`${'a'.repeat(SLUG_MAX_LENGTH - 1)} b`);
    expect(cut.endsWith('-')).toBe(false);
    expect(cut.length).toBeLessThanOrEqual(SLUG_MAX_LENGTH);
  });

  it('stays fast on long runs of separators (no ReDoS, CodeQL js/polynomial-redos)', () => {
    const start = performance.now();
    expect(normalizeSlug(`a${' '.repeat(200_000)}!b`)).toBe('a-b');
    expect(normalizeSlug('-'.repeat(200_000))).toBe('');
    expect(performance.now() - start).toBeLessThan(500);
  });
});

describe('slugSchema', () => {
  it.each(['forgot-password', 'reset-password', 'verify-email', 'admin'])('rejects reserved slug %s', (slug) => {
    expect(slugSchema.safeParse(slug).success).toBe(false);
  });

  it('accepts a normal slug', () => {
    expect(slugSchema.safeParse('nguyen-van-dat').success).toBe(true);
  });
});
