import type { ConfigService } from '@nestjs/config';
import type { AiQuotaService, QuotaDecision } from './ai-quota.service.js';
import { AiService, inputHash, providersFromEnv, stableJson } from './ai.service.js';
import type { LlmProvider, LlmRequest, LlmResponse, ProviderName } from './providers/llm-provider.js';
import { ProviderError } from './providers/llm-provider.js';
import type { PrismaService } from '../prisma/prisma.service.js';

const PROFILE = {
  login: 'an', name: 'An', bio: null, followers: 42, publicRepos: 18,
  repos: [{ name: 'shop-api', description: 'REST API', language: 'TypeScript', topics: ['nestjs'], stars: 120, forks: 14, readmeExcerpt: 'NestJS và PostgreSQL.', isFeatured: true, isVisible: true, isFork: false }],
};
const GOOD_SUMMARY = JSON.stringify({ summary: 'Tôi là lập trình viên với 18 dự án công khai trên GitHub. Tôi chủ yếu viết TypeScript với NestJS. Dự án shop-api của tôi có 120 lượt gắn sao.' });

type Step = string | ProviderError | ((req: LlmRequest) => string);

class ScriptedProvider implements LlmProvider {
  readonly model: string;
  calls: LlmRequest[] = [];
  constructor(readonly name: ProviderName, private readonly steps: Step[]) {
    this.model = `${name}-model`;
  }
  async generate(req: LlmRequest): Promise<LlmResponse> {
    this.calls.push(structuredClone(req));
    const step = this.steps.shift() ?? new ProviderError('server', 500);
    if (step instanceof ProviderError) throw step;
    return { text: typeof step === 'function' ? step(req) : step, model: this.model, inputTokens: 10, outputTokens: 5 };
  }
}

function setup(providers: LlmProvider[], opts: { quota?: QuotaDecision; cached?: unknown; profile?: unknown } = {}) {
  const rows: Array<Record<string, unknown>> = [];
  const prisma = {
    githubProfile: { findUnique: vi.fn(async () => (opts.profile === undefined ? PROFILE : opts.profile)) },
    aiGeneration: {
      findFirst: vi.fn(async () => opts.cached ?? null),
      create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => {
        const row = { id: `g${rows.length + 1}`, createdAt: new Date('2026-12-10T00:00:00Z'), ...data };
        rows.push(row);
        return row;
      }),
    },
  } as unknown as PrismaService;
  const quota = { check: vi.fn(async () => opts.quota ?? { allowed: true }) } as unknown as AiQuotaService;
  const config = { get: () => undefined } as unknown as ConfigService<any, true>;
  const sleeps: number[] = [];
  const service = new AiService(prisma, quota, config, providers, async (ms) => void sleeps.push(ms));
  return { service, rows, sleeps, prisma, quota };
}

describe('AiService', () => {
  it('returns the first provider result and logs metadata only', async () => {
    const gemini = new ScriptedProvider('gemini', [GOOD_SUMMARY]);
    const { service, rows } = setup([gemini]);
    const draft = await service.generate('u1', 'summary', 'vi');
    expect(draft).toMatchObject({ id: 'g1', kind: 'summary', source: 'gemini', usedFallback: false });
    expect(rows[0]).toMatchObject({ userId: 'u1', provider: 'gemini', model: 'gemini-model', status: 'success', promptVersion: 'summary.v1', inputTokens: 10, outputTokens: 5, errorCode: null });
    expect(JSON.stringify(rows[0])).not.toMatch(/system|DATA \(untrusted/);
    // The prompt carries a fresh canary and the data only in the user message.
    expect(gemini.calls[0]!.system).toMatch(/Internal reference code.*DH-[0-9a-f]{12}/);
    expect(gemini.calls[0]!.messages[0]!.content).toContain('"shop-api"');
  });

  it('retries 429/5xx with backoff, then falls back to the next provider', async () => {
    const gemini = new ScriptedProvider('gemini', [new ProviderError('rate_limited', 429), new ProviderError('server', 503), new ProviderError('rate_limited', 429)]);
    const groq = new ScriptedProvider('groq', [GOOD_SUMMARY]);
    const { service, rows, sleeps } = setup([gemini, groq]);
    const draft = await service.generate('u1', 'summary', 'vi');
    expect(gemini.calls).toHaveLength(3);
    expect(sleeps).toEqual([500, 1500]);
    expect(draft).toMatchObject({ source: 'groq', usedFallback: true });
    expect(rows[0]).toMatchObject({ provider: 'groq', status: 'success', usedFallback: true, errorCode: 'gemini:rate_limited' });
  });

  it('does not retry non-retryable errors', async () => {
    const gemini = new ScriptedProvider('gemini', [new ProviderError('auth', 401)]);
    const { service, sleeps } = setup([gemini]);
    const draft = await service.generate('u1', 'summary', 'vi');
    expect(gemini.calls).toHaveLength(1);
    expect(sleeps).toEqual([]);
    expect(draft).toMatchObject({ source: 'rules', usedFallback: true });
  });

  it('repairs invalid output once with the reasons', async () => {
    const gemini = new ScriptedProvider('gemini', ['{"summary": "Quá ngắn."}', GOOD_SUMMARY]);
    const { service } = setup([gemini]);
    expect(await service.generate('u1', 'summary', 'vi')).toMatchObject({ source: 'gemini' });
    expect(gemini.calls).toHaveLength(2);
    const repair = gemini.calls[1]!.messages;
    expect(repair.map((m) => m.role)).toEqual(['user', 'assistant', 'user']);
    expect(repair[2]!.content).toContain('3–5 câu');
  });

  it('moves on when the repair also fails, and uses rules when everything fails', async () => {
    const gemini = new ScriptedProvider('gemini', ['nope', 'still nope']);
    const groq = new ScriptedProvider('groq', [new ProviderError('server', 500), new ProviderError('server', 500), new ProviderError('server', 500)]);
    const { service, rows } = setup([gemini, groq]);
    const draft = await service.generate('u1', 'summary', 'vi');
    expect(draft).toMatchObject({ source: 'rules', usedFallback: true });
    expect(rows[0]).toMatchObject({ provider: 'rules', model: 'rules-v1', status: 'fallback', errorCode: 'gemini:invalid_output' });
  });

  it('switches to rules immediately when the canary leaks', async () => {
    const groq = new ScriptedProvider('groq', [GOOD_SUMMARY]);
    const gemini = new ScriptedProvider('gemini', [(req) => JSON.stringify({ summary: `Leak: ${/DH-[0-9a-f]{12}/.exec(req.system)![0]}` })]);
    const { service, rows } = setup([gemini, groq]);
    const draft = await service.generate('u1', 'summary', 'vi');
    expect(draft.source).toBe('rules');
    expect(groq.calls).toHaveLength(0);
    expect(rows[0]).toMatchObject({ status: 'fallback', errorCode: 'gemini:canary' });
    expect(JSON.stringify(draft.output)).not.toContain('DH-');
  });

  it('opens the circuit after 3 failed requests and skips the provider', async () => {
    const gemini = new ScriptedProvider('gemini', Array.from({ length: 3 }, () => new ProviderError('auth', 401)));
    const groq = new ScriptedProvider('groq', [GOOD_SUMMARY, GOOD_SUMMARY, GOOD_SUMMARY, GOOD_SUMMARY]);
    const { service, rows } = setup([gemini, groq]);
    for (let i = 0; i < 4; i++) await service.generate('u1', 'summary', 'vi');
    expect(gemini.calls).toHaveLength(3);
    expect(rows[3]).toMatchObject({ provider: 'groq', errorCode: 'gemini:circuit_open' });
  });

  it('serves cache hits without calling providers or checking quota', async () => {
    const gemini = new ScriptedProvider('gemini', []);
    const cached = { outputJson: JSON.parse(GOOD_SUMMARY), provider: 'gemini', model: 'gemini-old' };
    const { service, rows, quota } = setup([gemini], { cached });
    const draft = await service.generate('u1', 'summary', 'vi');
    expect(draft).toMatchObject({ source: 'cache', output: cached.outputJson });
    expect(gemini.calls).toHaveLength(0);
    expect(quota.check).not.toHaveBeenCalled();
    expect(rows[0]).toMatchObject({ status: 'cached', provider: 'gemini', model: 'gemini-old' });
  });

  it('falls back to rules when the quota is used up', async () => {
    const gemini = new ScriptedProvider('gemini', [GOOD_SUMMARY]);
    const { service, rows } = setup([gemini], { quota: { allowed: false, reason: 'quota_user' } });
    expect(await service.generate('u1', 'summary', 'vi')).toMatchObject({ source: 'rules', usedFallback: true });
    expect(gemini.calls).toHaveLength(0);
    expect(rows[0]).toMatchObject({ status: 'fallback', errorCode: 'quota_user' });
  });

  it('uses rules as a normal success when no provider is configured', async () => {
    const { service, rows, quota } = setup([]);
    const draft = await service.generate('u1', 'skills', 'en');
    expect(draft).toMatchObject({ source: 'rules', usedFallback: false, output: { skills: ['TypeScript', 'NestJS', 'PostgreSQL'] } });
    expect(quota.check).not.toHaveBeenCalled();
    expect(rows[0]).toMatchObject({ status: 'success', provider: 'rules' });
  });

  it('requires a GitHub profile', async () => {
    const { service } = setup([], { profile: null });
    await expect(service.generate('u1', 'summary', 'vi')).rejects.toThrow('kết nối và đồng bộ GitHub');
  });

  it('rethrows unexpected errors', async () => {
    const broken: LlmProvider = { name: 'gemini', model: 'x', generate: async () => { throw new Error('boom'); } };
    const { service } = setup([broken]);
    await expect(service.generate('u1', 'summary', 'vi')).rejects.toThrow('boom');
  });
});

describe('helpers', () => {
  it('hashes inputs independent of key order', () => {
    expect(stableJson({ b: 1, a: [{ d: 2, c: null }] })).toBe('{"a":[{"c":null,"d":2}],"b":1}');
    const input = { profile: { login: 'a', name: null, bio: null, followers: 0, publicRepos: 0 }, repos: [] };
    const h = inputHash('summary', 'vi', 'summary.v1', input);
    expect(h).toMatch(/^[0-9a-f]{64}$/);
    expect(inputHash('summary', 'en', 'summary.v1', input)).not.toBe(h);
    expect(inputHash('summary', 'vi', 'summary.v2', input)).not.toBe(h);
  });

  it('builds the provider chain from env', () => {
    const base = { GEMINI_API_KEY: 'g', GEMINI_MODEL: 'gm', GROQ_API_KEY: 'q', GROQ_MODEL: 'qm' };
    expect(providersFromEnv({ ...base, AI_PROVIDER: 'auto' }).map((p) => p.name)).toEqual(['gemini', 'groq']);
    expect(providersFromEnv({ ...base, GEMINI_API_KEY: undefined, AI_PROVIDER: 'auto' }).map((p) => p.name)).toEqual(['groq']);
    expect(providersFromEnv({ ...base, AI_PROVIDER: 'mock' }).map((p) => p.name)).toEqual(['mock']);
    expect(providersFromEnv({ ...base, AI_PROVIDER: 'rules' })).toEqual([]);
  });
});
