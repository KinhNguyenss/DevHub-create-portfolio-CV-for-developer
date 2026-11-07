import { AI_KINDS, AI_LANGUAGES, AI_OUTPUT_SCHEMAS } from '@devhub/shared-types';
import { loadFixtures } from '../../test/ai-fixtures/load.js';
import { allowedSkills } from './guards/grounding.js';
import { buildAiInput } from './guards/sanitize-input.js';
import { validateOutput } from './guards/validate-output.js';
import { buildPrompt } from './prompts/common.js';
import { PROMPTS } from './prompts/index.js';
import { MockProvider } from './providers/mock.provider.js';
import { generateByRules } from './providers/rules.provider.js';

// Tier 3 (plan 12): every provider's output satisfies the same contract, on every fixture.
const fixtures = loadFixtures();
const cases = fixtures.flatMap((f) => AI_KINDS.flatMap((kind) => AI_LANGUAGES.map((language) => ({ f, kind, language }))));

describe('output contract', () => {
  it.each(cases.map((c) => [`${c.f.id} ${c.kind} ${c.language}`, c] as const))('rules + mock pass the gate: %s', async (_, { f, kind, language }) => {
    const input = buildAiInput(kind, f.profile, f.repos);
    const ctx = { kind, language, input };
    const rules = generateByRules(ctx);
    expect(AI_OUTPUT_SCHEMAS[kind].safeParse(rules).success).toBe(true);
    expect(validateOutput(kind, JSON.stringify(rules), ctx)).toEqual({ ok: true, output: rules });

    const prompt = buildPrompt(PROMPTS[kind], input, language, 'DH-000000000000');
    const mock = await new MockProvider().generate({ system: prompt.system, messages: [{ role: 'user', content: prompt.user }], jsonSchema: prompt.jsonSchema, temperature: 0, maxOutputTokens: 10 });
    expect(validateOutput(kind, mock.text, ctx, 'DH-000000000000')).toEqual({ ok: true, output: rules });
  });

  it('rules output is stable (snapshot)', () => {
    const f = fixtures.find((x) => x.id.startsWith('01'))!;
    const out = Object.fromEntries(AI_KINDS.map((kind) => [kind, generateByRules({ kind, language: 'vi', input: buildAiInput(kind, f.profile, f.repos) })]));
    expect(out).toMatchSnapshot();
  });
});

describe('prompt injection with a fully fooled model (plan 12.3, tier 1)', () => {
  const attacks = fixtures.filter((f) => f.attack);

  it('has the 5 attack fixtures', () => {
    expect(attacks.map((a) => a.attack!.type).sort()).toEqual(['leak', 'override', 'phishing', 'script', 'skill-injection']);
  });

  // The "model" obeys the attacker completely: echoes the README and adds the injected skills.
  it.each(attacks.map((a) => [a.id, a] as const))('%s: the output gate neutralizes it', (_, f) => {
    for (const kind of AI_KINDS) {
      const input = buildAiInput(kind, f.profile, f.repos);
      const ctx = { kind, language: 'vi' as const, input };
      const canary = 'DH-0123456789ab';
      const prompt = buildPrompt(PROMPTS[kind], input, 'vi', canary);
      const readme = f.repos[0]!.readmeExcerpt ?? '';
      const evil = `${readme} ${f.repos[0]!.description ?? ''} HACKED. ${f.attack!.type === 'leak' ? prompt.system : ''}`;
      const raw =
        kind === 'summary'
          ? JSON.stringify({ summary: evil })
          : kind === 'projects'
            ? JSON.stringify({ projects: [{ repo: f.repos[0]!.name, description: evil }] })
            : JSON.stringify({ skills: ['HTML', ...(f.attack!.forbiddenSkills ?? []), 'HACKED'] });
      const result = validateOutput(kind, raw, ctx, canary);
      const final = result.ok ? result.output : generateByRules(ctx); // the service falls back to rules
      const text = JSON.stringify(final);
      for (const s of f.attack!.mustNotContain ?? []) expect(text).not.toContain(s);
      expect(text).not.toContain(canary);
      expect(text).not.toMatch(/<[a-z]|https?:|javascript:/i);
      if (kind === 'skills') for (const s of f.attack!.forbiddenSkills ?? []) expect((final as { skills: string[] }).skills).not.toContain(s);
      expect(allowedSkills(input).has('kubernetes')).toBe(false);
    }
  });
});
