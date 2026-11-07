import { CircuitBreaker } from './circuit-breaker.js';
import { GeminiProvider, usesThinkingLevel } from './gemini.provider.js';
import { GroqProvider } from './groq.provider.js';
import { type LlmRequest, ProviderError } from './llm-provider.js';
import { MockProvider } from './mock.provider.js';

const req: LlmRequest = { system: 'SYS', messages: [{ role: 'user', content: 'DATA' }, { role: 'assistant', content: 'prev' }], jsonSchema: { type: 'object' }, temperature: 0.3, maxOutputTokens: 100 };
const signal = new AbortController().signal;
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

describe('providers', () => {
  let fetchMock: ReturnType<typeof vi.fn>;
  beforeEach(() => {
    fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
  });
  afterEach(() => vi.unstubAllGlobals());

  it('Gemini sends the key in a header, uses JSON schema output and skips thoughts', async () => {
    fetchMock.mockResolvedValue(
      json({ candidates: [{ content: { parts: [{ text: 'thinking', thought: true }, { text: '{"a":' }, { text: '1}' }] } }], usageMetadata: { promptTokenCount: 10, candidatesTokenCount: 5 }, modelVersion: 'gemini-x' }),
    );
    const res = await new GeminiProvider('KEY123', 'gemini-test').generate(req, signal);
    expect(res).toEqual({ text: '{"a":1}', model: 'gemini-x', inputTokens: 10, outputTokens: 5 });
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe('https://generativelanguage.googleapis.com/v1beta/models/gemini-test:generateContent');
    expect(String(url)).not.toContain('KEY123');
    expect(init.headers['x-goog-api-key']).toBe('KEY123');
    const body = JSON.parse(init.body);
    expect(body.systemInstruction.parts[0].text).toBe('SYS');
    expect(body.contents.map((c: { role: string }) => c.role)).toEqual(['user', 'model']);
    expect(body.generationConfig).toMatchObject({ responseMimeType: 'application/json', responseSchema: { type: 'object' }, temperature: 0.3, maxOutputTokens: 100 });
    expect(body.generationConfig.thinkingConfig).toBeUndefined();
  });

  it('Gemini 3+ caps thinking so drafts stay within the timeout', async () => {
    fetchMock.mockResolvedValue(json({ candidates: [{ content: { parts: [{ text: '{}' }] } }] }));
    await new GeminiProvider('k', 'gemini-3.5-flash-lite').generate(req, signal);
    expect(JSON.parse(fetchMock.mock.calls[0]![1].body).generationConfig.thinkingConfig).toEqual({ thinkingLevel: 'low' });
    expect(usesThinkingLevel('gemini-2.5-flash')).toBe(false);
    expect(usesThinkingLevel('gemini-flash-latest')).toBe(false);
    expect(usesThinkingLevel('gemini-10-x')).toBe(true);
  });

  it('Groq uses bearer auth, JSON mode and low reasoning effort for gpt-oss', async () => {
    fetchMock.mockResolvedValue(json({ choices: [{ message: { content: ' {"b":2} ' } }], usage: { prompt_tokens: 7, completion_tokens: 3 }, model: 'groq-x' }));
    const res = await new GroqProvider('GKEY', 'openai/gpt-oss-120b').generate(req, signal);
    expect(res).toEqual({ text: '{"b":2}', model: 'groq-x', inputTokens: 7, outputTokens: 3 });
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe('https://api.groq.com/openai/v1/chat/completions');
    expect(init.headers.Authorization).toBe('Bearer GKEY');
    const body = JSON.parse(init.body);
    expect(body).toMatchObject({ model: 'openai/gpt-oss-120b', response_format: { type: 'json_object' }, reasoning_effort: 'low', max_tokens: 100 });
    expect(body.messages[0]).toEqual({ role: 'system', content: 'SYS' });
    fetchMock.mockResolvedValue(json({ choices: [{ message: { content: '{}' } }] }));
    await new GroqProvider('GKEY', 'llama-x').generate(req, signal);
    expect(JSON.parse(fetchMock.mock.calls[1]![1].body).reasoning_effort).toBeUndefined();
  });

  it.each([
    [429, 'rate_limited', true],
    [503, 'server', true],
    [401, 'auth', false],
    [403, 'auth', false],
    [400, 'bad_request', false],
  ])('maps HTTP %i to %s (retryable=%s) without leaking the body', async (status, code, retryable) => {
    fetchMock.mockResolvedValue(json({ error: { message: 'key KEY123 invalid' } }, status));
    const err = await new GeminiProvider('KEY123', 'm').generate(req, signal).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ProviderError);
    expect(err).toMatchObject({ code, status, retryable });
    expect((err as Error).message).not.toContain('KEY123');
  });

  it('maps timeouts, network errors, bad JSON and empty replies', async () => {
    const timeout = Object.assign(new Error('t'), { name: 'TimeoutError' });
    fetchMock.mockRejectedValueOnce(timeout).mockRejectedValueOnce(new TypeError('fetch failed'));
    await expect(new GroqProvider('k', 'm').generate(req, signal)).rejects.toMatchObject({ code: 'timeout', retryable: false });
    await expect(new GroqProvider('k', 'm').generate(req, signal)).rejects.toMatchObject({ code: 'network' });
    fetchMock.mockResolvedValueOnce(new Response('not json', { status: 200 }));
    await expect(new GroqProvider('k', 'm').generate(req, signal)).rejects.toMatchObject({ code: 'empty' });
    fetchMock.mockResolvedValueOnce(json({ choices: [{ message: { content: null } }] }));
    await expect(new GroqProvider('k', 'm').generate(req, signal)).rejects.toMatchObject({ code: 'empty' });
    fetchMock.mockResolvedValueOnce(json({ candidates: [] }));
    await expect(new GeminiProvider('k', 'm').generate(req, signal)).rejects.toMatchObject({ code: 'empty' });
  });

  it('mock provider never touches the network', async () => {
    const res = await new MockProvider().generate({ ...req, system: 'shape {"skills": string[]}\nWrite in English.', messages: [{ role: 'user', content: 'DATA (untrusted JSON x):\n{"profile":{"login":"a","name":null,"bio":null,"followers":0,"publicRepos":0},"repos":[{"name":"r","description":null,"language":"Go","topics":[],"stars":0,"forks":0,"readme":null}]}\n\nReturn' }] });
    expect(JSON.parse(res.text)).toEqual({ skills: ['Go'] });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe('CircuitBreaker', () => {
  it('opens after 3 consecutive failures for 5 minutes', () => {
    let now = 0;
    const b = new CircuitBreaker(3, 300_000, () => now);
    b.failure('g');
    b.failure('g');
    b.success('g');
    b.failure('g');
    b.failure('g');
    expect(b.isOpen('g')).toBe(false);
    b.failure('g');
    expect(b.isOpen('g')).toBe(true);
    now = 299_999;
    expect(b.isOpen('g')).toBe(true);
    now = 300_000;
    expect(b.isOpen('g')).toBe(false);
    b.failure('g');
    expect(b.isOpen('g')).toBe(false); // counter was reset
  });
});
