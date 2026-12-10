import { atsReport, cvContentSchema, emptyCvContent, emptySectionContent } from '@devhub/shared-types';
import { mergeFromPortfolio, readCv } from './cv.service.js';

const portfolio = {
  about: { ...emptySectionContent('about'), fullName: 'An', headline: 'Backend Dev', bio: 'Tôi viết API.' },
  contact: { ...emptySectionContent('contact'), email: 'an@example.com', github: 'https://github.com/an' },
  skills: { items: ['Node.js', 'PostgreSQL'] },
  projects: { items: [{ name: 'shop', description: 'REST API', url: '', repoUrl: '', image: '', tech: ['NestJS'], aiAssisted: false }] },
  experience: { items: [] },
};

describe('mergeFromPortfolio (FR-CV-03)', () => {
  it('fills an empty CV', () => {
    const cv = mergeFromPortfolio(emptyCvContent(), portfolio, ['skills', 'projects']);
    expect(cv.personal).toMatchObject({ fullName: 'An', headline: 'Backend Dev', email: 'an@example.com', github: 'https://github.com/an' });
    expect(cv.objective).toBe('Tôi viết API.');
    expect(cv.skills).toEqual(['Node.js', 'PostgreSQL']);
    expect(cv.projects[0]!.name).toBe('shop');
  });

  it('keeps the CV’s own wording and only replaces the chosen parts', () => {
    const base = { ...emptyCvContent(), objective: 'Mục tiêu riêng', skills: ['Go'], awards: [{ name: 'Giải nhất', issuer: '', year: '2025' }] };
    base.personal.fullName = 'Tên trên CV';
    const cv = mergeFromPortfolio(base, portfolio, ['projects']);
    expect(cv.personal.fullName).toBe('Tên trên CV');
    expect(cv.objective).toBe('Mục tiêu riêng');
    expect(cv.skills).toEqual(['Go']);
    expect(cv.awards).toHaveLength(1);
    expect(cv.projects).toHaveLength(1);
  });

  it('does not share object references with the portfolio', () => {
    const cv = mergeFromPortfolio(emptyCvContent(), portfolio, ['projects']);
    cv.projects[0]!.tech.push('x');
    expect(portfolio.projects.items[0]!.tech).toEqual(['NestJS']);
  });
});

describe('CV content', () => {
  it('falls back to an empty CV for broken stored data and rejects script links', () => {
    expect(readCv('garbage')).toEqual(emptyCvContent());
    expect(cvContentSchema.safeParse({ personal: { website: 'javascript:alert(1)' } }).success).toBe(false);
  });
});

describe('atsReport (FR-CV-05)', () => {
  it('matches keywords loosely but short ones as whole words', () => {
    const cv = { ...emptyCvContent(), skills: ['NodeJS', 'Docker', 'postgres'], objective: 'Viết REST APIs, CI/CD với GitHub Actions' };
    const r = atsReport(cv, 'backend');
    expect(r.found).toEqual(expect.arrayContaining(['Node.js', 'Docker', 'REST API', 'CI/CD']));
    expect(r.missing).toEqual(expect.arrayContaining(['SQL', 'Redis', 'PostgreSQL']));
    expect(r.score).toBe(Math.round((r.found.length / 15) * 100));
    expect(atsReport({ ...emptyCvContent(), skills: ['Golang'] }, 'frontend').found).not.toContain('Go');
  });

  it('warns about structural gaps', () => {
    const r = atsReport(emptyCvContent(), 'frontend');
    expect(r.score).toBe(0);
    expect(r.warnings).toEqual(expect.arrayContaining(['Thiếu họ tên', 'Cần ít nhất một kinh nghiệm hoặc dự án']));
    const full = { ...emptyCvContent(), objective: 'x', skills: ['a', 'b', 'c', 'd', 'e'], projects: [{ name: 'p', description: '', url: '', repoUrl: '', image: '', tech: [], aiAssisted: false }] };
    full.personal = { ...full.personal, fullName: 'An', email: 'an@example.com' };
    expect(atsReport(full, 'frontend').warnings).toEqual([]);
  });
});
