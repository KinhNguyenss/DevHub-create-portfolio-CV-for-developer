import { readCookie } from './cookies.js';

describe('readCookie', () => {
  it('finds a cookie by exact name', () => {
    expect(readCookie('a=1; devhub_rt=abc; b=2', 'devhub_rt')).toBe('abc');
    expect(readCookie('xdevhub_rt=no; devhub_rt=yes', 'devhub_rt')).toBe('yes');
  });

  it('handles missing or malformed input', () => {
    expect(readCookie(undefined, 'a')).toBeUndefined();
    expect(readCookie('a', 'a')).toBeUndefined();
    expect(readCookie('a=%E0%A4%A', 'a')).toBeUndefined();
  });
});
