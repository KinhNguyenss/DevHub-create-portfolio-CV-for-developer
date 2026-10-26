import { JwtService } from '@nestjs/jwt';
import type { ConfigService } from '@nestjs/config';
import type { PrismaService } from '../prisma/prisma.service.js';
import { REUSE_GRACE_MS, TokenService } from './token.service.js';

interface Row {
  id: string;
  userId: string;
  familyId: string;
  tokenHash: string;
  expiresAt: Date;
  rotatedAt: Date | null;
  revokedAt: Date | null;
}

// In-memory stand-in for the refresh_tokens table.
function fakePrisma() {
  const rows: Row[] = [];
  const match = (r: Row, where: Record<string, unknown>) =>
    Object.entries(where).every(([k, v]) => (r as unknown as Record<string, unknown>)[k] === v);
  const refreshToken = {
    create: async ({ data }: { data: Omit<Row, 'id' | 'rotatedAt' | 'revokedAt'> }) => {
      const row = { id: String(rows.length + 1), rotatedAt: null, revokedAt: null, ...data };
      rows.push(row);
      return row;
    },
    findUnique: async ({ where }: { where: { tokenHash: string } }) => rows.find((r) => r.tokenHash === where.tokenHash) ?? null,
    updateMany: async ({ where, data }: { where: Record<string, unknown>; data: Partial<Row> }) => {
      const hit = rows.filter((r) => match(r, where));
      hit.forEach((r) => Object.assign(r, data));
      return { count: hit.length };
    },
  };
  return { rows, prisma: { refreshToken } as unknown as PrismaService };
}

const config = { get: (k: string) => ({ JWT_REFRESH_SECRET: 'r'.repeat(32) })[k] } as unknown as ConfigService<any, true>;

function setup() {
  const { rows, prisma } = fakePrisma();
  const jwt = new JwtService({ secret: 's'.repeat(32), signOptions: { algorithm: 'HS256' } });
  return { rows, svc: new TokenService(prisma, jwt, config), jwt };
}

describe('TokenService', () => {
  afterEach(() => vi.useRealTimers());

  it('signs and verifies access tokens', () => {
    const { svc } = setup();
    const token = svc.signAccess({ id: 'u1', role: 'developer' });
    expect(svc.verifyAccess(token)).toEqual({ sub: 'u1', role: 'developer' });
  });

  it('rejects access tokens signed with another secret or algorithm none', () => {
    const { svc } = setup();
    const forged = new JwtService({ secret: 'x'.repeat(32) }).sign({ sub: 'u1', role: 'admin' });
    expect(() => svc.verifyAccess(forged)).toThrow();
    const none = `${Buffer.from('{"alg":"none","typ":"JWT"}').toString('base64url')}.${Buffer.from('{"sub":"u1","role":"admin"}').toString('base64url')}.`;
    expect(() => svc.verifyAccess(none)).toThrow();
  });

  it('issues GitHub link tickets that cannot be used as access tokens', () => {
    const { svc } = setup();
    const ticket = svc.signLinkTicket('u1');
    expect(svc.verifyLinkTicket(ticket)).toBe('u1');
    expect(() => svc.verifyAccess(ticket)).toThrow();
    expect(svc.verifyLinkTicket(svc.signAccess({ id: 'u1', role: 'developer' }))).toBeNull();
    expect(svc.verifyLinkTicket('garbage')).toBeNull();
  });

  it('stores only a hash of refresh tokens', async () => {
    const { svc, rows } = setup();
    const token = await svc.issueRefresh('u1');
    expect(rows[0]!.tokenHash).not.toContain(token);
    expect(rows[0]!.tokenHash).toBe(svc.hashRefresh(token));
  });

  it('rotates within the same family and makes the old token single-use', async () => {
    const { svc, rows } = setup();
    const t1 = await svc.issueRefresh('u1');
    const r = await svc.rotateRefresh(t1);
    expect(r?.userId).toBe('u1');
    expect(rows[1]!.familyId).toBe(rows[0]!.familyId);
    expect(await svc.rotateRefresh(t1)).toBeNull(); // within grace: rejected, family kept
    expect(rows.every((x) => x.revokedAt === null)).toBe(true);
    expect(await svc.rotateRefresh(r!.token)).not.toBeNull();
  });

  it('revokes the whole family when a rotated token is replayed after the grace window', async () => {
    vi.useFakeTimers();
    const { svc, rows } = setup();
    const t1 = await svc.issueRefresh('u1');
    const r = await svc.rotateRefresh(t1);
    vi.advanceTimersByTime(REUSE_GRACE_MS + 1);
    expect(await svc.rotateRefresh(t1)).toBeNull();
    expect(rows.every((x) => x.revokedAt !== null)).toBe(true);
    expect(await svc.rotateRefresh(r!.token)).toBeNull();
  });

  it('rejects unknown and expired tokens', async () => {
    vi.useFakeTimers();
    const { svc } = setup();
    expect(await svc.rotateRefresh('nope')).toBeNull();
    const t = await svc.issueRefresh('u1');
    vi.advanceTimersByTime(31 * 24 * 60 * 60 * 1000);
    expect(await svc.rotateRefresh(t)).toBeNull();
  });
});
