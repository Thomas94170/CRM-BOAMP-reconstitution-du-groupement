import { z } from 'zod';
import { LlmService } from './llm.service';

describe('LlmService', () => {
  const originalEnv = process.env;
  const originalFetch = global.fetch;

  beforeEach(() => {
    process.env = { ...originalEnv };
    delete process.env.LLM_PROVIDER;
    delete process.env.LLM_MODEL;
    delete process.env.LLM_API_KEY;
    delete process.env.LLM_BASE_URL;
    delete process.env.LLM_TIMEOUT_MS;
  });

  afterEach(() => {
    process.env = originalEnv;
    global.fetch = originalFetch;
    jest.restoreAllMocks();
  });

  it('defaults to free local ollama configuration', () => {
    const service = new LlmService();
    const config = service.getConfig();

    expect(config).toEqual({
      provider: 'ollama',
      model: 'qwen2.5:14b',
      apiKey: '',
      baseUrl: 'http://localhost:11434/v1',
      timeoutMs: 60_000,
    });
  });

  it('switches to anthropic (Claude) purely via env vars', async () => {
    process.env.LLM_PROVIDER = 'anthropic';
    process.env.LLM_MODEL = 'claude-sonnet-4-20250514';
    process.env.LLM_API_KEY = 'sk-ant-test-key';

    const fetchMock = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        content: [{ type: 'text', text: 'Réponse Claude' }],
      }),
    });
    global.fetch = fetchMock as unknown as typeof fetch;

    const service = new LlmService();
    const result = await service.generateText('Bonjour');

    expect(result).toBe('Réponse Claude');
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('https://api.anthropic.com/v1/messages');
    expect(init.headers).toMatchObject({
      'x-api-key': 'sk-ant-test-key',
      'anthropic-version': '2023-06-01',
    });
  });

  it('calls OpenAI-compatible endpoint for ollama and strips markdown code fences in extractStructured', async () => {
    const fetchMock = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        choices: [
          {
            message: {
              content: '```json\n{"dateLimite":"2026-12-31","pieces":["DC1","DC2"]}\n```',
            },
          },
        ],
      }),
    });
    global.fetch = fetchMock as unknown as typeof fetch;

    const schema = z.object({
      dateLimite: z.string(),
      pieces: z.array(z.string()),
    });

    const service = new LlmService();
    const data = await service.extractStructured('Analyse ce RC', schema);

    expect(data).toEqual({
      dateLimite: '2026-12-31',
      pieces: ['DC1', 'DC2'],
    });
    const [url] = fetchMock.mock.calls[0] as [string];
    expect(url).toBe('http://localhost:11434/v1/chat/completions');
  });

  it('retries extractStructured when JSON or Zod validation fails and succeeds on retry', async () => {
    const fetchMock = jest
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          choices: [{ message: { content: 'not valid json' } }],
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          choices: [{ message: { content: '{"count": "wrong-type"}' } }],
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          choices: [{ message: { content: '{"count": 3}' } }],
        }),
      });
    global.fetch = fetchMock as unknown as typeof fetch;

    const schema = z.object({ count: z.number() });
    const service = new LlmService();
    const data = await service.extractStructured('Compte les lots', schema, { maxRetries: 2 });

    expect(data).toEqual({ count: 3 });
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it('throws after exhausting extractStructured retries', async () => {
    const fetchMock = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        choices: [{ message: { content: '{bad}' } }],
      }),
    });
    global.fetch = fetchMock as unknown as typeof fetch;

    const schema = z.object({ count: z.number() });
    const service = new LlmService();

    await expect(
      service.extractStructured('Compte les lots', schema, { maxRetries: 1 }),
    ).rejects.toThrow('Extraction structurée LLM échouée après 2 tentatives');
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('reports diagnostic health without leaking apiKey', async () => {
    process.env.LLM_PROVIDER = 'openai-compatible';
    process.env.LLM_API_KEY = 'secret-key-should-not-leak';

    const fetchMock = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        choices: [{ message: { content: 'OK' } }],
      }),
    });
    global.fetch = fetchMock as unknown as typeof fetch;

    const service = new LlmService();
    const health = await service.checkHealth();

    expect(health.ok).toBe(true);
    expect(health.provider).toBe('openai-compatible');
    expect(health.hasApiKey).toBe(true);
    expect(health.response).toBe('OK');
    expect(JSON.stringify(health)).not.toContain('secret-key-should-not-leak');
  });
});
