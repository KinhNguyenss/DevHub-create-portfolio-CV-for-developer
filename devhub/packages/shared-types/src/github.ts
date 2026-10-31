import { z } from 'zod';

/** FR: at most 6 featured repos; their READMEs feed the AI drafts. */
export const MAX_FEATURED_REPOS = 6;
/** A new sync is refused within this window after the last one. */
export const GITHUB_SYNC_COOLDOWN_MS = 10 * 60 * 1000;

export interface GithubRepoDto {
  id: string;
  name: string;
  fullName: string;
  description: string | null;
  htmlUrl: string;
  homepage: string | null;
  language: string | null;
  topics: string[];
  stars: number;
  forks: number;
  isFork: boolean;
  pushedAt: string | null;
  hasReadme: boolean;
  isFeatured: boolean;
  isVisible: boolean;
}

export interface GithubProfileDto {
  login: string;
  name: string | null;
  bio: string | null;
  avatarUrl: string | null;
  htmlUrl: string;
  publicRepos: number;
  followers: number;
  lastSyncedAt: string | null;
  /** When the next manual sync is allowed (null = now). */
  nextSyncAt: string | null;
  /** False when GitHub revoked the token: the user must reconnect. */
  tokenValid: boolean;
}

export type GithubOverview =
  | { connected: false }
  | { connected: true; profile: GithubProfileDto; repos: GithubRepoDto[] };

export const updateRepoSchema = z
  .object({ isFeatured: z.boolean().optional(), isVisible: z.boolean().optional() })
  .refine((v) => v.isFeatured !== undefined || v.isVisible !== undefined, { message: 'Không có thay đổi nào' });
export type UpdateRepoRequest = z.infer<typeof updateRepoSchema>;

export interface GithubLinkTicket {
  /** Short-lived ticket; open /api/auth/github?link=<ticket> to connect GitHub to this account. */
  ticket: string;
}
