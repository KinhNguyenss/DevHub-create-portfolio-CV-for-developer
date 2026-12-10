import type { ConfigService } from '@nestjs/config';
import type { Env } from '../config/env.js';
import { RevalidateService } from './revalidate.service.js';

const config = { get: (k: string) => ({ FRONTEND_URL: 'https://web.example/, http://localhost:3000', REVALIDATE_SECRET: 'secret-value' })[k] } as unknown as ConfigService<Env, true>;

describe('RevalidateService', () => {
  const fetchMock = vi.fn();
  beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
  });
  afterEach(() => vi.unstubAllGlobals());

  it('posts unique slugs to the first frontend origin with the secret header', async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 200 }));
    expect(await new RevalidateService(config).revalidate(['a', 'a', 'b'])).toBe(true);
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe('https://web.example/api/revalidate');
    expect(init.headers['x-revalidate-secret']).toBe('secret-value');
    expect(JSON.parse(init.body)).toEqual({ slugs: ['a', 'b'] });
  });

  it('never throws: HTTP errors and network failures return false', async () => {
    const svc = new RevalidateService(config);
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 401 }));
    expect(await svc.revalidate(['a'])).toBe(false);
    fetchMock.mockRejectedValueOnce(new TypeError('fetch failed'));
    expect(await svc.revalidate(['a'])).toBe(false);
    expect(await svc.revalidate([])).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
