import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { MailMessage } from '../src/mail/mail.service.js';

const dbUrl = process.env.TEST_DATABASE_URL;
const DOMAIN = 'e2e-portfolio.devhub.test';
const PASSWORD = 'correct-horse-battery';

describe.skipIf(!dbUrl)('Portfolio (e2e, database)', () => {
  let app: NestExpressApplication;
  let prisma: import('../src/prisma/prisma.service.js').PrismaService;
  const mails: MailMessage[] = [];
  const revalidated: string[][] = [];
  const http = () => request(app.getHttpServer());

  async function signUp(tag: string, name = 'Nguyễn Văn An'): Promise<{ auth: { Authorization: string }; userId: string }> {
    const email = `${tag}-${Date.now()}@${DOMAIN}`;
    await http().post('/auth/register').send({ name, email, password: PASSWORD }).expect(201);
    const t = /token=([A-Za-z0-9_-]+)/.exec(mails.filter((m) => m.to === email).at(-1)!.text)![1];
    await http().post('/auth/verify-email').send({ token: t }).expect(200);
    const login = await http().post('/auth/login').send({ email, password: PASSWORD }).expect(200);
    return { auth: { Authorization: `Bearer ${login.body.accessToken}` }, userId: login.body.user.id };
  }

  beforeAll(async () => {
    process.env.DATABASE_URL = dbUrl;
    const { AppModule } = await import('../src/app.module.js');
    const { configureApp } = await import('../src/configure-app.js');
    const { MailService } = await import('../src/mail/mail.service.js');
    const { PrismaService } = await import('../src/prisma/prisma.service.js');
    const { RevalidateService } = await import('../src/portfolio/revalidate.service.js');
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(MailService)
      .useValue({ send: async (m: MailMessage) => (mails.push(m), true) })
      .overrideProvider(RevalidateService)
      .useValue({ revalidate: async (slugs: string[]) => (revalidated.push(slugs), true) })
      .compile();
    app = moduleRef.createNestApplication<NestExpressApplication>({ logger: false });
    configureApp(app);
    await app.init();
    prisma = app.get(PrismaService);
    await prisma.user.deleteMany({ where: { email: { endsWith: `@${DOMAIN}` } } });
  });

  afterAll(async () => {
    await prisma?.user.deleteMany({ where: { email: { endsWith: `@${DOMAIN}` } } });
    await app?.close();
  });

  it('create → edit → conflict → publish → public page → private', async () => {
    const { auth, userId } = await signUp('pf');
    await http().get('/portfolios').expect(401);

    await prisma.githubProfile.create({
      data: {
        userId, githubId: `pf-${Date.now()}`, login: 'pf-octo', htmlUrl: 'https://github.com/pf-octo', bio: 'Thích viết API.',
        repos: { create: [
          { githubRepoId: '1', name: 'shop-api', fullName: 'pf-octo/shop-api', htmlUrl: 'https://github.com/pf-octo/shop-api', homepage: 'javascript:alert(1)', language: 'TypeScript', topics: ['nestjs'], stars: 5, isFeatured: true },
          { githubRepoId: '2', name: 'old', fullName: 'pf-octo/old', htmlUrl: 'https://github.com/pf-octo/old', language: 'PHP', isFeatured: false },
        ] },
      },
    });

    // Create: slug from the Vietnamese name, content pre-filled from the account and GitHub.
    const created = await http().post('/portfolios').set(auth).send({ title: 'Hồ sơ chính', template: 'swiss' }).expect(201);
    const p = created.body;
    expect(p).toMatchObject({ title: 'Hồ sơ chính', status: 'draft', isPublic: false, publishedAt: null, theme: { template: 'swiss' } });
    expect(p.slug).toMatch(/^nguyen-van-an(-\d+)?$/);
    const byType = Object.fromEntries(p.sections.map((s: { type: string }) => [s.type, s]));
    expect(p.sections).toHaveLength(7);
    expect(byType.about.content).toMatchObject({ fullName: 'Nguyễn Văn An', bio: 'Thích viết API.' });
    expect(byType.projects.content.items).toEqual([
      expect.objectContaining({ name: 'shop-api', url: '', repoUrl: 'https://github.com/pf-octo/shop-api', tech: ['TypeScript', 'nestjs'] }),
    ]);
    expect(byType.skills.content.items).toEqual(['TypeScript']);
    expect(byType.contact.content.github).toBe('https://github.com/pf-octo');

    // Another user cannot see or touch it.
    const other = await signUp('pf-other', 'Trần Bình');
    await http().get(`/portfolios/${p.id}`).set(other.auth).expect(404);
    await http().get('/portfolios/not-a-uuid').set(auth).expect(404);

    // Slug rules.
    const reserved = await http().get('/portfolios/slug-check?slug=Admin').set(auth).expect(200);
    expect(reserved.body).toMatchObject({ slug: 'admin', available: false });
    expect(reserved.body.suggestion).toMatch(/^admin-dev/);
    const taken = await http().get(`/portfolios/slug-check?slug=${p.slug.toUpperCase()}`).set(other.auth).expect(200);
    expect(taken.body).toMatchObject({ available: false, suggestion: expect.stringMatching(new RegExp(`^${p.slug}-\\d+$`)) });
    const dup = await http().post('/portfolios').set(other.auth).send({ slug: p.slug }).expect(409);
    expect(dup.body.message).toContain('Gợi ý');

    // Section auto-save with optimistic lock.
    const projects = {
      items: [{ name: 'Shop API', description: 'REST API cho cửa hàng.', repoUrl: 'https://github.com/pf-octo/shop-api', tech: ['NestJS'], aiAssisted: true }],
    };
    const saved = await http().put(`/portfolios/${p.id}/sections/projects`).set(auth).send({ updatedAt: byType.projects.updatedAt, content: projects }).expect(200);
    expect(saved.body.content.items[0]).toMatchObject({ name: 'Shop API', aiAssisted: true });
    const stale = await http().put(`/portfolios/${p.id}/sections/projects`).set(auth).send({ updatedAt: byType.projects.updatedAt, content: { items: [] } }).expect(409);
    expect(stale.body.message).toContain('tải lại');
    await http().put(`/portfolios/${p.id}/sections/projects`).set(auth).send({ updatedAt: saved.body.updatedAt, content: { items: [{ name: 'x', url: 'javascript:alert(1)' }] } }).expect(400);
    await http().put(`/portfolios/${p.id}/sections/poem`).set(auth).send({ updatedAt: saved.body.updatedAt, content: {} }).expect(404);

    // Portfolio settings with optimistic lock.
    const renamed = await http().patch(`/portfolios/${p.id}`).set(auth).send({ updatedAt: p.updatedAt, title: 'Hồ sơ 2026', theme: { mode: 'light' } }).expect(200);
    expect(renamed.body).toMatchObject({ title: 'Hồ sơ 2026', theme: { template: 'swiss', mode: 'light' } });
    await http().patch(`/portfolios/${p.id}`).set(auth).send({ updatedAt: p.updatedAt, title: 'cũ' }).expect(409);

    // Reorder.
    const order = ['projects', 'about', 'skills', 'experience', 'education', 'certificates', 'contact'];
    const reordered = await http().put(`/portfolios/${p.id}/order`).set(auth).send({ order }).expect(200);
    expect(reordered.body.sections.map((s: { type: string }) => s.type)).toEqual(order);
    await http().put(`/portfolios/${p.id}/order`).set(auth).send({ order: ['about'] }).expect(400);

    // Not public before publishing.
    await http().get(`/public/portfolios/${p.slug}`).expect(404);
    await http().patch(`/portfolios/${p.id}/visibility`).set(auth).send({ isPublic: true }).expect(400);

    // Publish → snapshot → revalidate.
    const published = await http().post(`/portfolios/${p.id}/publish`).set(auth).expect(200);
    expect(published.body).toMatchObject({ status: 'published', isPublic: true, hasUnpublishedChanges: false });
    expect(revalidated.at(-1)).toEqual([p.slug]);
    const pub = await http().get(`/public/portfolios/${p.slug.toUpperCase()}`).expect(200);
    expect(pub.body).toMatchObject({ slug: p.slug, title: 'Hồ sơ 2026', theme: { mode: 'light' } });
    expect(pub.body.sections.map((s: { type: string }) => s.type)).toEqual(['projects', 'about', 'skills', 'contact']);

    // Draft edits stay private until the next publish (FR-PF-07).
    const about = reordered.body.sections.find((s: { type: string }) => s.type === 'about');
    await http().put(`/portfolios/${p.id}/sections/about`).set(auth).send({ updatedAt: about.updatedAt, content: { ...about.content, headline: 'Bí mật chưa xuất bản' } }).expect(200);
    expect(JSON.stringify((await http().get(`/public/portfolios/${p.slug}`).expect(200)).body)).not.toContain('Bí mật');
    expect((await http().get(`/portfolios/${p.id}`).set(auth).expect(200)).body.hasUnpublishedChanges).toBe(true);

    // Rename the slug of a live portfolio: old URL stops, new one works.
    const current = (await http().get(`/portfolios/${p.id}`).set(auth).expect(200)).body;
    const newSlug = `an-dev-${Date.now()}`;
    await http().patch(`/portfolios/${p.id}`).set(auth).send({ updatedAt: current.updatedAt, slug: newSlug }).expect(200);
    await http().get(`/public/portfolios/${p.slug}`).expect(404);
    expect((await http().get(`/public/portfolios/${newSlug}`).expect(200)).body.slug).toBe(newSlug);
    expect(revalidated.at(-1)).toEqual([p.slug, newSlug]);

    // Private → 404 at once (FR-PUB-03).
    const priv = await http().patch(`/portfolios/${p.id}/visibility`).set(auth).send({ isPublic: false }).expect(200);
    expect(priv.body.isPublic).toBe(false);
    await http().get(`/public/portfolios/${newSlug}`).expect(404);
    await http().patch(`/portfolios/${p.id}/visibility`).set(auth).send({ isPublic: true }).expect(200);
    await http().get(`/public/portfolios/${newSlug}`).expect(200);

    // Hidden by an admin or a deleted owner: never public (I-03).
    await prisma.portfolio.update({ where: { id: p.id }, data: { status: 'hidden' } });
    await http().get(`/public/portfolios/${newSlug}`).expect(404);
    await http().post(`/portfolios/${p.id}/publish`).set(auth).expect(409);
    await prisma.portfolio.update({ where: { id: p.id }, data: { status: 'published' } });
    await prisma.user.update({ where: { id: userId }, data: { status: 'deleted', deletedAt: new Date() } });
    await http().get(`/public/portfolios/${newSlug}`).expect(404);
    await prisma.user.update({ where: { id: userId }, data: { status: 'active', deletedAt: null } });

    // Duplicate, limit, delete.
    const copy = await http().post(`/portfolios/${p.id}/duplicate`).set(auth).expect(201);
    expect(copy.body).toMatchObject({ status: 'draft', isPublic: false, title: 'Hồ sơ 2026 (bản sao)' });
    expect(copy.body.slug).not.toBe(newSlug);
    expect(copy.body.sections.find((s: { type: string }) => s.type === 'about').content.headline).toBe('Bí mật chưa xuất bản');
    for (let i = 0; i < 3; i++) await http().post('/portfolios').set(auth).send({}).expect(201);
    const limit = await http().post('/portfolios').set(auth).send({}).expect(400);
    expect(limit.body.message).toContain('tối đa 5');
    expect((await http().get('/portfolios').set(auth).expect(200)).body).toHaveLength(5);
    await http().delete(`/portfolios/${p.id}`).set(other.auth).expect(404);
    await http().delete(`/portfolios/${p.id}`).set(auth).expect(204);
    await http().get(`/public/portfolios/${newSlug}`).expect(404);
  });

  it('publishing needs a name and a project', async () => {
    const { auth } = await signUp('pf-empty', 'Lê C');
    const p = (await http().post('/portfolios').set(auth).send({}).expect(201)).body;
    const res = await http().post(`/portfolios/${p.id}/publish`).set(auth).expect(400);
    expect(res.body.message).toContain('ít nhất 1 dự án');
  });

  it('imports an old CV: preview saves nothing, apply fills gaps only (FR-INT-02)', async () => {
    const { auth } = await signUp('pf-import', 'Trần Bình');
    const other = await signUp('pf-import-other');
    const p = (await http().post('/portfolios').set(auth).send({}).expect(201)).body;
    const cv = [
      'Trần Thị Bình',
      'Frontend Engineer',
      'binh@example.com',
      'Kinh nghiệm',
      'Acme Corp - Frontend Engineer',
      '01/2022 - Hiện tại',
      '- Xây dựng design system',
      'Kỹ năng',
      'React, TypeScript, Next.js',
    ].join('\n');

    await http().post('/portfolios/import/preview').send({ text: cv }).expect(401);
    await http().post('/portfolios/import/preview').set(auth).send({ text: 'ngắn' }).expect(400);
    const preview = (await http().post('/portfolios/import/preview').set(auth).send({ text: cv }).expect(200)).body;
    expect(preview.found).toEqual(['about', 'skills', 'experience', 'contact']);
    expect(preview.experience.items[0]).toMatchObject({ company: 'Acme Corp', role: 'Frontend Engineer', start: '2022-01', end: '' });

    // Preview stored nothing.
    const before = (await http().get(`/portfolios/${p.id}`).set(auth).expect(200)).body;
    const skillsBefore = before.sections.find((s: { type: string }) => s.type === 'skills');
    expect(skillsBefore.content.items).toEqual([]);

    // The user already typed a skill and a headline: those must survive.
    const about = before.sections.find((s: { type: string }) => s.type === 'about');
    await http().put(`/portfolios/${p.id}/sections/skills`).set(auth).send({ updatedAt: skillsBefore.updatedAt, content: { items: ['react', 'Go'] } }).expect(200);
    await http().put(`/portfolios/${p.id}/sections/about`).set(auth).send({ updatedAt: about.updatedAt, content: { ...about.content, headline: 'Tự viết' } }).expect(200);

    await http().post(`/portfolios/${p.id}/import`).set(other.auth).send({ text: cv, sections: ['skills'] }).expect(404);
    await http().post(`/portfolios/${p.id}/import`).set(auth).send({ text: cv, sections: [] }).expect(400);
    await http().post(`/portfolios/${p.id}/import`).set(auth).send({ text: cv, sections: ['projects'] }).expect(400);

    const after = (await http().post(`/portfolios/${p.id}/import`).set(auth).send({ text: cv, sections: ['about', 'skills', 'experience'] }).expect(200)).body;
    const get = (type: string) => after.sections.find((s: { type: string }) => s.type === type).content;
    expect(get('skills').items).toEqual(['react', 'Go', 'TypeScript', 'Next.js']);
    expect(get('about').headline).toBe('Tự viết');
    expect(get('experience').items).toHaveLength(1);
    // Not selected → untouched.
    expect(get('contact').email).toBe('');

    // Importing again adds no duplicates.
    const again = (await http().post(`/portfolios/${p.id}/import`).set(auth).send({ text: cv, sections: ['experience'] }).expect(200)).body;
    expect(again.sections.find((s: { type: string }) => s.type === 'experience').content.items).toHaveLength(1);
  });
});
