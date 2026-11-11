import { randomBytes } from 'node:crypto';
import { BadRequestException, Inject, Injectable, Logger, Optional } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Prisma } from '@prisma/client';
import type { AiDraft, AiKind, AiLanguage, AiOutput, AiSource } from '@devhub/shared-types';
import { sha256 } from '../common/crypto.js';
import type { Env } from '../config/env.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { AiQuotaService } from './ai-quota.service.js';
import { buildAiInput } from './guards/sanitize-input.js';
import { validateOutput } from './guards/validate-output.js';
import { buildPrompt, repairMessage } from './prompts/common.js';
import { PROMPTS } from './prompts/index.js';
import { CircuitBreaker } from './providers/circuit-breaker.js';
import { GeminiProvider } from './providers/gemini.provider.js';
import { GroqProvider } from './providers/groq.provider.js';
import { type LlmProvider, type LlmRequest, type LlmResponse, ProviderError } from './providers/llm-provider.js';
import { MockProvider } from './providers/mock.provider.js';
import { generateByRules, RULES_MODEL } from './providers/rules.provider.js';
import type { AiContext, AiInput } from './types.js';

export const AI_TIMEOUT_MS = 20_000;
export const RETRY_DELAYS_MS = [500, 1500];
export const AI_PROVIDERS = Symbol('AI_PROVIDERS');
export const AI_SLEEP = Symbol('AI_SLEEP');

/** Stable JSON (sorted keys) so the cache key does not depend on property order. */
export function stableJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(stableJson).join(',')}]`;
  if (value && typeof value === 'object') {
    return `{${Object.keys(value)
      .sort()
      .map((k) => `${JSON.stringify(k)}:${stableJson((value as Record<string, unknown>)[k])}`)
      .join(',')}}`;
  }
  return JSON.stringify(value);
}

export function inputHash(kind: AiKind, language: AiLanguage, promptVersion: string, input: AiInput): string {
  return sha256(stableJson({ kind, language, promptVersion, input }));
}

/** Provider chain from AI_PROVIDER: auto = Gemini → Groq (those with keys), mock, or none (rules only). */
export function providersFromEnv(env: Pick<Env, 'AI_PROVIDER' | 'GEMINI_API_KEY' | 'GEMINI_MODEL' | 'GROQ_API_KEY' | 'GROQ_MODEL'>): LlmProvider[] {
  if (env.AI_PROVIDER === 'mock') return [new MockProvider()];
  if (env.AI_PROVIDER === 'rules') return [];
  const chain: LlmProvider[] = [];
  if (env.GEMINI_API_KEY && env.GEMINI_MODEL) chain.push(new GeminiProvider(env.GEMINI_API_KEY, env.GEMINI_MODEL));
  if (env.GROQ_API_KEY && env.GROQ_MODEL) chain.push(new GroqProvider(env.GROQ_API_KEY, env.GROQ_MODEL));
  return chain;
}

interface Attempt {
  output?: AiOutput;
  provider: string;
  model: string;
  usedFallback: boolean;
  errorCode?: string;
  inputTokens: number;
  outputTokens: number;
}

@Injectable()
export class AiService {
  private readonly logger = new Logger('AI');
  readonly breaker = new CircuitBreaker();
  private readonly providers: LlmProvider[];
  private readonly sleep: (ms: number) => Promise<void>;

  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(AiQuotaService) private readonly quota: AiQuotaService,
    @Inject(ConfigService) config: ConfigService<Env, true>,
    @Optional() @Inject(AI_PROVIDERS) providers?: LlmProvider[],
    @Optional() @Inject(AI_SLEEP) sleep?: (ms: number) => Promise<void>,
  ) {
    this.providers =
      providers ??
      providersFromEnv({
        AI_PROVIDER: config.get('AI_PROVIDER', { infer: true }),
        GEMINI_API_KEY: config.get('GEMINI_API_KEY', { infer: true }),
        GEMINI_MODEL: config.get('GEMINI_MODEL', { infer: true }),
        GROQ_API_KEY: config.get('GROQ_API_KEY', { infer: true }),
        GROQ_MODEL: config.get('GROQ_MODEL', { infer: true }),
      });
    this.sleep = sleep ?? ((ms) => new Promise((r) => setTimeout(r, ms)));
  }

  async loadInput(userId: string, kind: AiKind): Promise<AiInput> {
    const profile = await this.prisma.githubProfile.findUnique({ where: { userId }, include: { repos: true } });
    if (!profile) throw new BadRequestException('Hãy kết nối và đồng bộ GitHub trước khi dùng AI');
    return buildAiInput(kind, profile, profile.repos);
  }

  async generate<K extends AiKind>(userId: string, kind: K, language: AiLanguage, fresh = false): Promise<AiDraft<K>> {
    const started = Date.now();
    const input = await this.loadInput(userId, kind);
    const spec = PROMPTS[kind];
    const hash = inputHash(kind, language, spec.version, input);
    const ctx: AiContext = { kind, language, input };

    // 1. Same input + prompt version + language → reuse (free, no quota), unless the user asked for a new draft.
    const cached = fresh ? null : await this.prisma.aiGeneration.findFirst({
      where: { inputHash: hash, promptVersion: spec.version, language, kind, status: 'success', provider: { not: 'rules' } },
      orderBy: { createdAt: 'desc' },
    });
    if (cached?.outputJson) {
      return this.record(userId, kind, language, spec.version, hash, started, 'cached', 'cache', {
        output: cached.outputJson as AiOutput,
        provider: cached.provider,
        model: cached.model,
        usedFallback: false,
        inputTokens: 0,
        outputTokens: 0,
      });
    }

    // 2. Quota, then the provider chain, then rules.
    let attempt: Attempt | undefined;
    let quotaError: string | undefined;
    if (this.providers.length) {
      const decision = await this.quota.check(userId);
      if (decision.allowed) attempt = await this.runChain(ctx);
      else quotaError = decision.reason;
    }

    if (attempt?.output) {
      return this.record(userId, kind, language, spec.version, hash, started, 'success', attempt.provider as AiSource, attempt);
    }
    const rulesOnly = this.providers.length === 0;
    return this.record(userId, kind, language, spec.version, hash, started, rulesOnly ? 'success' : 'fallback', 'rules', {
      output: generateByRules({ ...ctx, kind }),
      provider: 'rules',
      model: RULES_MODEL,
      usedFallback: !rulesOnly,
      errorCode: quotaError ?? attempt?.errorCode,
      inputTokens: attempt?.inputTokens ?? 0,
      outputTokens: attempt?.outputTokens ?? 0,
    });
  }

  /** Tries each provider: retries on 429/5xx, one repair round on invalid output, canary leak aborts to rules. */
  async runChain(ctx: AiContext): Promise<Attempt> {
    const spec = PROMPTS[ctx.kind];
    const totals = { inputTokens: 0, outputTokens: 0 };
    let firstError: string | undefined;

    for (const [index, provider] of this.providers.entries()) {
      if (this.breaker.isOpen(provider.name)) {
        firstError ??= `${provider.name}:circuit_open`;
        continue;
      }
      const canary = `DH-${randomBytes(6).toString('hex')}`;
      const prompt = buildPrompt(spec, ctx.input, ctx.language, canary);
      const req: LlmRequest = { system: prompt.system, messages: [{ role: 'user', content: prompt.user }], jsonSchema: prompt.jsonSchema, temperature: prompt.temperature, maxOutputTokens: prompt.maxOutputTokens };
      try {
        let res = await this.call(provider, req);
        totals.inputTokens += res.inputTokens ?? 0;
        totals.outputTokens += res.outputTokens ?? 0;
        let check = validateOutput(ctx.kind, res.text, ctx, canary);
        if (!check.ok && !check.fatal) {
          req.messages.push({ role: 'assistant', content: res.text.slice(0, 4000) }, { role: 'user', content: repairMessage(check.issues) });
          res = await this.call(provider, req);
          totals.inputTokens += res.inputTokens ?? 0;
          totals.outputTokens += res.outputTokens ?? 0;
          check = validateOutput(ctx.kind, res.text, ctx, canary);
        }
        this.breaker.success(provider.name);
        if (check.ok) return { output: check.output, provider: provider.name, model: res.model, usedFallback: index > 0 || Boolean(firstError), errorCode: firstError, ...totals };
        if (check.fatal) {
          // Prompt leak: do not trust any model output for this request.
          this.logger.warn(`Canary leaked by ${provider.name}; using rules`);
          return { provider: provider.name, model: res.model, usedFallback: true, errorCode: `${provider.name}:canary`, ...totals };
        }
        firstError ??= `${provider.name}:invalid_output`;
      } catch (err) {
        if (!(err instanceof ProviderError)) throw err;
        this.breaker.failure(provider.name);
        firstError ??= `${provider.name}:${err.code}`;
        this.logger.warn(`${provider.name} failed: ${err.message}`);
      }
    }
    return { provider: 'none', model: '', usedFallback: true, errorCode: firstError, ...totals };
  }

  private async call(provider: LlmProvider, req: LlmRequest): Promise<LlmResponse> {
    for (let attempt = 0; ; attempt++) {
      try {
        return await provider.generate(req, AbortSignal.timeout(AI_TIMEOUT_MS));
      } catch (err) {
        if (err instanceof ProviderError && err.retryable && attempt < RETRY_DELAYS_MS.length) {
          await this.sleep(RETRY_DELAYS_MS[attempt]!);
          continue;
        }
        throw err;
      }
    }
  }

  private async record<K extends AiKind>(
    userId: string,
    kind: K,
    language: AiLanguage,
    promptVersion: string,
    hash: string,
    started: number,
    status: 'success' | 'cached' | 'fallback',
    source: AiSource,
    a: Attempt,
  ): Promise<AiDraft<K>> {
    // Never log keys, headers or prompts: only metadata and the sanitized output.
    const row = await this.prisma.aiGeneration.create({
      data: {
        userId,
        kind,
        language,
        promptVersion,
        inputHash: hash,
        provider: a.provider,
        model: a.model.slice(0, 100),
        status,
        errorCode: a.errorCode?.slice(0, 50) ?? null,
        usedFallback: a.usedFallback,
        outputJson: a.output as Prisma.InputJsonValue,
        inputTokens: a.inputTokens || null,
        outputTokens: a.outputTokens || null,
        latencyMs: Date.now() - started,
      },
    });
    return { id: row.id, kind, language, output: a.output as AiOutput<K>, source, usedFallback: a.usedFallback, createdAt: row.createdAt.toISOString() };
  }
}
