import { CODE_LENGTH, CODE_PATTERN, newCode } from './share.service.js';

describe('short link codes', () => {
  it('are 7 unambiguous characters and do not repeat', () => {
    const codes = new Set(Array.from({ length: 2000 }, () => newCode()));
    expect(codes.size).toBe(2000);
    for (const c of codes) {
      expect(c).toHaveLength(CODE_LENGTH);
      expect(c).toMatch(CODE_PATTERN);
      expect(c).not.toMatch(/[0O1lI]/);
    }
  });

  it('pattern rejects anything else', () => {
    for (const bad of ['', 'abc', 'abcdefgh', 'abc def', 'abc0def', '../etc!']) expect(CODE_PATTERN.test(bad)).toBe(false);
  });
});
