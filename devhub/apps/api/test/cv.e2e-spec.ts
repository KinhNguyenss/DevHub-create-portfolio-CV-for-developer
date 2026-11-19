import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { MailMessage } from '../src/mail/mail.service.js';

const dbUrl = process.env.TEST_DATABASE_URL;
const DOMAIN = 'e2e-cv.devhub.test';
const PASSWORD = 'correct-horse-battery';

describe.skipIf(!dbUrl)('CV (e2e, database)', () => {
  let app: NestExpressApplication;
  let prisma: import('../src/prisma/prisma.service.js').PrismaService;
  const mails: MailMessage[] = [];
  const http = () => request(app.getHttpServer());

  async function signUp(tag: string): Promise<{ Authorization: string }> {
    const email = `${tag}-${Date.now()}@${DOMAIN}`;
    await http().post('/auth/register').send({ name: 'Phạm Minh', email, password: PASSWORD }).expect(201);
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

  it('create from portfolio → edit → sync → export → versions', async () => {
    const auth = await signUp('cv');
    await http().get('/cvs').expect(401);

    // A portfolio with a project and skills to copy from.
    const p = (await http().post('/portfolios').set(auth).send({ title: 'P' }).expect(201)).body;
    const sec = (t: string) => p.sections.find((s: { type: string }) => s.type === t);
    await http().put(`/portfolios/${p.id}/sections/skills`).set(auth).send({ updatedAt: sec('skills').updatedAt, content: { items: ['Node.js', 'Docker'] } }).expect(200);
    await http().put(`/portfolios/${p.id}/sections/projects`).set(auth).send({ updatedAt: sec('projects').updatedAt, content: { items: [{ name: 'shop-api', description: 'REST API' }] } }).expect(200);

    const blank = (await http().post('/cvs').set(auth).send({}).expect(201)).body;
    expect(blank).toMatchObject({ title: 'CV của tôi', lastExportedAt: null, content: { personal: { fullName: 'Phạm Minh' }, skills: [] } });

    const cv = (await http().post('/cvs').set(auth).send({ title: 'CV Backend', portfolioId: p.id }).expect(201)).body;
    expect(cv.content.skills).toEqual(['Node.js', 'Docker']);
    expect(cv.content.projects[0]).toMatchObject({ name: 'shop-api', description: 'REST API' });

    // Others cannot read it; bad ids are 404.
    const other = await signUp('cv-other');
    await http().get(`/cvs/${cv.id}`).set(other).expect(404);
    await http().post('/cvs').set(other).send({ portfolioId: p.id }).expect(404);
    await http().get('/cvs/nope').set(auth).expect(404);

    // Edit with optimistic lock.
    const content = { ...cv.content, objective: 'Tìm vị trí Backend', awards: [{ name: 'Hackathon 2025', year: '2025' }] };
    const edited = (await http().put(`/cvs/${cv.id}`).set(auth).send({ updatedAt: cv.updatedAt, content }).expect(200)).body;
    expect(edited.content).toMatchObject({ objective: 'Tìm vị trí Backend', awards: [{ name: 'Hackathon 2025', issuer: '', year: '2025' }] });
    await http().put(`/cvs/${cv.id}`).set(auth).send({ updatedAt: cv.updatedAt, title: 'x' }).expect(409);
    await http().put(`/cvs/${cv.id}`).set(auth).send({ updatedAt: edited.updatedAt, content: { personal: { linkedin: 'javascript:x' } } }).expect(400);

    // Sync: portfolio changed, only skills are pulled again; the objective stays.
    const latestSkills = (await http().get(`/portfolios/${p.id}`).set(auth).expect(200)).body.sections.find((s: { type: string }) => s.type === 'skills');
    await http().put(`/portfolios/${p.id}/sections/skills`).set(auth).send({ updatedAt: latestSkills.updatedAt, content: { items: ['Go'] } }).expect(200);
    const synced = (await http().post(`/cvs/${cv.id}/sync`).set(auth).send({ updatedAt: edited.updatedAt, portfolioId: p.id, parts: ['skills'] }).expect(200)).body;
    expect(synced.content).toMatchObject({ skills: ['Go'], objective: 'Tìm vị trí Backend' });
    expect(synced.content.projects).toHaveLength(1);

    // Export keeps updatedAt (not a content edit).
    const exported = (await http().post(`/cvs/${cv.id}/exported`).set(auth).expect(200)).body;
    expect(exported.lastExportedAt).not.toBeNull();
    expect(exported.updatedAt).toBe(synced.updatedAt);

    // Versions (FR-CV-06).
    const copy = (await http().post(`/cvs/${cv.id}/duplicate`).set(auth).expect(201)).body;
    expect(copy).toMatchObject({ title: 'CV Backend (bản sao)', lastExportedAt: null, content: { skills: ['Go'] } });
    expect((await http().get('/cvs').set(auth).expect(200)).body.map((c: { title: string }) => c.title)).toEqual(['CV của tôi', 'CV Backend', 'CV Backend (bản sao)']);
    await http().delete(`/cvs/${copy.id}`).set(other).expect(404);
    await http().delete(`/cvs/${copy.id}`).set(auth).expect(204);
    expect((await http().get('/cvs').set(auth).expect(200)).body).toHaveLength(2);
  });
});
