import { decryptSecret, encryptSecret, hmacSha256, randomToken, safeEqual, sha256 } from './crypto.js';

const key = Buffer.alloc(32, 7).toString('base64');

describe('crypto', () => {
  it('randomToken is url-safe and unique', () => {
    const a = randomToken();
    expect(a).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(randomToken()).not.toBe(a);
  });

  it('hashes are deterministic hex', () => {
    expect(sha256('x')).toMatch(/^[0-9a-f]{64}$/);
    expect(sha256('x')).toBe(sha256('x'));
    expect(hmacSha256('k1', 'x')).not.toBe(hmacSha256('k2', 'x'));
  });

  it('safeEqual compares without throwing on length mismatch', () => {
    expect(safeEqual('abc', 'abc')).toBe(true);
    expect(safeEqual('abc', 'abd')).toBe(false);
    expect(safeEqual('abc', 'abcd')).toBe(false);
  });

  it('encrypts with a fresh IV and round-trips', () => {
    const a = encryptSecret('gho_secret', key);
    const b = encryptSecret('gho_secret', key);
    expect(a).not.toBe(b);
    expect(a).not.toContain('gho_secret');
    expect(decryptSecret(a, key)).toBe('gho_secret');
  });

  it('rejects tampered ciphertext and wrong keys', () => {
    const enc = encryptSecret('gho_secret', key);
    const [iv, tag, data] = enc.split('.');
    const flipped = Buffer.from(data!, 'base64url');
    flipped[0] = flipped[0]! ^ 1;
    expect(() => decryptSecret(`${iv}.${tag}.${flipped.toString('base64url')}`, key)).toThrow();
    expect(() => decryptSecret(enc, Buffer.alloc(32, 8).toString('base64'))).toThrow();
    expect(() => decryptSecret('garbage', key)).toThrow();
  });
});
