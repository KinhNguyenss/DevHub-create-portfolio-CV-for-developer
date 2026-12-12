import { z } from 'zod';
import { PORTFOLIO_LIMITS, SECTION_SCHEMAS, type SectionContent } from './portfolio.js';

/**
 * FR-INT-02: import from an old CV or a LinkedIn profile.
 *
 * The user pastes the text (or uploads a .txt/.md file). A deterministic parser
 * recognises the usual headings in Vietnamese and English and builds a draft.
 * No AI is involved: nothing leaves the server, no quota is spent and pasted
 * text cannot act as a prompt. The user reviews the draft and picks which
 * sections to apply; applying never overwrites what they already typed.
 */

export const IMPORT_SECTIONS = ['about', 'skills', 'experience', 'education', 'certificates', 'contact'] as const;
export type ImportSection = (typeof IMPORT_SECTIONS)[number];

export const RESUME_TEXT_MIN = 20;
export const RESUME_TEXT_MAX = 20_000;

const resumeText = z
  .string('Nhập nội dung CV')
  .trim()
  .min(RESUME_TEXT_MIN, `Nội dung quá ngắn (tối thiểu ${RESUME_TEXT_MIN} ký tự)`)
  .max(RESUME_TEXT_MAX, `Nội dung quá dài (tối đa ${RESUME_TEXT_MAX.toLocaleString('vi-VN')} ký tự)`);

export const resumeImportPreviewSchema = z.object({ text: resumeText });
export const resumeImportApplySchema = z.object({
  text: resumeText,
  sections: z
    .array(z.enum(IMPORT_SECTIONS, 'Mục không hợp lệ'))
    .min(1, 'Chọn ít nhất một mục')
    .max(IMPORT_SECTIONS.length)
    .refine((a) => new Set(a).size === a.length, 'Mục bị trùng'),
});
export type ResumeImportApplyRequest = z.infer<typeof resumeImportApplySchema>;

export type ResumeImportDraft = { [K in ImportSection]: SectionContent<K> } & {
  /** Sections where something was recognised, in IMPORT_SECTIONS order. */
  found: ImportSection[];
};

// ---------- text helpers ----------

const L = PORTFOLIO_LIMITS;
const BULLET = /^\s*(?:[-*•·●▪◦‣–—>+]|\d{1,2}[.)])\s+/;

/** Lower-case, no Vietnamese diacritics, single spaces: for comparing headings. */
function fold(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/gi, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9&+ ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function clip(s: string, max: number): string {
  const t = s.replace(/\s+/g, ' ').trim();
  return t.length <= max ? t : t.slice(0, max).replace(/\s+\S*$/, '').trim();
}

function stripBullet(line: string): string {
  return line.replace(BULLET, '').trim();
}

// ---------- headings ----------

type Heading = ImportSection | 'other';

const HEADINGS: Record<Heading, string[]> = {
  about: ['about', 'about me', 'summary', 'professional summary', 'profile', 'personal profile', 'objective', 'career objective', 'introduction', 'gioi thieu', 'gioi thieu ban than', 'tom tat', 'muc tieu', 'muc tieu nghe nghiep', 'thong tin ca nhan', 've toi'],
  experience: ['experience', 'work experience', 'professional experience', 'employment', 'employment history', 'work history', 'career history', 'kinh nghiem', 'kinh nghiem lam viec', 'qua trinh lam viec', 'qua trinh cong tac'],
  education: ['education', 'academic background', 'education & training', 'hoc van', 'trinh do hoc van', 'qua trinh hoc tap', 'dao tao'],
  skills: ['skills', 'technical skills', 'top skills', 'core skills', 'key skills', 'technologies', 'tech stack', 'competencies', 'ky nang', 'ky nang chuyen mon', 'cong nghe', 'ky nang ky thuat'],
  certificates: ['certifications', 'certificates', 'certification', 'licenses & certifications', 'licenses and certifications', 'courses', 'chung chi', 'chung nhan', 'bang cap', 'khoa hoc'],
  contact: ['contact', 'contact info', 'contact information', 'lien he', 'thong tin lien he'],
  other: ['projects', 'personal projects', 'du an', 'du an ca nhan', 'languages', 'ngoai ngu', 'interests', 'hobbies', 'so thich', 'references', 'nguoi tham chieu', 'awards', 'honors', 'honors & awards', 'giai thuong', 'thanh tich', 'volunteer', 'volunteering', 'activities', 'hoat dong', 'publications', 'recommendations'],
};

const HEADING_INDEX = new Map<string, Heading>(
  (Object.entries(HEADINGS) as Array<[Heading, string[]]>).flatMap(([h, words]) => words.map((w) => [w, h] as const)),
);

function headingOf(line: string): Heading | null {
  const raw = line.replace(/^[#=*_\s]+|[#=*_:\s]+$/g, '');
  if (!raw || raw.length > 45) return null;
  return HEADING_INDEX.get(fold(raw)) ?? null;
}

// ---------- contact ----------

const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/;
const PHONE = /(?:\+?\d{1,3}[\s.-]?)?(?:\(?\d{2,4}\)?[\s.-]?){2,4}\d{3,4}/;
const URL_RE = /\b(?:https?:\/\/)?(?:www\.)?[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,}(?:\/[^\s,;)<>"']*)?/gi;

function toHttps(u: string): string {
  const clean = u.replace(/[.,;:]+$/, '');
  return /^https?:\/\//i.test(clean) ? clean : `https://${clean}`;
}

/**
 * Classifies a link by its real host name, so "github.com.evil.io/x" or
 * "evilgithub.com/x" are never taken for GitHub or LinkedIn profiles.
 */
function profileKind(raw: string): 'github' | 'linkedin' | 'website' | null {
  let url: URL;
  try {
    url = new URL(toHttps(raw));
  } catch {
    return null;
  }
  const host = url.hostname.toLowerCase().replace(/^www\./, '');
  const path = url.pathname.split('/').filter(Boolean);
  if (host === 'github.com') return path.length > 0 ? 'github' : null;
  if (host === 'linkedin.com' || host.endsWith('.linkedin.com')) return path[0] === 'in' && path[1] ? 'linkedin' : null;
  return /^https?:\/\//i.test(raw) || /^www\./i.test(raw) ? 'website' : null;
}

const isProfileLink = (line: string) =>
  [...line.matchAll(URL_RE)].some((m) => {
    const kind = profileKind(m[0]);
    return kind === 'github' || kind === 'linkedin';
  });

function extractContact(text: string): SectionContent<'contact'> {
  const email = text.match(EMAIL)?.[0] ?? '';
  let phone = '';
  for (const m of text.matchAll(new RegExp(PHONE, 'g'))) {
    const digits = m[0].replace(/\D/g, '');
    // Skip years and date ranges such as "2019 - 2021".
    if (digits.length >= 9 && digits.length <= 13 && !/^(19|20)\d{2}(19|20)\d{2}$/.test(digits)) {
      phone = m[0].trim();
      break;
    }
  }
  let github = '';
  let linkedin = '';
  let website = '';
  const withoutEmails = text.replace(new RegExp(EMAIL, 'g'), ' ');
  for (const m of withoutEmails.matchAll(URL_RE)) {
    const u = m[0];
    const kind = profileKind(u);
    if (kind === 'github') github ||= toHttps(u);
    else if (kind === 'linkedin') linkedin ||= toHttps(u);
    else if (kind === 'website') website ||= toHttps(u);
  }
  return SECTION_SCHEMAS.contact.parse({
    email: email.length <= 150 ? email : '',
    phone: clip(phone, 30),
    github: github.length <= L.url ? github : '',
    linkedin: linkedin.length <= L.url ? linkedin : '',
    website: website.length <= L.url ? website : '',
  });
}

// ---------- dates ----------

const MONTHS: Record<string, number> = {
  jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, sept: 9, oct: 10, nov: 11, dec: 12,
  january: 1, february: 2, march: 3, april: 4, june: 6, july: 7, august: 8, september: 9, october: 10, november: 11, december: 12,
};
const MONTH_NAME = Object.keys(MONTHS).sort((a, b) => b.length - a.length).join('|');
const DATE_SRC = `(?:(?:${MONTH_NAME})\\.?\\s+\\d{4}|(?:th[aá]ng|t)\\s*\\d{1,2}[\\s/,.-]*\\d{4}|\\d{1,2}\\s*[/.-]\\s*\\d{4}|\\d{4}\\s*[/.-]\\s*\\d{1,2}(?!\\d)|\\d{4})`;
const PRESENT_SRC = `(?:present|current|now|today|nay|hi[eệ]n\\s*t[aạ]i|hi[eệ]n\\s*nay|[dđ][eế]n\\s*nay)`;
const RANGE = new RegExp(`(${DATE_SRC})\\s*(?:-|–|—|~|to|until|[dđ][eế]n)\\s*(${DATE_SRC}|${PRESENT_SRC})`, 'i');
const SINGLE_YEAR = /\b(19[5-9]\d|20\d{2})\b/;

/** "Mar 2021", "03/2021", "tháng 3 2021", "2021-03", "2021" → "2021-03" / "2021"; present → "". */
function toMonthOrYear(raw: string): string {
  const s = raw.trim().toLowerCase();
  const year = s.match(/\d{4}/)?.[0];
  if (!year || +year < 1950 || +year > 2100) return '';
  const name = s.match(new RegExp(`^(${MONTH_NAME})`))?.[1];
  let month = name ? MONTHS[name] : undefined;
  if (!month) {
    const m = s.match(/^(?:th[aá]ng|t)?\s*(\d{1,2})\s*[/.,\s-]+\s*\d{4}$/) ?? s.match(/^\d{4}\s*[/.-]\s*(\d{1,2})$/);
    if (m) month = Number(m[1]);
  }
  return month && month >= 1 && month <= 12 ? `${year}-${String(month).padStart(2, '0')}` : year;
}

interface DatedLine {
  start: string;
  end: string;
  /** The line without the date range and its separators. */
  rest: string;
}

function datesIn(line: string): DatedLine | null {
  const m = line.match(RANGE);
  if (m) {
    const rest = line.replace(m[0], ' ').replace(/[()[\]|·•,]+/g, ' ').replace(/\s+[-–—]\s*$/, '').replace(/\s+/g, ' ').trim();
    return { start: toMonthOrYear(m[1]!), end: toMonthOrYear(m[2]!), rest: rest.replace(/^[-–—:\s]+|[-–—:\s]+$/g, '') };
  }
  return null;
}

// ---------- sections ----------

function splitSections(lines: string[]): { header: string[]; blocks: Map<Heading, string[]> } {
  const header: string[] = [];
  const blocks = new Map<Heading, string[]>();
  let current: Heading | null = null;
  for (const line of lines) {
    const h = headingOf(line);
    if (h) {
      current = h;
      if (!blocks.has(h)) blocks.set(h, []);
      continue;
    }
    if (current) blocks.get(current)!.push(line);
    else header.push(line);
  }
  return { header, blocks };
}

const ROLE_WORDS = /\b(developer|engineer|intern|internship|lead|leader|manager|designer|analyst|architect|tester|qa|qc|devops|consultant|cto|ceo|founder|specialist|administrator|programmer|scientist|head|director|officer|freelancer?|thuc tap|thuc tap sinh|lap trinh vien|ky su|truong nhom|truong phong|nhan vien|chuyen vien|quan ly|giam doc|tro giang)\b/;

const looksLikeRole = (s: string) => ROLE_WORDS.test(fold(s));

/** LinkedIn suffixes such as "· Full-time" or "· 3 yrs 2 mos". */
function dropMeta(s: string): string {
  return s
    .split(/\s+·\s+/)[0]!
    .replace(/\b(full[- ]time|part[- ]time|contract|internship|freelance|self[- ]employed|remote|hybrid|on[- ]site|toan thoi gian|ban thoi gian)\b/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function splitRoleCompany(header: string[]): { role: string; company: string } {
  const parts = header.map(dropMeta).filter(Boolean);
  if (parts.length >= 2) {
    const [a, b] = parts as [string, string];
    return looksLikeRole(b) && !looksLikeRole(a) ? { role: b, company: a } : { role: a, company: b };
  }
  const one = parts[0] ?? '';
  const at = one.match(/^(.+?)\s+(?:at|@|tại)\s+(.+)$/i);
  if (at) return { role: at[1]!.trim(), company: at[2]!.trim() };
  const pieces = one.split(/\s+[-–—|]\s+|\s*\|\s*|,\s+/).map((p) => p.trim()).filter(Boolean);
  if (pieces.length >= 2) {
    const [a, b] = pieces as [string, string];
    return looksLikeRole(b) && !looksLikeRole(a) ? { role: b, company: a } : { role: a, company: b };
  }
  return looksLikeRole(one) ? { role: one, company: '' } : { role: '', company: one };
}

interface Entry {
  header: string[];
  start: string;
  end: string;
  body: string[];
}

const isHeaderLike = (line: string) => !BULLET.test(line) && line.length <= 90 && !/[.!?]$/.test(line.trim());

/**
 * Entries are anchored on lines that hold a date range. The 1–2 short lines
 * right above (or the rest of the date line) are the title; what follows,
 * up to the next entry's title, is the description.
 */
function datedEntries(lines: string[]): Entry[] {
  const anchors = lines.map((l, i) => ({ i, d: datesIn(l) })).filter((a): a is { i: number; d: DatedLine } => a.d !== null);
  const entries: Entry[] = [];
  let cursor = 0;
  for (const [k, { i, d }] of anchors.entries()) {
    const header: string[] = [];
    for (let j = i - 1; j >= cursor && header.length < 2 && isHeaderLike(lines[j]!); j--) header.unshift(lines[j]!);
    if (d.rest) header.push(d.rest);
    // The description stops where the next entry's title begins.
    const next = anchors[k + 1];
    let stop = next ? next.i : lines.length;
    if (next) {
      let titleLines = 0;
      while (stop - 1 > i && titleLines < 2 && isHeaderLike(lines[stop - 1]!)) {
        stop--;
        titleLines++;
      }
      // Keep a lone header-like line as description if nothing else follows the date.
      if (stop === i + 1 && next.i > i + 1) stop = next.i - 1;
    }
    entries.push({ header: header.filter(Boolean), start: d.start, end: d.end, body: lines.slice(i + 1, stop) });
    cursor = stop;
  }
  return entries;
}

function description(body: string[]): string {
  const lines = body.map((l) => (BULLET.test(l) ? `• ${stripBullet(l)}` : l.trim())).filter(Boolean);
  return clip(lines.join('\n'), L.description);
}

function parseExperience(lines: string[]): SectionContent<'experience'> {
  const items = datedEntries(lines)
    .map((e) => {
      const { role, company } = splitRoleCompany(e.header);
      // The location line LinkedIn adds under the dates ("Hanoi, Vietnam") is not part of the description.
      const body = e.body[0] && /^[\p{L} .'-]+,\s*[\p{L} .'-]+$/u.test(e.body[0]) && e.body[0].length < 50 ? e.body.slice(1) : e.body;
      return { company: clip(company || role, L.shortText), role: company ? clip(role, L.shortText) : '', start: e.start, end: e.end, description: description(body) };
    })
    .filter((x) => x.company);
  return SECTION_SCHEMAS.experience.parse({ items: items.slice(0, L.maxItems) });
}

const SCHOOL_WORDS = /\b(university|college|academy|institute|school|polytechnic|dai hoc|truong|hoc vien|cao dang|thpt|vien)\b/;

function parseEducation(lines: string[]): SectionContent<'education'> {
  let entries = datedEntries(lines);
  if (entries.length === 0) {
    // No dates: every line naming a school is an entry, the next short line its degree.
    // No date ranges: each line naming a school is an entry, a following non-school line its degree.
    entries = lines.flatMap((line, i) => {
      if (!SCHOOL_WORDS.test(fold(line))) return [];
      const next = lines[i + 1];
      const header = next && !SCHOOL_WORDS.test(fold(next)) ? [line, next] : [line];
      const end = header.join(' ').match(SINGLE_YEAR)?.[0] ?? '';
      return [{ header: header.map((h) => h.replace(SINGLE_YEAR, '').replace(/[()\s-]+$/, '').trim()), start: '', end, body: [] }];
    });
  }
  const items = entries
    .map((e) => {
      const parts = e.header.flatMap((h) => h.split(/\s+[-–—|·]\s+|\s*\|\s*/)).map((p) => stripBullet(dropMeta(p))).filter(Boolean);
      const schoolIdx = parts.findIndex((p) => SCHOOL_WORDS.test(fold(p)));
      const school = schoolIdx >= 0 ? parts[schoolIdx]! : (parts[0] ?? '');
      const degree = parts.filter((_, i) => i !== (schoolIdx >= 0 ? schoolIdx : 0)).join(', ');
      return { school: clip(school, L.shortText), degree: clip(degree, L.shortText), start: e.start, end: e.end };
    })
    .filter((x) => x.school);
  return SECTION_SCHEMAS.education.parse({ items: items.slice(0, L.maxItems) });
}

function parseSkills(lines: string[]): SectionContent<'skills'> {
  const seen = new Set<string>();
  const items: string[] = [];
  for (const line of lines) {
    // "Languages: Java, Go" → the part after the label.
    const value = stripBullet(line).replace(/^[^:]{1,30}:\s*/, '');
    for (const raw of value.split(/\s*[,;|•·/]\s*|\s{2,}/)) {
      const skill = raw.replace(/^[-*–\s]+|[.\s]+$/g, '').replace(/\s*\(.*?\)\s*$/, '').trim();
      if (!skill || skill.length > 50 || skill.split(/\s+/).length > 4 || /^\d+$/.test(skill)) continue;
      const key = skill.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      items.push(skill);
    }
  }
  return SECTION_SCHEMAS.skills.parse({ items: items.slice(0, L.maxSkills) });
}

function parseCertificates(lines: string[]): SectionContent<'certificates'> {
  const items = lines
    .map(stripBullet)
    .filter((l) => l.length >= 3 && !/^(issued|credential|cấp ngày|mã chứng chỉ)\b/i.test(l))
    .map((l) => {
      const year = l.match(SINGLE_YEAR)?.[0] ?? '';
      const text = l.replace(/\(?\b(?:issued\s+)?(?:(?:[A-Za-z]{3,9}\.?\s+)?(?:19|20)\d{2})\b\)?/g, '').replace(/\s+[-–—|·,]\s*$/, '').trim();
      // "Name – Level - Issuer": the issuer is the last part, the rest is the name.
      const parts = text.split(/\s+(?:[-|·]|by|bởi)\s+/i);
      const issuer = parts.length > 1 ? parts.pop()! : '';
      return { name: clip(parts.join(' - '), L.shortText), issuer: clip(issuer, L.shortText), year, url: '' };
    })
    .filter((x) => x.name.length >= 3);
  return SECTION_SCHEMAS.certificates.parse({ items: items.slice(0, L.maxItems) });
}

const isContactLine = (l: string) => EMAIL.test(l) || isProfileLink(l) || (PHONE.test(l) && l.replace(/\D/g, '').length >= 9) || /^(email|e-mail|phone|mobile|tel|điện thoại|sđt|địa chỉ|address)\b/i.test(l);

function parseAbout(header: string[], aboutLines: string[]): SectionContent<'about'> {
  const top = header.map(stripBullet).filter((l) => l && !isContactLine(l));
  const nameLine = top[0] ?? '';
  const isName = nameLine.length <= L.name && !/\d|@|https?:/.test(nameLine) && nameLine.split(/\s+/).length <= 6 && /^\p{L}/u.test(nameLine);
  const fullName = isName ? nameLine : '';
  const rest = isName ? top.slice(1) : top;
  const headline = rest.find((l) => l.length <= L.headline && l.length >= 3) ?? '';
  const location = header.map((l) => l.match(/^(?:địa chỉ|address|location)\s*:\s*(.+)$/i)?.[1] ?? '').find(Boolean) ?? '';
  const bioLines = aboutLines.length ? aboutLines : rest.filter((l) => l !== headline && l.length > L.headline);
  return SECTION_SCHEMAS.about.parse({
    fullName: clip(fullName, L.name),
    headline: clip(headline, L.headline),
    bio: clip(bioLines.map(stripBullet).join(' '), L.bio),
    location: clip(location, L.shortText),
  });
}

/** Builds a draft from pasted CV / LinkedIn text. Pure and deterministic. */
export function parseResume(input: string): ResumeImportDraft {
  const text = input
    .replace(/\r\n?/g, '\n')
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u200b-\u200f\u2028\u2029\ufeff]/g, '')
    .replace(/\t/g, '  ')
    .slice(0, RESUME_TEXT_MAX);
  const lines = text.split('\n').map((l) => l.replace(/\s+$/, '')).filter((l) => l.trim() !== '');
  const { header, blocks } = splitSections(lines.map((l) => l.trim()));
  const contact = extractContact(text);

  const draft: ResumeImportDraft = {
    about: parseAbout(header, blocks.get('about') ?? []),
    skills: parseSkills(blocks.get('skills') ?? []),
    experience: parseExperience(blocks.get('experience') ?? []),
    education: parseEducation(blocks.get('education') ?? []),
    certificates: parseCertificates(blocks.get('certificates') ?? []),
    contact,
    found: [],
  };
  draft.found = IMPORT_SECTIONS.filter((s) => hasImported(s, draft[s]));
  return draft;
}

function hasImported(type: ImportSection, content: SectionContent<ImportSection>): boolean {
  if (type === 'about' || type === 'contact') return Object.values(content).some((v) => typeof v === 'string' && v !== '');
  return (content as { items: unknown[] }).items.length > 0;
}

/**
 * Applies an imported section on top of what the user already has, without
 * overwriting: empty fields are filled, list items are appended if new.
 */
export function mergeImported<K extends ImportSection>(type: K, current: SectionContent<K>, imported: SectionContent<K>): SectionContent<K> {
  const schema = SECTION_SCHEMAS[type];
  if (type === 'about' || type === 'contact') {
    const out: Record<string, unknown> = { ...current };
    for (const [k, v] of Object.entries(imported)) if (typeof v === 'string' && v && !out[k]) out[k] = v;
    return schema.parse(out) as SectionContent<K>;
  }
  if (type === 'skills') {
    const have = (current as SectionContent<'skills'>).items;
    const keys = new Set(have.map((s) => s.toLowerCase()));
    const add = (imported as SectionContent<'skills'>).items.filter((s) => !keys.has(s.toLowerCase()));
    return schema.parse({ items: [...have, ...add].slice(0, L.maxSkills) }) as SectionContent<K>;
  }
  const keyOf = (item: Record<string, unknown>) =>
    fold([item.company ?? item.school ?? item.name, item.role ?? item.degree ?? item.issuer].filter(Boolean).join(' | '));
  const have = (current as { items: Array<Record<string, unknown>> }).items;
  const keys = new Set(have.map(keyOf));
  const add = (imported as { items: Array<Record<string, unknown>> }).items.filter((i) => !keys.has(keyOf(i)));
  return schema.parse({ items: [...have, ...add].slice(0, L.maxItems) }) as SectionContent<K>;
}
