import { AiQuotaService, startOfUtcDay } from './ai-quota.service.js';

function service(counts: { user: number; global: number }, limits = { user: 10, global: 200 }) {
  const calls: unknown[] = [];
  const prisma = {
    aiGeneration: {
      count: async (args: { where: { userId?: string } }) => (calls.push(args.where), args.where.userId ? counts.user : counts.global),
    },
  };
  const config = { get: (k: string) => (k === 'AI_DAILY_LIMIT_PER_USER' ? limits.user : limits.global) };
  return { quota: new AiQuotaService(prisma as never, config as never), calls };
}

describe('AI quota (plan 11.3)', () => {
  it('starts the day at 00:00 UTC', () => {
    expect(startOfUtcDay(new Date('2026-12-10T23:59:59+07:00')).toISOString()).toBe('2026-12-10T00:00:00.000Z');
    expect(startOfUtcDay(new Date('2026-12-10T06:00:00+07:00')).toISOString()).toBe('2026-12-09T00:00:00.000Z');
  });

  it('reports usage against the per-user limit, not counting cache hits', async () => {
    const { quota, calls } = service({ user: 3, global: 50 });
    expect(await quota.quota('u1')).toEqual({ used: 3, limit: 10 });
    expect(calls[0]).toMatchObject({ userId: 'u1', status: { not: 'cached' } });
  });

  it('allows a request under both limits', async () => {
    expect(await service({ user: 9, global: 199 }).quota.check('u1')).toEqual({ allowed: true });
  });

  it('refuses at the per-user limit before looking at the global budget', async () => {
    const { quota, calls } = service({ user: 10, global: 0 });
    expect(await quota.check('u1')).toEqual({ allowed: false, reason: 'quota_user' });
    expect(calls).toHaveLength(1);
  });

  it('refuses when the global daily budget is spent', async () => {
    expect(await service({ user: 0, global: 200 }).quota.check('u1')).toEqual({ allowed: false, reason: 'quota_global' });
  });
});
