import { parseCloudinaryUrl, signParams, sniffImage, transformedUrl, uploadImage } from './cloudinary.js';

describe('cloudinary helpers', () => {
  it('parses CLOUDINARY_URL and rejects anything else', () => {
    // Built at runtime so no credential-shaped literal sits in the repo (secret scanners).
    const fake = ['cloudinary:', '//', 'key-id', ':', 'not%2Fsecret', '@', 'demo-cloud'].join('');
    expect(parseCloudinaryUrl(fake)).toEqual({ cloudName: 'demo-cloud', apiKey: 'key-id', apiSecret: 'not/secret' });
    for (const bad of [undefined, '', 'https://x', 'cloudinary://@cloud', 'not a url']) expect(parseCloudinaryUrl(bad)).toBeNull();
  });

  it('signs like the Cloudinary docs example', () => {
    // https://cloudinary.com/documentation/authentication_signatures (example values from the docs)
    const sig = signParams({ timestamp: 1315060510, public_id: 'sample_image', eager: 'w_400,h_300,c_pad|w_260,h_200,c_crop' }, 'abcd');
    expect(sig).toBe('bfd09f95f331f558cbd1320e67aa8d488770583e');
  });

  it('sniffs the real image type from magic bytes', () => {
    expect(sniffImage(Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0]))).toBe('image/jpeg');
    expect(sniffImage(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0]))).toBe('image/png');
    expect(sniffImage(Buffer.concat([Buffer.from('RIFF'), Buffer.alloc(4), Buffer.from('WEBPVP8 ')]))).toBe('image/webp');
    expect(sniffImage(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script/></svg>'))).toBeNull();
    expect(sniffImage(Buffer.from('GIF89a'))).toBeNull();
    expect(sniffImage(Buffer.alloc(0))).toBeNull();
  });

  it('adds the delivery transformation', () => {
    expect(transformedUrl('https://res.cloudinary.com/c/image/upload/v1/devhub/a.jpg', 'w_400')).toBe('https://res.cloudinary.com/c/image/upload/w_400/v1/devhub/a.jpg');
  });

  it('uploads a signed multipart request and never sends the secret', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ secure_url: 'https://res.cloudinary.com/c/image/upload/v1/x.png', width: 10, height: 10, bytes: 99 })));
    vi.stubGlobal('fetch', fetchMock);
    try {
      const res = await uploadImage({ cloudName: 'c', apiKey: 'k', apiSecret: 'SECRET' }, Buffer.from([1, 2]), 'image/png', 'devhub/avatar');
      expect(res.bytes).toBe(99);
      const [url, init] = fetchMock.mock.calls[0]!;
      expect(url).toBe('https://api.cloudinary.com/v1_1/c/image/upload');
      const form = init.body as FormData;
      expect(form.get('api_key')).toBe('k');
      expect(form.get('folder')).toBe('devhub/avatar');
      expect(String(form.get('public_id'))).toMatch(/^[0-9a-f]{24}$/);
      expect(String(form.get('signature'))).toMatch(/^[0-9a-f]{40}$/);
      expect([...form.values()].some((v) => typeof v === 'string' && v.includes('SECRET'))).toBe(false);

      fetchMock.mockResolvedValueOnce(new Response('nope', { status: 401 }));
      await expect(uploadImage({ cloudName: 'c', apiKey: 'k', apiSecret: 'SECRET' }, Buffer.from([1]), 'image/png', 'f')).rejects.toThrow('HTTP 401');
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
