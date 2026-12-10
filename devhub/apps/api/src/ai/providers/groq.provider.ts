import { type LlmProvider, type LlmRequest, type LlmResponse, postJson, ProviderError } from './llm-provider.js';

interface ChatResponse {
  choices?: Array<{ message?: { content?: string | null } }>;
  usage?: { prompt_tokens?: number; completion_tokens?: number };
  model?: string;
}

/** Groq's OpenAI-compatible chat API in JSON mode. */
export class GroqProvider implements LlmProvider {
  readonly name = 'groq' as const;

  constructor(
    private readonly apiKey: string,
    readonly model: string,
  ) {}

  async generate(req: LlmRequest, signal: AbortSignal): Promise<LlmResponse> {
    const body: Record<string, unknown> = {
      model: this.model,
      messages: [{ role: 'system', content: req.system }, ...req.messages],
      temperature: req.temperature,
      max_tokens: req.maxOutputTokens,
      response_format: { type: 'json_object' },
    };
    // Reasoning models spend output tokens on thinking; keep it short.
    if (this.model.startsWith('openai/gpt-oss')) body.reasoning_effort = 'low';
    const data = (await postJson('https://api.groq.com/openai/v1/chat/completions', { Authorization: `Bearer ${this.apiKey}` }, body, signal)) as ChatResponse;
    const text = data.choices?.[0]?.message?.content?.trim();
    if (!text) throw new ProviderError('empty');
    return { text, model: data.model ?? this.model, inputTokens: data.usage?.prompt_tokens, outputTokens: data.usage?.completion_tokens };
  }
}
