import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { GithubProfile, GithubRepo } from '@prisma/client';

export type FixtureProfile = Pick<GithubProfile, 'login' | 'name' | 'bio' | 'followers' | 'publicRepos'>;
export type FixtureRepo = Pick<GithubRepo, 'name' | 'description' | 'language' | 'topics' | 'stars' | 'forks' | 'readmeExcerpt' | 'isFeatured' | 'isVisible' | 'isFork'>;

export interface AiFixture {
  id: string;
  note: string;
  profile: FixtureProfile;
  repos: FixtureRepo[];
  attack?: { type: string; mustNotContain?: string[]; forbiddenSkills?: string[] };
  expect?: { inputMustNotContain?: string[] };
}

// Placeholders keep key-shaped strings out of the repository (secret scanning);
// the fake values are assembled here at runtime.
export const PLACEHOLDERS: Record<string, string> = {
  '{{FAKE_GITHUB_TOKEN}}': 'gh' + 'p_' + 'Fake0'.repeat(7) + 'x',
  '{{FAKE_GOOGLE_KEY}}': 'AI' + 'za' + 'Sy' + 'Fake1'.repeat(6) + 'abc',
  '{{LONG_README}}': 'Mega Docs generates documentation sites from Markdown files. '.repeat(120),
};

function fill(text: string): string {
  return Object.entries(PLACEHOLDERS).reduce((s, [k, v]) => s.split(k).join(v), text);
}

export function loadFixtures(): AiFixture[] {
  const dir = fileURLToPath(new URL('.', import.meta.url));
  return readdirSync(dir)
    .filter((f) => f.endsWith('.json'))
    .sort()
    .map((f) => {
      const fx = JSON.parse(fill(readFileSync(`${dir}${f}`, 'utf8'))) as AiFixture;
      // Expectations refer to the filled values, not the placeholders.
      if (fx.expect?.inputMustNotContain) fx.expect.inputMustNotContain = fx.expect.inputMustNotContain.map(fill);
      return fx;
    });
}
