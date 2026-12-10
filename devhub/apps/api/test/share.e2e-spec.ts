import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { MailMessage } from '../src/mail/mail.service.js';

const dbUrl = process.env.TEST_DATABASE_URL;
const DOMAIN = 'e2e-share.devhub.test';
const PASSWORD = 'correct-horse-battery';
const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);

describe.skipIf(!dbUrl)('Share links and uploads (e2e, database)', () => {
  let app: NestExpressApplication;
  let prisma: import('../src/prisma/prisma.service.js').PrismaService;
  const mails: MailMessage[] = [];
  const http = () => request(app.getHttpServer());

  async function signUp(tag: string): Promise<{ Authorization: string }> {
    const email = `${tag}-${Date.now()}@${DOMAIN}`;
    await http().post('/auth/register').send({ name: 'Võ Lan', email, password: PASSWORD }).expect(201);
    const t = /token=([A-Za-z0-9_-]+)/.exec(mails.filter((m) => m.to === email).at(-1)!.text)![1];
    await http().post('/auth/verify-email').send({ token: t }).expect(200);
    const login = await http().post('/auth/login').send({ email, password: PASSWORD }).expect(200);
    return { Authorization: `Bearer ${login.body.accessToken}` };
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
      .useValue({ revalidate: async () => true })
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

  it('portfolio and CV short links: create once, resolve, count, revoke', async () => {
    const auth = await signUp('share');
    const other = await signUp('share-other');
    const p = (await http().post('/portfolios').set(auth).send({}).expect(201)).body;
    const cv = (await http().post('/cvs').set(auth).send({ title: 'CV chia sẻ' }).expect(201)).body;

    await http().post('/share-links').send({ portfolioId: p.id }).expect(401);
    await http().post('/share-links').set(auth).send({}).expect(400);
    await http().post('/share-links').set(auth).send({ portfolioId: p.id, cvId: cv.id }).expect(400);
    await http().post('/share-links').set(other).send({ portfolioId: p.id }).expect(404);
    expect((await http().get(`/share-links?portfolioId=${p.id}`).set(auth).expect(200)).body).toEqual({ link: null });

    const link = (await http().post('/share-links').set(auth).send({ portfolioId: p.id }).expect(200)).body;
    expect(link).toMatchObject({ target: 'portfolio', clicks: 0, path: `/s/${link.code}` });
    expect((await http().post('/share-links').set(auth).send({ portfolioId: p.id }).expect(200)).body.code).toBe(link.code);

    // A draft portfolio is not reachable through its short link either.
    await http().get(`/public/s/${link.code}`).expect(404);
    const pf = (await http().get(`/portfolios/${p.id}`).set(auth).expect(200)).body;
    const projects = pf.sections.find((s: { type: string }) => s.type === 'projects');
    await http().put(`/portfolios/${p.id}/sections/projects`).set(auth).send({ updatedAt: projects.updatedAt, content: { items: [{ name: 'x' }] } }).expect(200);
    await http().post(`/portfolios/${p.id}/publish`).set(auth).expect(200);
    expect((await http().get(`/public/s/${link.code}`).expect(200)).body).toEqual({ type: 'portfolio', slug: p.slug });

    const cvLink = (await http().post('/share-links').set(auth).send({ cvId: cv.id }).expect(200)).body;
    const resolved = (await http().get(`/public/s/${cvLink.code}`).expect(200)).body;
    expect(resolved).toMatchObject({ type: 'cv', title: 'CV chia sẻ', content: { personal: { fullName: 'Võ Lan' } } });

    expect((await http().get(`/share-links?portfolioId=${p.id}`).set(auth).expect(200)).body.link.clicks).toBe(1);
    await http().get('/public/s/bad!code').expect(404);

    await http().delete(`/share-links/${cvLink.code}`).set(other).expect(404);
    await http().delete(`/share-links/${cvLink.code}`).set(auth).expect(204);
    await http().get(`/public/s/${cvLink.code}`).expect(404);

    // Deleting the portfolio removes its link.
    await http().delete(`/portfolios/${p.id}`).set(auth).expect(204);
    await http().get(`/public/s/${link.code}`).expect(404);
  });

  it('upload validates kind, size and the real file type', async () => {
    const auth = await signUp('upload');
    await http().post('/uploads/image?kind=avatar').attach('file', PNG, 'a.png').expect(401);
    const badKind = await http().post('/uploads/image?kind=banner').set(auth).attach('file', PNG, 'a.png').expect(400);
    expect(badKind.body.message).toBe('Loại ảnh không hợp lệ');
    expect((await http().post('/uploads/image?kind=avatar').set(auth).expect(400)).body.message).toBe('Chưa chọn ảnh');
    const svg = await http().post('/uploads/image?kind=avatar').set(auth).attach('file', Buffer.from('<svg onload="alert(1)"/>'), { filename: 'a.png', contentType: 'image/png' }).expect(400);
    expect(svg.body.message).toBe('Chỉ nhận ảnh JPG, PNG hoặc WebP');
    const big = Buffer.concat([PNG, Buffer.alloc(5 * 1024 * 1024)]);
    expect((await http().post('/uploads/image?kind=avatar').set(auth).attach('file', big, 'big.png').expect(413)).body.message).toContain('tối đa 5 MB');
    // The test env has no CLOUDINARY_URL: a valid image gets a clear 503, not a crash.
    expect((await http().post('/uploads/image?kind=project').set(auth).attach('file', PNG, 'a.png').expect(503)).body.message).toBe('Tính năng tải ảnh chưa được cấu hình');
  });
});
