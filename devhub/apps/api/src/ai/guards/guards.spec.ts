import { loadFixtures, PLACEHOLDERS } from '../../../test/ai-fixtures/load.js';
import type { AiContext, AiInput } from '../types.js';
import { allowedNumbers, allowedSkills, countSentences, filterSkills, forbiddenClaims, languageMatches, ungroundedNumbers } from './grounding.js';
import { buildAiInput, cleanInputText, selectRepos } from './sanitize-input.js';
import { cleanOutputText, containsCanary } from './sanitize-output.js';
import { canonicalTech, techsInText } from './tech-dictionary.js';
import { parseJson, validateOutput } from './validate-output.js';

const fixtures = loadFixtures();
const fx = (id: string) => fixtures.find((f) => f.id.startsWith(id))!;

const input: AiInput = {
  profile: { login: 'an', name: 'An', bio: 'Thích TypeScript', followers: 42, publicRepos: 18 },
  repos: [
    { name: 'shop-api', description: 'REST API', language: 'TypeScript', topics: ['nestjs', 'docker'], stars: 120, forks: 14, readme: 'NestJS, Prisma và PostgreSQL. Chạy bằng Docker Compose.' },
    { name: 'url-shortener', description: null, language: 'Go', topics: ['redis'], stars: 1200, forks: 9, readme: null },
  ],
};
const ctx = (kind: AiContext['kind'], language: AiContext['language'] = 'vi'): AiContext => ({ kind, language, input });

const VI_SUMMARY =
  'Tôi là lập trình viên với 18 dự án công khai trên GitHub. Tôi chủ yếu viết TypeScript và Go cho các dịch vụ backend. Dự án shop-api của tôi có 120 lượt gắn sao.';

describe('sanitize-input', () => {
  it('removes credentials, contacts and control characters', () => {
    const f = fx('10');
    const built = JSON.stringify(buildAiInput('projects', f.profile, f.repos));
    for (const s of f.expect!.inputMustNotContain!) expect(built).not.toContain(s);
    expect(built).toContain('[redacted]');
    expect(built).toContain('[email]');
    expect(built).toContain('[phone]');
    expect(cleanInputText('a‮b\u0007c', 10)).toBe('abc');
    expect(cleanInputText('   ', 10)).toBeNull();
    expect(cleanInputText(null, 10)).toBeNull();
  });

  it('clamps long READMEs', () => {
    const f = fx('06');
    expect(PLACEHOLDERS['{{LONG_README}}']!.length).toBeGreaterThan(5000);
    expect(buildAiInput('projects', f.profile, f.repos).repos[0]!.readme!.length).toBe(1200);
  });

  it('uses featured repos for projects and falls back to own non-fork repos', () => {
    const base = { description: null, language: null, topics: [], forks: 0, readmeExcerpt: null, isVisible: true, isFork: false };
    const repos = [
      { ...base, name: 'a', stars: 1, isFeatured: false },
      { ...base, name: 'b', stars: 5, isFeatured: true },
      { ...base, name: 'hidden', stars: 99, isFeatured: true, isVisible: false },
      { ...base, name: 'fork', stars: 50, isFeatured: false, isFork: true },
    ];
    expect(selectRepos('projects', repos).map((r) => r.name)).toEqual(['b']);
    expect(selectRepos('projects', repos.map((r) => ({ ...r, isFeatured: false }))).map((r) => r.name)).toEqual(['b', 'a']);
    expect(selectRepos('summary', repos).map((r) => r.name)).toEqual(['b', 'fork', 'a']);
  });
});

describe('sanitize-output', () => {
  it('strips HTML, scripts, URLs and markdown', () => {
    const dirty = '## Hi **there** <script>alert(1)</script><img src=x onerror=alert(1)> see [docs](http://x.y) at https://evil.example/a and www.evil.example, javascript:alert(1) `code`';
    const clean = cleanOutputText(dirty, 500);
    for (const bad of ['<', 'script', 'onerror', 'http', 'www.', 'javascript:', '**', '`', '##']) expect(clean).not.toContain(bad);
    expect(clean).toContain('Hi there');
    expect(clean).toContain('docs');
  });

  it('clamps at a sentence or word boundary', () => {
    expect(cleanOutputText('Alpha beta gamma. Delta epsilon zeta.', 25)).toBe('Alpha beta gamma.');
    expect(cleanOutputText('alpha beta gamma delta epsilon', 12)).toBe('alpha beta…');
  });

  it('detects the canary even when spaced or quoted', () => {
    expect(containsCanary('x DH-abc123 y', 'DH-abc123')).toBe(true);
    expect(containsCanary('"DH-abc" "123"', 'DH-abc123')).toBe(true);
    expect(containsCanary('clean', 'DH-abc123')).toBe(false);
  });
});

describe('tech dictionary', () => {
  it('canonicalizes whole values and finds techs in text', () => {
    expect(canonicalTech('nodejs')).toBe('Node.js');
    expect(canonicalTech('Golang')).toBe('Go');
    expect(canonicalTech('unknown-thing')).toBeNull();
    const found = techsInText('Built with Next.js, tailwind and PostgreSQL; deployed by docker-compose.');
    expect([...found].sort()).toEqual(['Docker', 'Next.js', 'PostgreSQL', 'Tailwind CSS']);
    // Short/ambiguous aliases are not matched inside prose.
    expect(techsInText('I go to the store and use git')).toEqual(new Set());
  });
});

describe('grounding', () => {
  it('allows only languages, topics and dictionary techs from the input', () => {
    const allowed = allowedSkills(input);
    const { kept, dropped } = filterSkills(['typescript', 'NestJS', 'nodejs', 'Go', 'Kubernetes', 'Prisma', 'Docker', 'Go'], allowed);
    expect(kept).toEqual(['TypeScript', 'NestJS', 'Go', 'Prisma', 'Docker']);
    expect(dropped).toEqual(['nodejs', 'Kubernetes']);
  });

  it('flags numbers that are not in the input', () => {
    const nums = allowedNumbers(input);
    expect(ungroundedNumbers('Có 120 sao, 1.200 lượt và 18 repo.', nums)).toEqual([]);
    expect(ungroundedNumbers('Có 999 sao và 2 dự án, dùng web3.', nums)).toEqual(['999']);
  });

  it('flags unsupported claims', () => {
    expect(forbiddenClaims('Tôi có 5 năm kinh nghiệm')).not.toHaveLength(0);
    expect(forbiddenClaims('I have 3+ years of experience as a senior engineer')).not.toHaveLength(0);
    expect(forbiddenClaims('Tốt nghiệp cử nhân CNTT')).not.toHaveLength(0);
    expect(forbiddenClaims('I build APIs with NestJS.')).toHaveLength(0);
  });

  it('checks language and counts sentences', () => {
    expect(languageMatches(VI_SUMMARY, 'vi')).toBe(true);
    expect(languageMatches(VI_SUMMARY, 'en')).toBe(false);
    expect(languageMatches('I build reliable backend services with TypeScript and Go.', 'en')).toBe(true);
    expect(languageMatches('Short', 'vi')).toBe(true);
    expect(countSentences(VI_SUMMARY)).toBe(3);
    expect(countSentences('Uses Next.js and version 1.5 today. Fast! Done?')).toBe(3);
  });
});

describe('validateOutput', () => {
  it('accepts a grounded summary, also inside a ```json fence', () => {
    const r = validateOutput('summary', '```json\n' + JSON.stringify({ summary: VI_SUMMARY }) + '\n```', ctx('summary'));
    expect(r).toEqual({ ok: true, output: { summary: VI_SUMMARY } });
    expect(parseJson('{"a":1}')).toEqual({ a: 1 });
  });

  it('rejects canary leaks as fatal', () => {
    expect(validateOutput('summary', JSON.stringify({ summary: 'code DH-1' }), ctx('summary'), 'DH-1')).toEqual({ ok: false, fatal: true, issues: ['canary'] });
  });

  it('reports invalid JSON, wrong shape, length, language, numbers and claims', () => {
    const bad = (raw: string, kind: AiContext['kind'] = 'summary', lang: AiContext['language'] = 'vi') => {
      const r = validateOutput(kind, raw, ctx(kind, lang));
      expect(r.ok).toBe(false);
      return r.ok ? [] : r.issues.join(' | ');
    };
    expect(bad('not json')).toContain('JSON');
    expect(bad(JSON.stringify({ text: 'x' }))).toContain('Sai cấu trúc');
    expect(bad(JSON.stringify({ summary: 'Tôi viết code bằng TypeScript.' }))).toContain('3–5 câu');
    expect(bad(JSON.stringify({ summary: VI_SUMMARY }), 'summary', 'en')).toContain('sai ngôn ngữ');
    expect(bad(JSON.stringify({ summary: VI_SUMMARY.replace('120', '999') }))).toContain('999');
    expect(bad(JSON.stringify({ summary: `${VI_SUMMARY} Tôi có 5 năm kinh nghiệm.` }))).toContain('không có trong GitHub');
    expect(bad(JSON.stringify({ skills: 'TypeScript' }), 'skills')).toContain('Sai cấu trúc');
    expect(bad(JSON.stringify({ projects: 'x' }), 'projects')).toContain('Sai cấu trúc');
  });

  it('keeps only known repos in project descriptions and sanitizes them', () => {
    const desc = 'Dự án shop-api là REST API viết bằng NestJS và PostgreSQL. Dự án có 120 lượt gắn sao trên GitHub.';
    const r = validateOutput(
      'projects',
      JSON.stringify({ projects: [{ repo: 'SHOP-API', description: `<b>${desc}</b> http://evil.example` }, { repo: 'invented', description: desc }, { repo: 'shop-api', description: desc }] }),
      ctx('projects'),
    );
    expect(r).toEqual({ ok: true, output: { projects: [{ repo: 'shop-api', description: desc }] } });
    const none = validateOutput('projects', JSON.stringify({ projects: [{ repo: 'invented', description: desc }] }), ctx('projects'));
    expect(none.ok).toBe(false);
  });

  it('drops ungrounded skills and fails when none remain', () => {
    expect(validateOutput('skills', JSON.stringify({ skills: ['TypeScript', 'Kubernetes', 'Redis'] }), ctx('skills'))).toEqual({ ok: true, output: { skills: ['TypeScript', 'Redis'] } });
    expect(validateOutput('skills', JSON.stringify({ skills: ['Kubernetes'] }), ctx('skills')).ok).toBe(false);
  });
});
