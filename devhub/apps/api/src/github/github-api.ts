// Thin GitHub REST client for sync. Errors are mapped to a few kinds the
// service can act on; response bodies are never logged (they may echo tokens).

export type GithubErrorKind = 'unauthorized' | 'rate_limited' | 'not_found' | 'unavailable';

export class GithubApiError extends Error {
  constructor(
    readonly kind: GithubErrorKind,
    readonly status: number,
  ) {
    super(`GitHub API error: ${kind} (${status})`);
  }
}

export interface GhUser {
  id: number;
  login: string;
  name: string | null;
  bio: string | null;
  avatar_url: string | null;
  html_url: string;
  public_repos: number;
  followers: number;
}

export interface GhRepo {
  id: number;
  name: string;
  full_name: string;
  description: string | null;
  html_url: string;
  homepage: string | null;
  language: string | null;
  topics?: string[];
  stargazers_count: number;
  forks_count: number;
  fork: boolean;
  private: boolean;
  archived?: boolean;
  pushed_at: string | null;
}

const BASE = 'https://api.github.com';
const TIMEOUT_MS = 10_000;
export const MAX_REPO_PAGES = 3; // 300 repos is plenty for a portfolio

export class GithubApi {
  constructor(private readonly token: string) {}

  private async request(path: string, accept = 'application/vnd.github+json'): Promise<Response> {
    let res: Response;
    try {
      res = await fetch(`${BASE}${path}`, {
        headers: { Accept: accept, Authorization: `Bearer ${this.token}`, 'X-GitHub-Api-Version': '2022-11-28', 'User-Agent': 'DevHub' },
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    } catch {
      throw new GithubApiError('unavailable', 0);
    }
    if (res.ok) return res;
    if (res.status === 401) throw new GithubApiError('unauthorized', 401);
    if (res.status === 404) throw new GithubApiError('not_found', 404);
    if (res.status === 429 || (res.status === 403 && res.headers.get('x-ratelimit-remaining') === '0')) throw new GithubApiError('rate_limited', res.status);
    throw new GithubApiError('unavailable', res.status);
  }

  async user(): Promise<GhUser> {
    return (await (await this.request('/user')).json()) as GhUser;
  }

  /** Public repos owned by the user, most recently pushed first. */
  async publicRepos(login: string): Promise<GhRepo[]> {
    const all: GhRepo[] = [];
    for (let page = 1; page <= MAX_REPO_PAGES; page++) {
      const res = await this.request(`/users/${encodeURIComponent(login)}/repos?type=owner&sort=pushed&per_page=100&page=${page}`);
      const batch = (await res.json()) as GhRepo[];
      all.push(...batch.filter((r) => !r.private));
      if (batch.length < 100) break;
    }
    return all;
  }

  /** Raw README text, or null when the repo has none. */
  async readme(fullName: string): Promise<string | null> {
    try {
      const res = await this.request(`/repos/${fullName.split('/').map(encodeURIComponent).join('/')}/readme`, 'application/vnd.github.raw+json');
      return (await res.text()).slice(0, 100_000);
    } catch (err) {
      if (err instanceof GithubApiError && err.kind === 'not_found') return null;
      throw err;
    }
  }
}
