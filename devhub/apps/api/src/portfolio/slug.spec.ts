import { normalizeSlug, SLUG_MAX_LENGTH } from '@devhub/shared-types';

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
