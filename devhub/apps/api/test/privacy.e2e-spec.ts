import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { MailMessage } from '../src/mail/mail.service.js';

const dbUrl = process.env.TEST_DATABASE_URL;
const DOMAIN = 'e2e-privacy.devhub.test';
const PASSWORD = 'correct-horse-battery';
const UA = { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/140.0' };

describe.skipIf(!dbUrl)('View stats, data export and account deletion (e2e, database)', () => {
  let app: NestExpressApplication;
  let prisma: import('../src/prisma/prisma.service.js').PrismaService;
  let account: import('../src/account/account.service.js').AccountService;
  const mails: MailMessage[] = [];
  const revalidated: string[][] = [];
  const http = () => request(app.getHttpServer());

  async function signUp(tag: string): Promise<{ email: string; auth: { Authorization: string } }> {
    const email = `${tag}-${Date.now()}@${DOMAIN}`;
    await http().post('/auth/register').send({ name: 'Đỗ Minh', email, password: PASSWORD }).expect(201);
    const t = /token=([A-Za-z0-9_-]+)/.exec(mails.filter((m) => m.to === email).at(-1)!.text)![1];
    await http().post('/auth/verify-email').send({ token: t }).expect(200);
    const login = await http().post('/auth/login').send({ email, password: PASSWORD }).expect(200);
    return { email, auth: { Authorization: `Bearer ${login.body.accessToken}` } };
  }

  async function publishedPortfolio(auth: { Authorization: string }): Promise<{ id: string; slug: string }> {
    const p = (await http().post('/portfolios').set(auth).send({}).expect(201)).body;
    const projects = p.sections.find((s: { type: string }) => s.type === 'projects');
    await http().put(`/portfolios/${p.id}/sections/projects`).set(auth).send({ updatedAt: projects.updatedAt, content: { items: [{ name: 'x' }] } }).expect(200);
    await http().post(`/portfolios/${p.id}/publish`).set(auth).expect(200);
    return p;
  }

  beforeAll(async () => {
    process.env.DATABASE_URL = dbUrl;
    const { AppModule } = await import('../src/app.module.js');
    const { configureApp } = await import('../src/configure-app.js');
    const { MailService } = await import('../src/mail/mail.service.js');
    const { PrismaService } = await import('../src/prisma/prisma.service.js');
    const { RevalidateService } = await import('../src/portfolio/revalidate.service.js');
    const { AccountService } = await import('../src/account/account.service.js');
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
    account = app.get(AccountService);
    await prisma.user.deleteMany({ where: { email: { endsWith: `@${DOMAIN}` } } });
  });

  afterAll(async () => {
    await prisma?.user.deleteMany({ where: { email: { endsWith: `@${DOMAIN}` } } });
    await app?.close();
  });

  it('counts visitor views by day and source, but not the owner, bots or drafts', async () => {
    const { auth } = await signUp('views');
    const other = await signUp('views-other');
    const p = await publishedPortfolio(auth);
    const beacon = (slug: string) => http().post(`/public/portfolios/${slug}/views`).set(UA);

    await beacon(p.slug).send({ referrer: 'https://www.linkedin.com/feed/?x=1' }).expect(204);
    await beacon(p.slug).send({}).expect(204);
    await beacon(p.slug).set(other.auth).send({}).expect(204);
    await beacon(p.slug).set(auth).send({}).expect(204); // owner: not counted
    await http().post(`/public/portfolios/${p.slug}/views`).set('User-Agent', 'Googlebot/2.1').send({}).expect(204); // bot
    await beacon('no-such-portfolio-slug').send({}).expect(204); // unknown: silent
    await beacon(p.slug).send({ referrer: 'x'.repeat(3000) }).expect(400);

    const stats = (await http().get(`/portfolios/${p.id}/views?days=7`).set(auth).expect(200)).body;
    expect(stats.total).toBe(3);
    expect(stats.rangeTotal).toBe(3);
    expect(stats.days).toHaveLength(7);
    expect(stats.days.at(-1).count).toBe(3);
    expect(stats.sources).toEqual(expect.arrayContaining([{ source: 'direct', count: 2 }, { source: 'linkedin.com', count: 1 }]));
    expect((await http().get(`/portfolios/${p.id}/views?days=999`).set(auth).expect(200)).body.days).toHaveLength(30);

    await http().get(`/portfolios/${p.id}/views`).set(other.auth).expect(404);
    await http().get(`/portfolios/${p.id}/views`).expect(401);

    // Private again: beacons are ignored.
    await http().patch(`/portfolios/${p.id}/visibility`).set(auth).send({ isPublic: false }).expect(200);
    await beacon(p.slug).send({}).expect(204);
    expect((await http().get(`/portfolios/${p.id}/views`).set(auth).expect(200)).body.total).toBe(3);
  });

  it('updates the account name (FR-AUTH-06)', async () => {
    const { auth } = await signUp('profile');
    await http().patch('/account/profile').send({ fullName: 'Tên mới' }).expect(401);
    const bad = await http().patch('/account/profile').set(auth).send({ fullName: '   ' }).expect(400);
    expect(bad.body.message).toBe('Vui lòng nhập họ tên');
    await http().patch('/account/profile').set(auth).send({ fullName: 'x'.repeat(101) }).expect(400);
    const res = await http().patch('/account/profile').set(auth).send({ fullName: '  Đỗ Minh Anh  ' }).expect(200);
    expect(res.body).toMatchObject({ fullName: 'Đỗ Minh Anh' });
    expect((await http().get('/auth/me').set(auth).expect(200)).body.fullName).toBe('Đỗ Minh Anh');
  });

  it('exports personal data without secrets', async () => {
    const { email, auth } = await signUp('export');
    await publishedPortfolio(auth);
    await http().post('/cvs').set(auth).send({ title: 'CV xuất' }).expect(201);

    await http().get('/account/export').expect(401);
    const res = await http().get('/account/export').set(auth).expect(200);
    expect(res.headers['content-disposition']).toMatch(/^attachment; filename="devhub-data-\d{4}-\d{2}-\d{2}\.json"$/);
    expect(res.headers['cache-control']).toBe('no-store');
    expect(res.body).toMatchObject({ format: 'devhub-export/1', account: { email, fullName: 'Đỗ Minh' } });
    expect(res.body.portfolios).toHaveLength(1);
    expect(res.body.portfolios[0].sections.length).toBeGreaterThan(0);
    expect(res.body.portfolios[0].publishedSnapshot).not.toBeNull();
    expect(res.body.cvs).toHaveLength(1);
    const text = JSON.stringify(res.body);
    expect(text).not.toMatch(/passwordHash|password_hash|accessTokenEnc|tokenHash|\$2[aby]\$/);
  });

  it('deletes the account: confirms, unpublishes, revokes sessions, purges after retention', async () => {
    const { email, auth } = await signUp('delete');
    const p = await publishedPortfolio(auth);
    await http().post('/share-links').set(auth).send({ portfolioId: p.id }).expect(200);
    const login = await http().post('/auth/login').send({ email, password: PASSWORD }).expect(200);
    const cookie = login.headers['set-cookie'];

    await http().delete('/account').set(auth).send({ confirmEmail: 'wrong@example.com', password: PASSWORD }).expect(400);
    await http().delete('/account').set(auth).send({ confirmEmail: email }).expect(400);
    const wrong = await http().delete('/account').set(auth).send({ confirmEmail: email, password: 'nope-nope-nope' }).expect(400);
    expect(wrong.body.message).toBe('Mật khẩu không đúng');
    await http().get(`/public/portfolios/${p.slug}`).expect(200);

    revalidated.length = 0;
    const done = await http().delete('/account').set(auth).send({ confirmEmail: email.toUpperCase(), password: PASSWORD }).expect(200);
    expect(done.body.message).toMatch(/xóa/);
    expect(Date.parse(done.body.purgeAfter)).toBeGreaterThan(Date.now() + 29 * 24 * 3600 * 1000);
    expect(String(done.headers['set-cookie'])).toMatch(/devhub_rt=;/);
    expect(revalidated).toEqual([[p.slug]]);

    await http().get(`/public/portfolios/${p.slug}`).expect(404);
    expect(await prisma.shortLink.count({ where: { portfolioId: p.id } })).toBe(0);
    await http().post('/auth/refresh').set('Cookie', cookie).expect(401);
    await http().post('/auth/login').send({ email, password: PASSWORD }).expect(401);
    await http().get('/auth/me').set(auth).expect(401);
    await http().get('/account/export').set(auth).expect(401);
    await http().delete('/account').set(auth).send({ confirmEmail: email, password: PASSWORD }).expect(401);

    // Inside the retention window nothing is erased; after it, everything is.
    const user = await prisma.user.findUniqueOrThrow({ where: { email } });
    expect(await account.purgeExpired()).toBe(0);
    await account.purgeExpired(user.deletedAt!.getTime() + 31 * 24 * 3600 * 1000);
    expect(await prisma.user.findUnique({ where: { email } })).toBeNull();
    expect(await prisma.portfolio.count({ where: { id: p.id } })).toBe(0);
  });
});
