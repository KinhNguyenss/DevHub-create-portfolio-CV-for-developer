import type { AiKind, AiLanguage } from '@devhub/shared-types';

/** Public GitHub data sent to the model, after sanitize-input. */
export interface AiRepoInput {
  name: string;
  description: string | null;
  language: string | null;
  topics: string[];
  stars: number;
  forks: number;
  readme: string | null;
}

export interface AiInput {
  profile: { login: string; name: string | null; bio: string | null; followers: number; publicRepos: number };
  repos: AiRepoInput[];
}

export interface AiContext {
  kind: AiKind;
  language: AiLanguage;
  input: AiInput;
}
