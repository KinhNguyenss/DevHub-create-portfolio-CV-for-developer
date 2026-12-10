import { Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { frontendOrigin } from '../common/frontend.js';
import type { Env } from '../config/env.js';

export const GITHUB_SCOPE = 'read:user user:email';

export interface GithubIdentity {
  githubId: string;
  login: string;
  name: string | null;
  bio: string | null;
  avatarUrl: string | null;
  htmlUrl: string;
  publicRepos: number;
  followers: number;
  /** Primary email, only if GitHub marks it verified. */
  verifiedEmail: string | null;
  accessToken: string;
  scope: string | null;
}

export class GithubOAuthError extends Error {}

const TIMEOUT_MS = 10_000;

@Injectable()
export class GithubOAuthService {
  constructor(@Inject(ConfigService) private readonly config: ConfigService<Env, true>) {}

  get redirectUri(): string {
    return `${frontendOrigin(this.config.get('FRONTEND_URL', { infer: true }))}/api/auth/github/callback`;
  }

  authorizeUrl(state: string): string {
    const params = new URLSearchParams({
      client_id: this.config.get('GITHUB_CLIENT_ID', { infer: true }),
      redirect_uri: this.redirectUri,
      scope: GITHUB_SCOPE,
      state,
      allow_signup: 'true',
    });
    return `https://github.com/login/oauth/authorize?${params}`;
  }

  async exchangeCode(code: string): Promise<GithubIdentity> {
    const tokenRes = await fetch('https://github.com/login/oauth/access_token', {
      method: 'POST',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        client_id: this.config.get('GITHUB_CLIENT_ID', { infer: true }),
        client_secret: this.config.get('GITHUB_CLIENT_SECRET', { infer: true }),
        code,
        redirect_uri: this.redirectUri,
      }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    const tokenBody = (await tokenRes.json().catch(() => ({}))) as { access_token?: string; scope?: string };
    if (!tokenRes.ok || !tokenBody.access_token) throw new GithubOAuthError('Code exchange failed');
    const accessToken = tokenBody.access_token;

    const user = await this.api<{
      id: number;
      login: string;
      name: string | null;
      bio: string | null;
      avatar_url: string | null;
      html_url: string;
      public_repos: number;
      followers: number;
    }>('/user', accessToken);
    const emails = await this.api<Array<{ email: string; primary: boolean; verified: boolean }>>('/user/emails', accessToken).catch(() => []);
    const primary = emails.find((e) => e.primary && e.verified) ?? null;

    return {
      githubId: String(user.id),
      login: user.login,
      name: user.name,
      bio: user.bio,
      avatarUrl: user.avatar_url,
      htmlUrl: user.html_url,
      publicRepos: user.public_repos ?? 0,
      followers: user.followers ?? 0,
      verifiedEmail: primary ? primary.email.toLowerCase() : null,
      accessToken,
      scope: tokenBody.scope ?? null,
    };
  }

  private async api<T>(path: string, token: string): Promise<T> {
    const res = await fetch(`https://api.github.com${path}`, {
      headers: { Accept: 'application/vnd.github+json', Authorization: `Bearer ${token}`, 'X-GitHub-Api-Version': '2022-11-28', 'User-Agent': 'DevHub' },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!res.ok) throw new GithubOAuthError(`GitHub API ${path} responded ${res.status}`);
    return (await res.json()) as T;
  }
}
