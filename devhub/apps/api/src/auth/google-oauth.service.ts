import { Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { frontendOrigin } from '../common/frontend.js';
import type { Env } from '../config/env.js';

/** OpenID Connect: identity only. DevHub never calls Google APIs on the user's behalf. */
export const GOOGLE_SCOPE = 'openid email profile';

const AUTHORIZE_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const USERINFO_URL = 'https://openidconnect.googleapis.com/v1/userinfo';
const TIMEOUT_MS = 10_000;

export interface GoogleIdentity {
  /** Stable Google account id (`sub`). */
  googleId: string;
  /** Lower-cased; only present when Google says it is verified. */
  verifiedEmail: string | null;
  name: string | null;
  avatarUrl: string | null;
}

export class GoogleOAuthError extends Error {}

/**
 * FR-AUTH-04: "Sign in with Google" (authorization code flow).
 * The code is exchanged server-to-server over TLS, so the user info returned
 * with that access token comes straight from Google; the token itself is not stored.
 */
@Injectable()
export class GoogleOAuthService {
  constructor(@Inject(ConfigService) private readonly config: ConfigService<Env, true>) {}

  get enabled(): boolean {
    return Boolean(this.config.get('GOOGLE_CLIENT_ID', { infer: true }) && this.config.get('GOOGLE_CLIENT_SECRET', { infer: true }));
  }

  get redirectUri(): string {
    return `${frontendOrigin(this.config.get('FRONTEND_URL', { infer: true }))}/api/auth/google/callback`;
  }

  authorizeUrl(state: string): string {
    const params = new URLSearchParams({
      client_id: this.config.get('GOOGLE_CLIENT_ID', { infer: true }) ?? '',
      redirect_uri: this.redirectUri,
      response_type: 'code',
      scope: GOOGLE_SCOPE,
      state,
      prompt: 'select_account',
    });
    return `${AUTHORIZE_URL}?${params}`;
  }

  async exchangeCode(code: string): Promise<GoogleIdentity> {
    const tokenRes = await fetch(TOKEN_URL, {
      method: 'POST',
      headers: { Accept: 'application/json', 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: this.config.get('GOOGLE_CLIENT_ID', { infer: true }) ?? '',
        client_secret: this.config.get('GOOGLE_CLIENT_SECRET', { infer: true }) ?? '',
        redirect_uri: this.redirectUri,
        grant_type: 'authorization_code',
      }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    const token = (await tokenRes.json().catch(() => ({}))) as { access_token?: string };
    if (!tokenRes.ok || !token.access_token) throw new GoogleOAuthError('Code exchange failed');

    const infoRes = await fetch(USERINFO_URL, {
      headers: { Accept: 'application/json', Authorization: `Bearer ${token.access_token}` },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!infoRes.ok) throw new GoogleOAuthError(`userinfo responded ${infoRes.status}`);
    const info = (await infoRes.json()) as { sub?: string; email?: string; email_verified?: boolean | string; name?: string; picture?: string };
    if (!info.sub) throw new GoogleOAuthError('userinfo without sub');

    const verified = info.email_verified === true || info.email_verified === 'true';
    return {
      googleId: String(info.sub).slice(0, 64),
      verifiedEmail: verified && info.email ? info.email.toLowerCase() : null,
      name: info.name?.trim() || null,
      avatarUrl: info.picture?.startsWith('https://') ? info.picture : null,
    };
  }
}
