import { AI_LIMITS, AI_OUTPUT_SCHEMAS, type AiKind, type AiOutput } from '@devhub/shared-types';
import type { AiContext } from '../types.js';
import { allowedNumbers, allowedSkills, countSentences, filterSkills, forbiddenClaims, languageMatches, ungroundedNumbers } from './grounding.js';
import { looksLikeInjection, shoutedWords } from './injection.js';
import { cleanOutputText, containsCanary } from './sanitize-output.js';

export type ValidationResult<K extends AiKind = AiKind> =
  | { ok: true; output: AiOutput<K> }
  | { ok: false; fatal: boolean; issues: string[] };

/** Accepts plain JSON or JSON wrapped in a ``` fence. */
export function parseJson(raw: string): unknown {
  const fenced = /^\s*```(?:json)?\s*([\s\S]*?)\s*```\s*$/i.exec(raw);
  return JSON.parse(fenced ? fenced[1]! : raw);
}

function checkText(text: string, ctx: AiContext, numbers: Set<string>, [min, max]: readonly [number, number], label: string): string[] {
  const issues: string[] = [];
  const n = countSentences(text);
  if (n < min || n > max) issues.push(`${label}: cần ${min}–${max} câu, hiện có ${n}`);
  if (!languageMatches(text, ctx.language)) issues.push(`${label}: sai ngôn ngữ (yêu cầu ${ctx.language === 'vi' ? 'tiếng Việt' : 'English'})`);
  const badNumbers = ungroundedNumbers(text, numbers);
  if (badNumbers.length) issues.push(`${label}: con số không có trong dữ liệu: ${badNumbers.join(', ')}`);
  if (looksLikeInjection(text)) issues.push(`${label}: chứa câu lệnh hướng tới AI (nghi prompt injection)`);
  const shouted = shoutedWords(text);
  if (shouted.length) issues.push(`${label}: có từ viết hoa bất thường: ${shouted.join(', ')}`);
  if (forbiddenClaims(text).length) issues.push(`${label}: có thông tin không có trong GitHub (số năm kinh nghiệm, chức danh, công ty, bằng cấp)`);
  return issues;
}

/**
 * Full output gate (plan 11.3–11.5): canary → JSON → sanitize → zod →
 * grounding/length/language. Sanitizing happens before the schema check so
 * lengths are measured on what will actually be shown.
 */
export function validateOutput<K extends AiKind>(kind: K, raw: string, ctx: AiContext, canary?: string): ValidationResult<K> {
  if (canary && containsCanary(raw, canary)) return { ok: false, fatal: true, issues: ['canary'] };

  let data: unknown;
  try {
    data = parseJson(raw);
  } catch {
    return { ok: false, fatal: false, issues: ['Không phải JSON hợp lệ'] };
  }
  const numbers = allowedNumbers(ctx.input);
  const issues: string[] = [];
  let candidate: unknown;

  if (kind === 'summary') {
    const d = data as { summary?: unknown };
    const summary = typeof d?.summary === 'string' ? cleanOutputText(d.summary, AI_LIMITS.summaryChars) : d?.summary;
    candidate = { summary };
    if (typeof summary === 'string') issues.push(...checkText(summary, ctx, numbers, AI_LIMITS.summarySentences, 'summary'));
  } else if (kind === 'projects') {
    const d = data as { projects?: unknown };
    const names = new Map(ctx.input.repos.map((r) => [r.name.toLowerCase(), r.name]));
    const seen = new Set<string>();
    const projects = Array.isArray(d?.projects)
      ? d.projects.flatMap((p: { repo?: unknown; description?: unknown }) => {
          const name = typeof p?.repo === 'string' ? names.get(p.repo.trim().toLowerCase()) : undefined;
          if (!name || seen.has(name) || typeof p.description !== 'string') return []; // unknown repos are dropped
          seen.add(name);
          return [{ repo: name, description: cleanOutputText(p.description, AI_LIMITS.projectChars) }];
        })
      : d?.projects;
    candidate = { projects };
    if (Array.isArray(projects)) {
      if (projects.length === 0 && ctx.input.repos.length > 0) issues.push('projects: không mô tả dự án nào trong danh sách');
      for (const p of projects) issues.push(...checkText(p.description, ctx, numbers, AI_LIMITS.projectSentences, `projects[${p.repo}]`));
    }
  } else {
    const d = data as { skills?: unknown };
    if (Array.isArray(d?.skills) && d.skills.every((s) => typeof s === 'string')) {
      const allowed = allowedSkills(ctx.input);
      const { kept } = filterSkills(d.skills.map((s: string) => cleanOutputText(s, AI_LIMITS.skillChars)), allowed);
      candidate = { skills: kept.slice(0, AI_LIMITS.maxSkills) };
      if (kept.length === 0 && allowed.size > 0) issues.push('skills: không có kỹ năng nào có căn cứ trong dữ liệu');
    } else candidate = { skills: d?.skills };
  }

  const parsed = AI_OUTPUT_SCHEMAS[kind].safeParse(candidate);
  if (!parsed.success) issues.unshift(`Sai cấu trúc JSON: ${parsed.error.issues.map((i) => `${i.path.join('.')} ${i.code}`).join('; ')}`);
  if (issues.length || !parsed.success) return { ok: false, fatal: false, issues };
  return { ok: true, output: parsed.data as AiOutput<K> };
}
