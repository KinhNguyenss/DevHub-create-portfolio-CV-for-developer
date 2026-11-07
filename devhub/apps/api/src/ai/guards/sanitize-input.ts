import type { GithubProfile, GithubRepo } from '@prisma/client';
import type { AiKind } from '@devhub/shared-types';
import { AI_LIMITS } from '@devhub/shared-types';
import { redactSensitive } from '../../github/readme.js';
import type { AiInput, AiRepoInput } from '../types.js';
import { stripInjection } from './injection.js';

export const INPUT_LIMITS = { repos: 10, description: 300, bio: 300, readme: 1200, topics: 10 } as const;

// eslint-disable-next-line no-control-regex
const CONTROL = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F‪-‮⁦-⁩]/g;

/** Removes credentials/contacts, AI-directed instructions and invisible control characters, then clamps. */
export function cleanInputText(value: string | null | undefined, max: number): string | null {
  if (!value) return null;
  const text = stripInjection(redactSensitive(value.replace(CONTROL, ''))).replace(/[ \t]+/g, ' ').trim();
  return text ? text.slice(0, max) : null;
}

type ProfileLike = Pick<GithubProfile, 'login' | 'name' | 'bio' | 'followers' | 'publicRepos'>;
type RepoLike = Pick<GithubRepo, 'name' | 'description' | 'language' | 'topics' | 'stars' | 'forks' | 'readmeExcerpt' | 'isFeatured' | 'isVisible' | 'isFork'>;

/** Picks which repos the model sees: featured ones for project write-ups, the strongest visible ones otherwise. */
export function selectRepos(kind: AiKind, repos: RepoLike[]): RepoLike[] {
  const visible = repos.filter((r) => r.isVisible);
  const byStrength = (a: RepoLike, b: RepoLike) => Number(b.isFeatured) - Number(a.isFeatured) || b.stars - a.stars || a.name.localeCompare(b.name);
  if (kind === 'projects') {
    const featured = visible.filter((r) => r.isFeatured);
    return (featured.length ? featured : visible.filter((r) => !r.isFork)).sort(byStrength).slice(0, AI_LIMITS.maxProjects);
  }
  return [...visible].sort(byStrength).slice(0, INPUT_LIMITS.repos);
}

export function buildAiInput(kind: AiKind, profile: ProfileLike, repos: RepoLike[]): AiInput {
  return {
    profile: {
      login: profile.login,
      name: cleanInputText(profile.name, 100),
      bio: cleanInputText(profile.bio, INPUT_LIMITS.bio),
      followers: profile.followers,
      publicRepos: profile.publicRepos,
    },
    repos: selectRepos(kind, repos).map(
      (r): AiRepoInput => ({
        name: r.name,
        description: cleanInputText(r.description, INPUT_LIMITS.description),
        language: r.language,
        topics: r.topics.slice(0, INPUT_LIMITS.topics),
        stars: r.stars,
        forks: r.forks,
        readme: cleanInputText(r.readmeExcerpt, INPUT_LIMITS.readme),
      }),
    ),
  };
}
