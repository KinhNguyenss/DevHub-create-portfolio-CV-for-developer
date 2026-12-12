import type { ConfigService } from '@nestjs/config';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Env } from '../config/env.js';
import { GoogleOAuthError, GoogleOAuthService } from './google-oauth.service.js';

const CONFIG: Partial<Env> = { FRONTEND_URL: 'https://devhub.example', GOOGLE_CLIENT_ID: 'cid', GOOGLE_CLIENT_SECRET: 'csecret' };
const service = (over: Partial<Env> = {}) => {
  const values = { ...CONFIG, ...over };
  return new GoogleOAuthService({ get: (k: keyof Env) => values[k] } as unknown as ConfigService<Env, true>);
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

afterEach(() => vi.restoreAllMocks());

describe('GoogleOAuthService (FR-AUTH-04)', () => {
  it('is enabled only when both id and secret are configured', () => {
    expect(service().enabled).toBe(true);
    expect(service({ GOOGLE_CLIENT_SECRET: undefined }).enabled).toBe(false);
    expect(service({ GOOGLE_CLIENT_ID: undefined, GOOGLE_CLIENT_SECRET: undefined }).enabled).toBe(false);
  });

  it('builds the authorize URL with state, OpenID scopes and the proxied callback', () => {
    const url = new URL(service().authorizeUrl('st4te'));
    expect(url.origin + url.pathname).toBe('https://accounts.google.com/o/oauth2/v2/auth');
    expect(Object.fromEntries(url.searchParams)).toMatchObject({
      client_id: 'cid',
      redirect_uri: 'https://devhub.example/api/auth/google/callback',
      response_type: 'code',
      scope: 'openid email profile',
      state: 'st4te',
    });
  });

  it('exchanges the code and returns the verified identity', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = String(input);
      if (url === 'https://oauth2.googleapis.com/token') {
        const body = new URLSearchParams(String(init?.body));
        expect(Object.fromEntries(body)).toMatchObject({ code: 'c0de', client_secret: 'csecret', grant_type: 'authorization_code' });
        return json({ access_token: 'ya29.not-stored', id_token: 'x' });
      }
      if (url === 'https://openidconnect.googleapis.com/v1/userinfo') {
        expect(new Headers(init?.headers).get('Authorization')).toBe('Bearer ya29.not-stored');
        return json({ sub: '1234567890', email: 'Lan@Example.com', email_verified: true, name: ' Lan Nguyen ', picture: 'https://lh3.googleusercontent.com/a/x' });
      }
      throw new Error(`unexpected ${url}`);
    });
    await expect(service().exchangeCode('c0de')).resolves.toEqual({
      googleId: '1234567890',
      verifiedEmail: 'lan@example.com',
      name: 'Lan Nguyen',
      avatarUrl: 'https://lh3.googleusercontent.com/a/x',
    });
    expect(fetchSpy).toHaveBeenCalledTimes(2);
  });

  it('drops unverified emails and non-https pictures', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) =>
      String(input).includes('token') ? json({ access_token: 't' }) : json({ sub: '1', email: 'a@b.c', email_verified: 'false', picture: 'http://x/y' }),
    );
    await expect(service().exchangeCode('c')).resolves.toMatchObject({ verifiedEmail: null, avatarUrl: null, name: null });
  });

  it('fails cleanly when Google refuses the code', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(json({ error: 'invalid_grant' }, 400));
    await expect(service().exchangeCode('bad')).rejects.toBeInstanceOf(GoogleOAuthError);
  });
});
