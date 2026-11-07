import { type LlmProvider, type LlmRequest, type LlmResponse, postJson, ProviderError } from './llm-provider.js';

interface GeminiResponse {
  candidates?: Array<{ content?: { parts?: Array<{ text?: string; thought?: boolean }> }; finishReason?: string }>;
  usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number };
  modelVersion?: string;
}

/** Gemini 3 and later accept thinkingConfig.thinkingLevel; older families use thinkingBudget instead. */
export function usesThinkingLevel(model: string): boolean {
  const major = /^gemini-(\d+)/.exec(model)?.[1];
  return major !== undefined && Number(major) >= 3;
}

/** Google Gemini REST API. The key goes in the x-goog-api-key header, never the URL. */
export class GeminiProvider implements LlmProvider {
  readonly name = 'gemini' as const;

  constructor(
    private readonly apiKey: string,
    readonly model: string,
  ) {}

  async generate(req: LlmRequest, signal: AbortSignal): Promise<LlmResponse> {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(this.model)}:generateContent`;
    const body = {
      systemInstruction: { parts: [{ text: req.system }] },
      contents: req.messages.map((m) => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content }] })),
      generationConfig: {
        temperature: req.temperature,
        maxOutputTokens: req.maxOutputTokens,
        responseMimeType: 'application/json',
        responseSchema: req.jsonSchema,
        // Gemini 3+ thinks by default and can exceed the per-attempt timeout; short drafts don't need it.
        ...(usesThinkingLevel(this.model) ? { thinkingConfig: { thinkingLevel: 'low' } } : {}),
      },
    };
    const data = (await postJson(url, { 'x-goog-api-key': this.apiKey }, body, signal)) as GeminiResponse;
    const text = (data.candidates?.[0]?.content?.parts ?? [])
      .filter((p) => !p.thought)
      .map((p) => p.text ?? '')
      .join('')
      .trim();
    if (!text) throw new ProviderError('empty');
    return {
      text,
      model: data.modelVersion ?? this.model,
      inputTokens: data.usageMetadata?.promptTokenCount,
      outputTokens: data.usageMetadata?.candidatesTokenCount,
    };
  }
}
