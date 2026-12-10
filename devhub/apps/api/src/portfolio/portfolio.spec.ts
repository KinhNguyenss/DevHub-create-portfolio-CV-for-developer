import type { Portfolio, PortfolioSection } from '@prisma/client';
import { contactContentSchema, emptySectionContent, projectsContentSchema, SECTION_TYPES, themeConfigSchema, updatePortfolioSchema, type PortfolioSectionDto } from '@devhub/shared-types';
import { buildSnapshot, hasContent, MSG, publishProblems, readContent, readTheme, toDto, toSummary } from './portfolio.service.js';

const t0 = new Date('2026-12-01T00:00:00.000Z');
const t1 = new Date('2026-12-02T00:00:00.000Z');

function section(type: PortfolioSection['type'], contentJson: unknown, orderIndex: number, updatedAt = t0): PortfolioSection {
  return { id: `s-${type}`, portfolioId: 'p1', type, contentJson: contentJson as PortfolioSection['contentJson'], orderIndex, createdAt: t0, updatedAt };
}

function portfolio(over: Partial<Portfolio> = {}, sections: PortfolioSection[] = []): Portfolio & { sections: PortfolioSection[] } {
  return {
    id: 'p1', userId: 'u1', templateId: null, slug: 'an-nguyen', title: 'Portfolio', themeConfig: {}, status: 'draft', isPublic: false,
    viewCount: 0, publishedAt: null, hiddenReason: null, createdAt: t0, updatedAt: t0, ...over, sections,
  };
}

const dtoSections = (about: object, projects: object[]): PortfolioSectionDto[] => [
  { type: 'about', content: { ...emptySectionContent('about'), ...about }, orderIndex: 0, updatedAt: t0.toISOString() },
  { type: 'projects', content: { items: projects }, orderIndex: 1, updatedAt: t0.toISOString() } as PortfolioSectionDto,
];

describe('shared portfolio schemas', () => {
  it('rejects script URLs and accepts http(s) or empty', () => {
    for (const bad of ['javascript:alert(1)', 'data:text/html,x', 'ftp://x.y', 'https://a.b/"onmouseover=x']) {
      expect(projectsContentSchema.safeParse({ items: [{ name: 'x', url: bad }] }).success).toBe(false);
    }
    expect(projectsContentSchema.parse({ items: [{ name: 'x', url: 'https://ok.dev', repoUrl: '' }] }).items[0]).toMatchObject({ url: 'https://ok.dev', tech: [], aiAssisted: false });
  });

  it('validates contact email, theme colour and the optimistic lock field', () => {
    expect(contactContentSchema.safeParse({ email: 'nope' }).success).toBe(false);
    expect(contactContentSchema.parse({ email: '' }).email).toBe('');
    expect(themeConfigSchema.safeParse({ accent: 'red' }).success).toBe(false);
    expect(updatePortfolioSchema.safeParse({ title: 'x' }).success).toBe(false);
  });

  it('caps list sizes', () => {
    const many = Array.from({ length: 41 }, (_, i) => `s${i}`);
    expect(projectsContentSchema.safeParse({ items: Array.from({ length: 21 }, () => ({ name: 'x' })) }).success).toBe(false);
    expect(emptySectionContent('skills')).toEqual({ items: [] });
    expect(readContent('skills', { items: many })).toEqual({ items: [] });
  });
});

describe('portfolio mapping', () => {
  it('falls back to defaults for broken stored theme or content', () => {
    expect(readTheme({ template: 'nope' })).toEqual({ template: 'dev-dark', mode: 'dark', accent: '#22c55e' });
    expect(readTheme(null).template).toBe('dev-dark');
    expect(readContent('about', 'garbage')).toEqual(emptySectionContent('about'));
  });

  it('orders sections and flags edits made after publishing', () => {
    const p = portfolio({ status: 'published', publishedAt: t0 }, [section('projects', { items: [] }, 1), section('about', { fullName: 'An' }, 0, t1)]);
    const dto = toDto(p);
    expect(dto.sections.map((s) => s.type)).toEqual(['about', 'projects']);
    expect(dto.hasUnpublishedChanges).toBe(true);
    expect(toSummary(portfolio({ publishedAt: t1 }, [section('about', {}, 0)])).hasUnpublishedChanges).toBe(false);
    expect(toSummary(portfolio()).hasUnpublishedChanges).toBe(false);
  });
});

describe('publishing rules', () => {
  it('needs a name and at least one project (UC-03)', () => {
    expect(publishProblems(dtoSections({}, []))).toEqual([MSG.needAbout, MSG.needProject]);
    expect(publishProblems(dtoSections({ fullName: '  ' }, [{ name: 'x' }]))).toEqual([MSG.needAbout]);
    expect(publishProblems(dtoSections({ fullName: 'An' }, [{ name: 'x' }]))).toEqual([]);
  });

  it('leaves empty sections out of the snapshot', () => {
    const p = portfolio({}, SECTION_TYPES.map((type, i) => section(type, type === 'about' ? { fullName: 'An' } : type === 'contact' ? { github: 'https://github.com/an' } : {}, i)));
    const snap = buildSnapshot(toDto(p), t1);
    expect(snap.sections.map((s) => s.type)).toEqual(['about', 'contact']);
    expect(snap).toMatchObject({ slug: 'an-nguyen', publishedAt: t1.toISOString(), theme: { template: 'dev-dark' } });
    expect(hasContent('contact', emptySectionContent('contact'))).toBe(false);
    expect(hasContent('skills', { items: ['Go'] })).toBe(true);
  });
});
