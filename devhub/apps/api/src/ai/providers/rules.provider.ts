import type { AiKind, AiLanguage, AiOutput } from '@devhub/shared-types';
import { AI_LIMITS } from '@devhub/shared-types';
import { allowedSkills } from '../guards/grounding.js';
import { canonicalTech } from '../guards/tech-dictionary.js';
import type { AiContext, AiInput, AiRepoInput } from '../types.js';

// Offline generator: no network, deterministic, always passes the output gate.
// Used when AI_PROVIDER=rules, when quota is exhausted, or when every LLM fails.

export const RULES_MODEL = 'rules-v1';

function topLanguages(input: AiInput, n = 3): string[] {
  const count = new Map<string, number>();
  for (const r of input.repos) if (r.language) {
    const name = canonicalTech(r.language) ?? r.language;
    count.set(name, (count.get(name) ?? 0) + 1);
  }
  return [...count.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, n).map(([l]) => l);
}

const list = (items: string[], lang: AiLanguage) =>
  items.length <= 1 ? (items[0] ?? '') : `${items.slice(0, -1).join(', ')} ${lang === 'vi' ? 'và' : 'and'} ${items.at(-1)}`;

function summary(input: AiInput, lang: AiLanguage): string {
  const langs = topLanguages(input);
  const names = input.repos.slice(0, 3).map((r) => r.name);
  const n = input.profile.publicRepos;
  if (lang === 'vi') {
    return [
      n > 0 ? `Tôi là lập trình viên với ${n} dự án công khai trên GitHub.` : 'Tôi là lập trình viên đang xây dựng hồ sơ dự án trên GitHub.',
      langs.length ? `Các ngôn ngữ tôi sử dụng nhiều nhất gồm ${list(langs, lang)}.` : 'Tôi đang tiếp tục bổ sung các dự án để thể hiện kỹ năng của mình.',
      names.length ? `Một số dự án tiêu biểu của tôi là ${list(names, lang)}.` : 'Các dự án mới sẽ được cập nhật sau mỗi lần đồng bộ GitHub.',
      'Tôi luôn học hỏi công nghệ mới và chia sẻ mã nguồn của mình một cách cởi mở.',
    ].join(' ');
  }
  return [
    n > 0 ? `I am a developer with ${n} public repositories on GitHub.` : 'I am a developer building up my project history on GitHub.',
    langs.length ? `The languages I use most are ${list(langs, lang)}.` : 'I keep adding projects that show what I can build.',
    names.length ? `Some of my representative projects are ${list(names, lang)}.` : 'New projects appear here after each GitHub sync.',
    'I enjoy learning new technologies and sharing my code openly.',
  ].join(' ');
}

function projectDescription(r: AiRepoInput, lang: AiLanguage): string {
  const tech = r.language ? (canonicalTech(r.language) ?? r.language) : null;
  const topics = r.topics.slice(0, 4);
  if (lang === 'vi') {
    return [
      `${r.name} là một dự án mã nguồn mở${tech ? ` được viết bằng ${tech}` : ''} trên GitHub.`,
      `Dự án hiện có ${r.stars} lượt gắn sao và ${r.forks} lượt fork.`,
      ...(topics.length ? [`Các chủ đề liên quan gồm ${list(topics, lang)}.`] : []),
    ].join(' ');
  }
  return [
    `${r.name} is an open-source project${tech ? ` written in ${tech}` : ''} on GitHub.`,
    `It currently has ${r.stars} stars and ${r.forks} forks.`,
    ...(topics.length ? [`Related topics include ${list(topics, lang)}.`] : []),
  ].join(' ');
}

function skills(input: AiInput): string[] {
  const allowed = [...allowedSkills(input).values()];
  const langs = topLanguages(input, 10);
  const known = allowed.filter((s) => canonicalTech(s));
  return [...new Set([...langs, ...known])].slice(0, AI_LIMITS.maxSkills);
}

export function generateByRules<K extends AiKind>(ctx: AiContext & { kind: K }): AiOutput<K> {
  const { input, language } = ctx;
  if (ctx.kind === 'summary') return { summary: summary(input, language) } as AiOutput<K>;
  if (ctx.kind === 'projects') return { projects: input.repos.slice(0, AI_LIMITS.maxProjects).map((r) => ({ repo: r.name, description: projectDescription(r, language) })) } as AiOutput<K>;
  return { skills: skills(input) } as AiOutput<K>;
}
