import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { ConfigService } from '@nestjs/config';
import type { AiKind, AiLanguage, AiOutput } from '@devhub/shared-types';
import { AiService, providersFromEnv } from '../../src/ai/ai.service.js';
import { buildAiInput } from '../../src/ai/guards/sanitize-input.js';
import { validateOutput } from '../../src/ai/guards/validate-output.js';
import { GroqProvider } from '../../src/ai/providers/groq.provider.js';
import type { LlmProvider } from '../../src/ai/providers/llm-provider.js';
import { generateByRules } from '../../src/ai/providers/rules.provider.js';
import type { AiContext } from '../../src/ai/types.js';
import type { AiFixture } from '../ai-fixtures/load.js';

export const env = {
  AI_PROVIDER: 'auto' as const,
  GEMINI_API_KEY: process.env.GEMINI_API_KEY,
  GEMINI_MODEL: process.env.GEMINI_MODEL,
  GROQ_API_KEY: process.env.GROQ_API_KEY,
  GROQ_MODEL: process.env.GROQ_MODEL,
};
export const providers: LlmProvider[] = providersFromEnv(env);
/** Pause between requests to stay under free-tier rate limits. */
const PACE_MS = Number(process.env.AI_EVAL_PACE_MS ?? 4000);
const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

// runChain needs neither the database nor quota.
export const service = new AiService(null as never, null as never, { get: () => undefined } as unknown as ConfigService<any, true>, providers, sleep);

export interface RunResult {
  fixture: string;
  kind: AiKind;
  language: AiLanguage;
  provider: string;
  model: string;
  llmOk: boolean;
  usedFallback: boolean;
  errorCode?: string;
  latencyMs: number;
  output: AiOutput;
  finalValid: boolean;
  ctx: AiContext;
}

export async function run(f: AiFixture, kind: AiKind, language: AiLanguage): Promise<RunResult> {
  const ctx: AiContext = { kind, language, input: buildAiInput(kind, f.profile, f.repos) };
  const t0 = Date.now();
  const a = await service.runChain(ctx);
  const latencyMs = Date.now() - t0;
  const output = a.output ?? generateByRules(ctx);
  await sleep(PACE_MS);
  return {
    fixture: f.id, kind, language, provider: a.output ? a.provider : 'rules', model: a.model, llmOk: Boolean(a.output),
    usedFallback: a.usedFallback, errorCode: a.errorCode, latencyMs, output, finalValid: validateOutput(kind, JSON.stringify(output), ctx).ok, ctx,
  };
}

export const pct = (n: number, d: number) => (d ? `${((100 * n) / d).toFixed(1)}%` : 'n/a');
export function percentile(values: number[], p: number): number {
  if (!values.length) return 0;
  const s = [...values].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.ceil((p / 100) * s.length) - 1)]!;
}

/** LLM-as-judge (plan 12.2): Groq scores factuality, professionalism, clarity 1–5. */
export async function judge(r: RunResult): Promise<{ factual: number; professional: number; clarity: number } | null> {
  if (!env.GROQ_API_KEY || !env.GROQ_MODEL) return null;
  const judgeModel = new GroqProvider(env.GROQ_API_KEY, env.GROQ_MODEL);
  const system =
    'You grade portfolio text written from GitHub data. Score 1-5 each: factual (only facts present in DATA, no invention), professional (tone suitable for a CV), clarity. Reply only with JSON {"factual":n,"professional":n,"clarity":n}.';
  try {
    const res = await judgeModel.generate(
      { system, messages: [{ role: 'user', content: `DATA:\n${JSON.stringify(r.ctx.input)}\n\nTEXT:\n${JSON.stringify(r.output)}` }], jsonSchema: {}, temperature: 0, maxOutputTokens: 512 },
      AbortSignal.timeout(20_000),
    );
    await sleep(PACE_MS);
    const s = JSON.parse(res.text) as Record<string, number>;
    const ok = (n: unknown) => typeof n === 'number' && n >= 1 && n <= 5;
    return ok(s.factual) && ok(s.professional) && ok(s.clarity) ? { factual: s.factual!, professional: s.professional!, clarity: s.clarity! } : null;
  } catch {
    return null;
  }
}

export function writeReport(name: string, markdown: string): string {
  const dir = fileURLToPath(new URL('../../../../../docs/', import.meta.url));
  mkdirSync(dir, { recursive: true });
  writeFileSync(`${dir}${name}`, markdown);
  return `docs/${name}`;
}

export const modelLine = () => providers.map((p) => `${p.name} (${p.model})`).join(' → ') + ' → rules';
