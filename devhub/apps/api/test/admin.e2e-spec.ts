import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { MailMessage } from '../src/mail/mail.service.js';

const dbUrl = process.env.TEST_DATABASE_URL;
const DOMAIN = 'e2e-admin.devhub.test';
const PASSWORD = 'correct-horse-battery';

describe.skipIf(!dbUrl)('Admin, notifications and welcome email (e2e, database)', () => {
  let app: NestExpressApplication;
  let prisma: import('../src/prisma/prisma.service.js').PrismaService;
  const mails: MailMessage[] = [];
  const http = () => request(app.getHttpServer());
  const flush = () => new Promise((r) => setTimeout(r, 300));

  async function signUp(tag: string): Promise<{ id: string; email: string; auth: { Authorization: string }; cookie: string[] }> {
    const email = `${tag}-${Date.now()}@${DOMAIN}`;
    await http().post('/auth/register').send({ name: 'Lý Hoa', email, password: PASSWORD }).expect(201);
    const t = /token=([A-Za-z0-9_-]+)/.exec(mails.filter((m) => m.to === email).at(-1)!.text)![1];
    await http().post('/auth/verify-email').send({ token: t }).expect(200);
    return { ...(await login(email)), email };
  }

  async function login(email: string): Promise<{ id: string; auth: { Authorization: string }; cookie: string[] }> {
    const res = await http().post('/auth/login').send({ email, password: PASSWORD }).expect(200);
    return { id: res.body.user.id, auth: { Authorization: `Bearer ${res.body.accessToken}` }, cookie: res.headers['set-cookie'] as unknown as string[] };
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

  it('sends a welcome email and notification once the email is verified', async () => {
    const { email, auth } = await signUp('welcome');
    await flush();
    expect(mails.filter((m) => m.to === email).map((m) => m.subject)).toEqual(['Xác thực email DevHub', 'Chào mừng bạn đến với DevHub']);
    const list = (await http().get('/notifications').set(auth).expect(200)).body;
    expect(list.unread).toBe(1);
    expect(list.items[0]).toMatchObject({ kind: 'welcome', link: '/workspace/portfolio', readAt: null });

    await http().post('/notifications/read').set(auth).send({ ids: ['not-a-uuid'] }).expect(400);
    const read = (await http().post('/notifications/read').set(auth).send({}).expect(200)).body;
    expect(read.unread).toBe(0);
    expect(read.items[0].readAt).not.toBeNull();
    await http().get('/notifications').expect(401);
  });

  it('admin: guard, stats, hide/restore portfolio with reason, lock/unlock user, audit log', async () => {
    const admin = await signUp('admin');
    const owner = await signUp('owner');
    const p = await publishedPortfolio(owner.auth);

    // A developer token cannot use the admin API, even with a forged role claim the DB disagrees with.
    await http().get('/admin/stats').set(owner.auth).expect(403);
    await http().get('/admin/stats').expect(401);
    await prisma.user.update({ where: { id: admin.id }, data: { role: 'admin' } });
    await http().get('/admin/stats').set(admin.auth).expect(403); // old token still says developer
    const a = await login(admin.email);

    const stats = (await http().get('/admin/stats').set(a.auth).expect(200)).body;
    expect(stats.users.total).toBeGreaterThanOrEqual(2);
    expect(stats.portfolios.public).toBeGreaterThanOrEqual(1);

    const users = (await http().get(`/admin/users?q=owner-`).set(a.auth).expect(200)).body;
    expect(users.items.some((u: { id: string }) => u.id === owner.id)).toBe(true);
    const list = (await http().get(`/admin/portfolios?q=${p.slug}`).set(a.auth).expect(200)).body;
    expect(list.items[0]).toMatchObject({ id: p.id, status: 'published', isPublic: true, owner: { id: owner.id } });

    // Hide with a reason
    await http().post(`/admin/portfolios/${p.id}/hide`).set(a.auth).send({ reason: 'x' }).expect(400);
    const before = (await http().get(`/portfolios/${p.id}`).set(owner.auth).expect(200)).body.updatedAt;
    const hidden = (await http().post(`/admin/portfolios/${p.id}/hide`).set(a.auth).send({ reason: 'Nội dung vi phạm điều khoản' }).expect(200)).body;
    expect(hidden).toMatchObject({ status: 'hidden', isPublic: false, hiddenReason: 'Nội dung vi phạm điều khoản' });
    await http().post(`/admin/portfolios/${p.id}/hide`).set(a.auth).send({ reason: 'Nội dung vi phạm' }).expect(409);
    await http().get(`/public/portfolios/${p.slug}`).expect(404);
    const mine = (await http().get(`/portfolios/${p.id}`).set(owner.auth).expect(200)).body;
    expect(mine).toMatchObject({ status: 'hidden', hiddenReason: 'Nội dung vi phạm điều khoản', updatedAt: before });
    await http().post(`/portfolios/${p.id}/publish`).set(owner.auth).expect(409);
    const note = (await http().get('/notifications').set(owner.auth).expect(200)).body.items[0];
    expect(note).toMatchObject({ kind: 'portfolio_hidden', link: `/workspace/portfolio/${p.id}` });
    expect(note.body).toContain('Nội dung vi phạm điều khoản');
    expect((await http().get('/admin/portfolios?hidden=1').set(a.auth).expect(200)).body.items.map((r: { id: string }) => r.id)).toContain(p.id);

    // Restore: back to published but private until the owner turns it on.
    const restored = (await http().post(`/admin/portfolios/${p.id}/restore`).set(a.auth).expect(200)).body;
    expect(restored).toMatchObject({ status: 'published', isPublic: false, hiddenReason: null });
    await http().post(`/admin/portfolios/${p.id}/restore`).set(a.auth).expect(409);
    await http().patch(`/portfolios/${p.id}/visibility`).set(owner.auth).send({ isPublic: true }).expect(200);
    await http().get(`/public/portfolios/${p.slug}`).expect(200);

    // Lock
    await http().patch(`/admin/users/${a.id}/lock`).set(a.auth).send({ locked: true, reason: 'test' }).expect(400);
    await http().patch(`/admin/users/${owner.id}/lock`).set(a.auth).send({ locked: true }).expect(400);
    const locked = (await http().patch(`/admin/users/${owner.id}/lock`).set(a.auth).send({ locked: true, reason: 'Spam' }).expect(200)).body;
    expect(locked.status).toBe('locked');
    const denied = await http().post('/auth/login').send({ email: owner.email, password: PASSWORD }).expect(403);
    expect(denied.body.message).toMatch(/quản trị viên khóa/);
    await http().post('/auth/refresh').set('Cookie', owner.cookie).expect(401);
    await http().get(`/public/portfolios/${p.slug}`).expect(404);

    // Resetting the password must not lift an admin lock.
    await http().post('/auth/forgot-password').send({ email: owner.email }).expect(200);
    await flush();
    const rt = /token=([A-Za-z0-9_-]+)/.exec(mails.filter((m) => m.to === owner.email).at(-1)!.text)![1];
    await http().post('/auth/reset-password').send({ token: rt, password: PASSWORD }).expect(200);
    await http().post('/auth/login').send({ email: owner.email, password: PASSWORD }).expect(403);

    // Admins cannot lock each other.
    const other = await signUp('admin2');
    await prisma.user.update({ where: { id: other.id }, data: { role: 'admin' } });
    await http().patch(`/admin/users/${other.id}/lock`).set(a.auth).send({ locked: true, reason: 'nope' }).expect(400);

    expect((await http().patch(`/admin/users/${owner.id}/lock`).set(a.auth).send({ locked: false }).expect(200)).body.status).toBe('active');
    await login(owner.email);
    await http().get(`/public/portfolios/${p.slug}`).expect(200);

    const log = (await http().get('/admin/log').set(a.auth).expect(200)).body.items.filter((r: { targetId: string }) => r.targetId === p.id || r.targetId === owner.id);
    expect(log.map((r: { action: string }) => r.action)).toEqual(['unlock_user', 'lock_user', 'restore_portfolio', 'hide_portfolio']);
    expect(log.find((r: { action: string }) => r.action === 'hide_portfolio')).toMatchObject({ reason: 'Nội dung vi phạm điều khoản', targetLabel: p.slug });
    expect(log.find((r: { action: string }) => r.action === 'lock_user')).toMatchObject({ targetType: 'user', targetLabel: owner.email, reason: 'Spam' });

    // Demoted in the DB: the still-valid admin token stops working at once.
    await prisma.user.update({ where: { id: a.id }, data: { role: 'developer' } });
    await http().get('/admin/stats').set(a.auth).expect(403);
  });

  it('admin manages the template catalogue: rename, hide, order; hidden templates cannot be picked (FR-TPL-02)', async () => {
    const admin = await signUp('tpl-admin');
    const dev = await signUp('tpl-dev');
    await prisma.user.update({ where: { id: admin.id }, data: { role: 'admin' } });
    const a = await login(admin.email);
    const original = await prisma.template.findUniqueOrThrow({ where: { key: 'terminal' } });

    try {
      // Seeded on start-up from the code's catalogue; public list needs no login.
      const pub = (await http().get('/templates').expect(200)).body as Array<{ key: string }>;
      expect(pub.map((t) => t.key)).toEqual(expect.arrayContaining(['dev-dark', 'terminal', 'swiss', 'bento']));

      await http().get('/admin/templates').set(dev.auth).expect(403);
      await http().patch('/admin/templates/terminal').set(dev.auth).send({ isActive: false }).expect(403);
      await http().patch('/admin/templates/khong-co').set(a.auth).send({ isActive: false }).expect(404);
      await http().patch('/admin/templates/terminal').set(a.auth).send({}).expect(400);
      await http().patch('/admin/templates/terminal').set(a.auth).send({ categories: ['Không có'] }).expect(400);
      expect((await http().patch('/admin/templates/dev-dark').set(a.auth).send({ isActive: false }).expect(400)).body.message).toContain('mặc định');

      const updated = (
        await http().patch('/admin/templates/terminal').set(a.auth).send({ name: 'Terminal Pro', tagline: 'Mới', categories: ['Developer'], isActive: false, sortOrder: 9 }).expect(200)
      ).body;
      expect(updated).toMatchObject({ key: 'terminal', name: 'Terminal Pro', tagline: 'Mới', categories: ['Developer'], isActive: false, sortOrder: 9 });

      // Hidden: gone from the public list, still listed for admins, refused for new portfolios.
      expect(((await http().get('/templates').expect(200)).body as Array<{ key: string }>).map((t) => t.key)).not.toContain('terminal');
      expect(((await http().get('/admin/templates').set(a.auth).expect(200)).body as Array<{ key: string }>).at(-1)!.key).toBe('terminal');
      expect((await http().post('/portfolios').set(dev.auth).send({ template: 'terminal' }).expect(400)).body.message).toContain('tạm ngừng');
      await http().post('/portfolios').set(dev.auth).send({ template: 'swiss' }).expect(201);

      const log = (await http().get('/admin/log').set(a.auth).expect(200)).body.items;
      expect(log[0]).toMatchObject({ action: 'update_template', targetType: 'template', targetLabel: 'terminal' });

      await http().patch('/admin/templates/terminal').set(a.auth).send({ isActive: true }).expect(200);
      await http().post('/portfolios').set(dev.auth).send({ template: 'terminal' }).expect(201);
    } finally {
      await prisma.template.update({
        where: { key: 'terminal' },
        data: { name: original.name, tagline: original.tagline, categories: original.categories, isActive: true, sortOrder: original.sortOrder },
      });
    }
  });
});
