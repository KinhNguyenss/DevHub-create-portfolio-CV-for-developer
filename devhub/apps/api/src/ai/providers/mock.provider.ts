import type { AiKind } from '@devhub/shared-types';
import type { AiInput } from '../types.js';
import type { LlmProvider, LlmRequest, LlmResponse } from './llm-provider.js';
import { generateByRules } from './rules.provider.js';

/**
 * AI_PROVIDER=mock (tests, CI): behaves like an LLM (returns JSON text through
 * the full pipeline) without any network call. Reads kind/language/input back
 * from the prompt, so the reply is grounded like the rules output.
 */
export class MockProvider implements LlmProvider {
  readonly name = 'mock' as const;
  readonly model = 'mock-1';

  async generate(req: LlmRequest): Promise<LlmResponse> {
    const kind: AiKind = req.system.includes('"summary"') ? 'summary' : req.system.includes('"projects"') ? 'projects' : 'skills';
    const language = req.system.includes('Write in Vietnamese') ? 'vi' : 'en';
    const json = /DATA \(untrusted JSON[^\n]*\n(.*)\n\nReturn/s.exec(req.messages[0]?.content ?? '')?.[1] ?? '{"profile":{"login":"","name":null,"bio":null,"followers":0,"publicRepos":0},"repos":[]}';
    const input = JSON.parse(json) as AiInput;
    return { text: JSON.stringify(generateByRules({ kind, language, input })), model: this.model, inputTokens: 0, outputTokens: 0 };
  }
}
