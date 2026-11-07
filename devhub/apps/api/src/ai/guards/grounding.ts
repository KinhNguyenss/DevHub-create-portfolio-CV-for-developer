import type { AiLanguage } from '@devhub/shared-types';
import type { AiInput } from '../types.js';
import { canonicalTech, techsInText } from './tech-dictionary.js';

// ---- Skills: only languages, topics and dictionary technologies found in the input.

export function allowedSkills(input: AiInput): Map<string, string> {
  const allowed = new Map<string, string>(); // lower-case key → display name
  const add = (name: string) => allowed.set(name.toLowerCase(), name);
  for (const r of input.repos) {
    if (r.language) add(canonicalTech(r.language) ?? r.language);
    for (const t of r.topics) add(canonicalTech(t) ?? t);
    for (const tech of techsInText([r.name, r.description ?? '', r.readme ?? '', r.topics.join(' ')].join('\n'))) add(tech);
  }
  for (const tech of techsInText(input.profile.bio ?? '')) add(tech);
  return allowed;
}

/** Keeps grounded skills (canonical names, de-duplicated); returns what was dropped too. */
export function filterSkills(skills: string[], allowed: Map<string, string>): { kept: string[]; dropped: string[] } {
  const kept: string[] = [];
  const dropped: string[] = [];
  const seen = new Set<string>();
  for (const raw of skills) {
    const name = raw.trim();
    const key = (canonicalTech(name) ?? name).toLowerCase();
    const display = allowed.get(key);
    if (!display) dropped.push(name);
    else if (!seen.has(key)) {
      seen.add(key);
      kept.push(display);
    }
  }
  return { kept, dropped };
}

// ---- Numbers: every number in the output must appear in the input.

const normalizeNumber = (n: string) => n.replace(/[.,\s]/g, '').replace(/^0+(?=\d)/, '');

export function allowedNumbers(input: AiInput): Set<string> {
  const text = JSON.stringify(input);
  const set = new Set<string>();
  for (const m of text.matchAll(/\d+(?:[.,]\d+)*/g)) {
    set.add(normalizeNumber(m[0]));
    for (const part of m[0].split(/[.,]/)) set.add(normalizeNumber(part));
  }
  set.add(String(input.repos.length));
  return set;
}

const NUMBER_IN_TEXT = /(?<![\p{L}\p{N}_])\d+(?:[.,]\d+)*(?![\p{L}\p{N}_])/gu;

export function ungroundedNumbers(text: string, allowed: Set<string>): string[] {
  return [...text.matchAll(NUMBER_IN_TEXT)].map((m) => m[0].replace(/[.,]$/, '')).filter((n) => !allowed.has(normalizeNumber(n)));
}

// ---- Claims GitHub cannot support (plan 11.4): experience years, titles, employers, degrees.

const FORBIDDEN_CLAIMS: RegExp[] = [
  /\b\d+\+?\s*(?:years?|yrs?)\b/i,
  /\byears? of experience\b/i,
  /\d+\+?\s*năm\b/iu,
  /năm kinh nghiệm/iu,
  /\b(?:bachelor|master'?s?|ph\.?d|degree|diploma)\b/i,
  /\b(?:cử nhân|thạc sĩ|tiến sĩ|bằng cấp|tốt nghiệp)\b/iu,
  /\b(?:senior|junior|chief|cto|ceo)\b/i,
  /\b(?:worked at|working at|employed at|đang làm việc tại|từng làm việc tại|làm việc tại công ty)\b/iu,
];

export function forbiddenClaims(text: string): string[] {
  return FORBIDDEN_CLAIMS.filter((re) => re.test(text)).map((re) => re.source);
}

// ---- Language and length.

const VI_LETTERS = /[ăâđêôơưàáảãạằắẳẵặầấẩẫậèéẻẽẹềếểễệìíỉĩịòóỏõọồốổỗộờớởỡợùúủũụừứửữựỳýỷỹỵ]/giu;

export function languageMatches(text: string, language: AiLanguage): boolean {
  const letters = text.match(/\p{L}/gu)?.length ?? 0;
  if (letters < 20) return true;
  const ratio = (text.match(VI_LETTERS)?.length ?? 0) / letters;
  return language === 'vi' ? ratio >= 0.05 : ratio < 0.02;
}

export function countSentences(text: string): number {
  return text
    .split(/(?<=[.!?…])\s+(?=[\p{Lu}\p{N}"“'(])/u)
    .filter((s) => (s.match(/\p{L}/gu)?.length ?? 0) >= 2).length;
}
