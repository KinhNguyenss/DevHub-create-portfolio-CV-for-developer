import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { MailMessage } from '../src/mail/mail.service.js';

// Runs against a real database: set TEST_DATABASE_URL (CI uses a Postgres
// service container). Never point it at production.
const dbUrl = process.env.TEST_DATABASE_URL;
const DOMAIN = 'e2e.devhub.test';
const PASSWORD = 'correct-horse-battery';

describe.skipIf(!dbUrl)('Auth (e2e, database)', () => {
  let app: NestExpressApplication;
  let prisma: import('../src/prisma/prisma.service.js').PrismaService;
  const mails: MailMessage[] = [];
  const http = () => request(app.getHttpServer());
  const email = (tag: string) => `${tag}-${Date.now()}@${DOMAIN}`;
  const tokenFrom = (m: MailMessage | undefined) => /token=([A-Za-z0-9_-]+)/.exec(m?.text ?? '')?.[1] ?? '';
  const lastMailTo = (to: string) => mails.filter((m) => m.to === to).at(-1);
  const refreshCookie = (res: request.Response) =>
    ([] as string[]).concat(res.headers['set-cookie'] ?? []).find((c) => c.startsWith('devhub_rt=') && !c.startsWith('devhub_rt=;'));
  const cookiePair = (setCookie: string | undefined) => setCookie?.split(';')[0] ?? '';

  async function registerAndVerify(addr: string) {
    await http().post('/auth/register').send({ name: 'Nguyễn Văn A', email: addr, password: PASSWORD }).expect(201);
    await http().post('/auth/verify-email').send({ token: tokenFrom(lastMailTo(addr)) }).expect(200);
  }

  beforeAll(async () => {
    process.env.DATABASE_URL = dbUrl;
    const { AppModule } = await import('../src/app.module.js');
    const { configureApp } = await import('../src/configure-app.js');
    const { MailService } = await import('../src/mail/mail.service.js');
    const { PrismaService } = await import('../src/prisma/prisma.service.js');
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(MailService)
      .useValue({ send: async (m: MailMessage) => (mails.push(m), true) })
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
    vi.restoreAllMocks();
  });

  it('register → verify → login → me → refresh → logout', async () => {
    const addr = email('flow');
    const reg = await http().post('/auth/register').send({ name: 'Nguyễn Văn A', email: addr.toUpperCase(), password: PASSWORD }).expect(201);
    expect(reg.body.message).toContain('kiểm tra email');

    const user = await prisma.user.findUniqueOrThrow({ where: { email: addr } });
    expect(user.status).toBe('unverified');
    expect(user.passwordHash).not.toContain(PASSWORD);

    // Correct password but not verified yet.
    await http().post('/auth/login').send({ email: addr, password: PASSWORD }).expect(403);

    const token = tokenFrom(lastMailTo(addr));
    expect(lastMailTo(addr)?.text).toContain(`http://localhost:3000/verify-email?token=${token}`);
    await http().post('/auth/verify-email').send({ token }).expect(200);
    await http().post('/auth/verify-email').send({ token }).expect(403); // single use

    const login = await http().post('/auth/login').send({ email: addr, password: PASSWORD }).expect(200);
    expect(login.body).toMatchObject({ expiresIn: 900, user: { email: addr, fullName: 'Nguyễn Văn A', githubLogin: null } });
    expect(login.body.user.passwordHash).toBeUndefined();
    const cookie = refreshCookie(login);
    expect(cookie).toMatch(/HttpOnly/);
    expect(cookie).toMatch(/SameSite=Strict/);
    expect(cookie).toMatch(/Path=\/api\/auth/);
    expect(login.headers['cache-control']).toBe('no-store');

    const me = await http().get('/auth/me').set('Authorization', `Bearer ${login.body.accessToken}`).expect(200);
    expect(me.body.email).toBe(addr);
    await http().get('/auth/me').expect(401);
    await http().get('/auth/me').set('Authorization', 'Bearer not-a-jwt').expect(401);

    const refreshed = await http().post('/auth/refresh').set('Cookie', cookiePair(cookie)).expect(200);
    const cookie2 = refreshCookie(refreshed);
    expect(cookie2).toBeDefined();
    expect(cookie2).not.toBe(cookie);
    await http().post('/auth/refresh').set('Cookie', cookiePair(cookie)).expect(401); // rotated: single use

    await http().post('/auth/logout').set('Cookie', cookiePair(cookie2)).expect(204);
    await http().post('/auth/refresh').set('Cookie', cookiePair(cookie2)).expect(401);
    await http().post('/auth/refresh').expect(401);
  });

  it('does not reveal whether an email is registered', async () => {
    const addr = email('enum');
    await registerAndVerify(addr);
    const again = await http().post('/auth/register').send({ name: 'X', email: addr, password: PASSWORD }).expect(201);
    const fresh = await http().post('/auth/register').send({ name: 'X', email: email('fresh'), password: PASSWORD }).expect(201);
    expect(again.body).toEqual(fresh.body);

    const wrongPw = await http().post('/auth/login').send({ email: addr, password: 'wrong-password' }).expect(401);
    const noUser = await http().post('/auth/login').send({ email: email('nobody'), password: 'wrong-password' }).expect(401);
    expect(wrongPw.body).toEqual(noUser.body);

    const n = mails.length;
    const forgotUnknown = await http().post('/auth/forgot-password').send({ email: email('nobody') }).expect(200);
    expect(mails.length).toBe(n);
    const forgotKnown = await http().post('/auth/forgot-password').send({ email: addr }).expect(200);
    expect(forgotKnown.body).toEqual(forgotUnknown.body);
  });

  it('locks the account for 15 minutes after 5 failed logins', async () => {
    const addr = email('lock');
    await registerAndVerify(addr);
    for (let i = 0; i < 4; i++) await http().post('/auth/login').send({ email: addr, password: 'wrong-password' }).expect(401);
    await http().post('/auth/login').send({ email: addr, password: 'wrong-password' }).expect(403);
    const locked = await http().post('/auth/login').send({ email: addr, password: PASSWORD }).expect(403);
    expect(locked.body.message).toContain('15 phút');
    const user = await prisma.user.findUniqueOrThrow({ where: { email: addr } });
    expect(user.lockedUntil!.getTime()).toBeGreaterThan(Date.now() + 14 * 60 * 1000);
  });

  it('resets the password once and signs out other sessions', async () => {
    const addr = email('reset');
    await registerAndVerify(addr);
    const login = await http().post('/auth/login').send({ email: addr, password: PASSWORD }).expect(200);

    await http().post('/auth/forgot-password').send({ email: addr }).expect(200);
    const token = tokenFrom(lastMailTo(addr));
    expect(lastMailTo(addr)?.text).toContain('/reset-password?token=');
    await http().post('/auth/reset-password').send({ token, password: 'short' }).expect(400);
    await http().post('/auth/reset-password').send({ token, password: 'a-brand-new-password' }).expect(200);
    await http().post('/auth/reset-password').send({ token, password: 'another-password-1' }).expect(403);

    await http().post('/auth/refresh').set('Cookie', cookiePair(refreshCookie(login))).expect(401);
    await http().post('/auth/login').send({ email: addr, password: PASSWORD }).expect(401);
    await http().post('/auth/login').send({ email: addr, password: 'a-brand-new-password' }).expect(200);
  });

  it('rejects invalid input with a 400', async () => {
    const res = await http().post('/auth/register').send({ email: 'not-an-email', password: PASSWORD, name: 'A' }).expect(400);
    expect(res.body).toEqual({ statusCode: 400, error: 'BAD_REQUEST', message: 'Email không hợp lệ' });
    await http().post('/auth/verify-email').send({ token: '../../etc' }).expect(400);
  });

  describe('GitHub OAuth', () => {
    const ghEmail = email('gh');
    const githubId = String(Date.now());

    function mockGithub() {
      const realFetch = globalThis.fetch;
      return vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
        const url = String(input);
        const json = (body: unknown) => new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } });
        if (url === 'https://github.com/login/oauth/access_token') return json({ access_token: 'gho_plaintext_token', scope: 'read:user,user:email' });
        if (url === 'https://api.github.com/user')
          return json({ id: Number(githubId), login: 'octo-e2e', name: 'Octo Cat', bio: null, avatar_url: 'https://avatars.githubusercontent.com/u/1', html_url: 'https://github.com/octo-e2e', public_repos: 3, followers: 1 });
        if (url === 'https://api.github.com/user/emails') return json([{ email: ghEmail, primary: true, verified: true }]);
        return realFetch(input, init);
      });
    }

    it('redirects to GitHub with a state cookie', async () => {
      const res = await http().get('/auth/github').expect(302);
      const location = new URL(res.headers.location!);
      expect(location.origin + location.pathname).toBe('https://github.com/login/oauth/authorize');
      expect(location.searchParams.get('redirect_uri')).toBe('http://localhost:3000/api/auth/github/callback');
      const state = location.searchParams.get('state');
      const cookie = ([] as string[]).concat(res.headers['set-cookie'] ?? []).find((c) => c.startsWith('devhub_oauth_state='));
      expect(cookie).toContain(`devhub_oauth_state=${state}`);
      expect(cookie).toMatch(/SameSite=Lax/);
    });

    it('rejects a callback whose state does not match', async () => {
      const res = await http().get('/auth/github/callback?code=abc&state=forged').set('Cookie', 'devhub_oauth_state=real').expect(302);
      expect(res.headers.location).toBe('http://localhost:3000/login?error=github_state');
      const denied = await http().get('/auth/github/callback?error=access_denied').expect(302);
      expect(denied.headers.location).toBe('http://localhost:3000/login?error=github_denied');
    });

    it('creates an account, stores the token encrypted, and starts a session', async () => {
      const spy = mockGithub();
      try {
        const res = await http().get('/auth/github/callback?code=abc&state=s1').set('Cookie', 'devhub_oauth_state=s1').expect(302);
        expect(res.headers.location).toBe('http://localhost:3000/auth/callback');
        const cookie = refreshCookie(res);
        expect(cookie).toBeDefined();

        const user = await prisma.user.findUniqueOrThrow({ where: { email: ghEmail }, include: { githubProfile: true } });
        expect(user).toMatchObject({ authProvider: 'github', status: 'active', passwordHash: null });
        expect(user.githubProfile?.login).toBe('octo-e2e');
        expect(user.githubProfile?.accessTokenEnc).toBeTruthy();
        expect(user.githubProfile?.accessTokenEnc).not.toContain('gho_plaintext_token');

        const session = await http().post('/auth/refresh').set('Cookie', cookiePair(cookie)).expect(200);
        expect(session.body.user.githubLogin).toBe('octo-e2e');

        // Second sign-in reuses the same account.
        await http().get('/auth/github/callback?code=abc&state=s2').set('Cookie', 'devhub_oauth_state=s2').expect(302);
        expect(await prisma.user.count({ where: { email: ghEmail } })).toBe(1);
      } finally {
        spy.mockRestore();
      }
    });
  });

  describe('Google sign-in (FR-AUTH-04)', () => {
    const sub = `g${Date.now()}`;

    function mockGoogle(profile: { sub: string; email: string; email_verified: boolean; name?: string }) {
      const realFetch = globalThis.fetch;
      return vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
        const url = String(input);
        const json = (body: unknown) => new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } });
        if (url === 'https://oauth2.googleapis.com/token') return json({ access_token: 'ya29.e2e', id_token: 'unused' });
        if (url === 'https://openidconnect.googleapis.com/v1/userinfo') return json({ picture: 'https://lh3.googleusercontent.com/a/e2e', ...profile });
        return realFetch(input, init);
      });
    }
    const callback = (state: string) => http().get(`/auth/google/callback?code=c&state=${state}`).set('Cookie', `devhub_google_state=${state}`).expect(302);

    it('is advertised and redirects to Google with a state cookie', async () => {
      expect((await http().get('/auth/providers').expect(200)).body).toEqual({ github: true, google: true });
      const res = await http().get('/auth/google').expect(302);
      const location = new URL(res.headers.location!);
      expect(location.origin + location.pathname).toBe('https://accounts.google.com/o/oauth2/v2/auth');
      expect(location.searchParams.get('redirect_uri')).toBe('http://localhost:3000/api/auth/google/callback');
      const cookie = ([] as string[]).concat(res.headers['set-cookie'] ?? []).find((c) => c.startsWith('devhub_google_state='));
      expect(cookie).toContain(`devhub_google_state=${location.searchParams.get('state')}`);
      expect(cookie).toMatch(/HttpOnly/);
      expect(cookie).toMatch(/SameSite=Lax/);
      expect(cookie).toMatch(/Path=\/api\/auth\/google/);
    });

    it('rejects a forged state or a denied consent', async () => {
      expect((await http().get('/auth/google/callback?code=c&state=forged').set('Cookie', 'devhub_google_state=real').expect(302)).headers.location).toBe('http://localhost:3000/login?error=google_state');
      expect((await http().get('/auth/google/callback?error=access_denied').expect(302)).headers.location).toBe('http://localhost:3000/login?error=google_denied');
    });

    it('creates an account from a verified Google email and reuses it next time', async () => {
      const addr = email('google');
      const spy = mockGoogle({ sub, email: addr, email_verified: true, name: 'Lan Google' });
      try {
        const res = await callback('g1');
        expect(res.headers.location).toBe('http://localhost:3000/auth/callback');
        const session = await http().post('/auth/refresh').set('Cookie', cookiePair(refreshCookie(res))).expect(200);
        expect(session.body.user).toMatchObject({ email: addr, fullName: 'Lan Google' });
        const user = await prisma.user.findUniqueOrThrow({ where: { email: addr } });
        expect(user).toMatchObject({ authProvider: 'google', googleId: sub, status: 'active', passwordHash: null });

        await callback('g2');
        expect(await prisma.user.count({ where: { googleId: sub } })).toBe(1);
      } finally {
        spy.mockRestore();
      }
    });

    it('refuses an unverified Google email', async () => {
      const spy = mockGoogle({ sub: `${sub}-u`, email: email('google-unverified'), email_verified: false });
      try {
        expect((await callback('g3')).headers.location).toBe('http://localhost:3000/login?error=google_email');
      } finally {
        spy.mockRestore();
      }
    });

    it('links an existing account by email; a password nobody verified stops working', async () => {
      const addr = email('google-link');
      // Someone registered this address but never verified it.
      await http().post('/auth/register').send({ name: 'Người Đăng Ký', email: addr, password: PASSWORD }).expect(201);
      const spy = mockGoogle({ sub: `${sub}-l`, email: addr, email_verified: true });
      try {
        await callback('g4');
      } finally {
        spy.mockRestore();
      }
      const user = await prisma.user.findUniqueOrThrow({ where: { email: addr } });
      expect(user).toMatchObject({ googleId: `${sub}-l`, status: 'active', passwordHash: null, fullName: 'Người Đăng Ký' });
      await http().post('/auth/login').send({ email: addr, password: PASSWORD }).expect(401);
    });
  });
});
