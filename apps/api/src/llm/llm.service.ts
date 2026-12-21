import {
  BadGatewayException,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ZodType } from 'zod';
import {
  LlmConfig,
  LlmDiagnosticResult,
  LlmGenerateOptions,
  LlmProviderType,
} from './llm.types';

const DEFAULT_OLLAMA_BASE_URL = 'http://localhost:11434/v1';
const DEFAULT_ANTHROPIC_BASE_URL = 'https://api.anthropic.com/v1';
const DEFAULT_OPENAI_COMPATIBLE_BASE_URL = 'https://api.groq.com/openai/v1';

@Injectable()
export class LlmService {
  private readonly logger = new Logger(LlmService.name);

  getConfig(): LlmConfig {
    const rawProvider = (process.env.LLM_PROVIDER ?? 'ollama').trim().toLowerCase();
    const provider: LlmProviderType =
      rawProvider === 'anthropic' || rawProvider === 'openai-compatible'
        ? rawProvider
        : 'ollama';

    const defaultBaseUrl =
      provider === 'anthropic'
        ? DEFAULT_ANTHROPIC_BASE_URL
        : provider === 'openai-compatible'
          ? DEFAULT_OPENAI_COMPATIBLE_BASE_URL
          : DEFAULT_OLLAMA_BASE_URL;

    const defaultModel =
      provider === 'anthropic'
        ? 'claude-sonnet-4-20250514'
        : provider === 'openai-compatible'
          ? 'llama-3.3-70b-versatile'
          : 'qwen2.5:14b';

    const baseUrl = (process.env.LLM_BASE_URL?.trim() || defaultBaseUrl).replace(/\/+$/, '');
    const model = process.env.LLM_MODEL?.trim() || defaultModel;
    const apiKey = process.env.LLM_API_KEY?.trim() || '';
    const parsedTimeout = Number(process.env.LLM_TIMEOUT_MS ?? 60_000);
    const timeoutMs = Number.isFinite(parsedTimeout) && parsedTimeout > 0 ? parsedTimeout : 60_000;

    return {
      provider,
      model,
      apiKey,
      baseUrl,
      timeoutMs,
    };
  }

  async generateText(prompt: string, options: LlmGenerateOptions = {}): Promise<string> {
    const config = this.getConfig();
    if (config.provider === 'anthropic') {
      return this.callAnthropic(config, prompt, options);
    }
    return this.callOpenAiCompatible(config, prompt, options);
  }

  async extractStructured<T>(
    prompt: string,
    schema: ZodType<T>,
    options: LlmGenerateOptions & { maxRetries?: number } = {},
  ): Promise<T> {
    const maxRetries = options.maxRetries ?? 2;
    const baseSystem = [
      options.systemPrompt?.trim(),
      'Réponds UNIQUEMENT avec un objet JSON valide, sans texte autour ni balises markdown.',
    ]
      .filter(Boolean)
      .join('\n\n');

    let currentPrompt = prompt;
    let lastError = 'Unknown extraction error';

    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      const raw = await this.generateText(currentPrompt, {
        ...options,
        systemPrompt: baseSystem,
        temperature: options.temperature ?? 0,
      });

      const cleaned = this.stripCodeFences(raw);
      try {
        const parsedJson = JSON.parse(cleaned);
        const validation = schema.safeParse(parsedJson);
        if (validation.success) {
          return validation.data;
        }
        lastError = `Validation Zod échouée: ${validation.error.issues
          .map((i) => `${i.path.join('.') || 'root'}: ${i.message}`)
          .join('; ')}`;
      } catch (err) {
        lastError = `JSON invalide: ${err instanceof Error ? err.message : String(err)}`;
      }

      this.logger.warn(
        `extractStructured attempt ${attempt + 1}/${maxRetries + 1} failed (${lastError})`,
      );
      currentPrompt = `${prompt}\n\nTa réponse précédente était invalide (${lastError}). Corrige et renvoie UNIQUEMENT un JSON valide.`;
    }

    throw new Error(`Extraction structurée LLM échouée après ${maxRetries + 1} tentatives: ${lastError}`);
  }

  async checkHealth(): Promise<LlmDiagnosticResult> {
    const config = this.getConfig();
    const start = Date.now();
    try {
      const response = await this.generateText('Réponds uniquement par "OK".', {
        temperature: 0,
        maxTokens: 16,
      });
      return {
        ok: true,
        provider: config.provider,
        model: config.model,
        baseUrl: config.baseUrl,
        hasApiKey: Boolean(config.apiKey),
        latencyMs: Date.now() - start,
        response: response.trim(),
      };
    } catch (err) {
      return {
        ok: false,
        provider: config.provider,
        model: config.model,
        baseUrl: config.baseUrl,
        hasApiKey: Boolean(config.apiKey),
        latencyMs: Date.now() - start,
        error: err instanceof Error ? err.message : String(err),
      };
    }
  }

  private stripCodeFences(raw: string): string {
    const trimmed = raw.trim();
    const fencedMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
    if (fencedMatch) {
      return fencedMatch[1].trim();
    }
    const firstBrace = trimmed.indexOf('{');
    const lastBrace = trimmed.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      return trimmed.slice(firstBrace, lastBrace + 1);
    }
    return trimmed;
  }

  private async callOpenAiCompatible(
    config: LlmConfig,
    prompt: string,
    options: LlmGenerateOptions,
  ): Promise<string> {
    if (config.provider === 'openai-compatible' && !config.apiKey) {
      throw new Error('LLM_API_KEY est requis pour le provider openai-compatible.');
    }

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    if (config.apiKey) {
      headers.Authorization = `Bearer ${config.apiKey}`;
    }

    const messages: Array<{ role: 'system' | 'user'; content: string }> = [];
    if (options.systemPrompt) {
      messages.push({ role: 'system', content: options.systemPrompt });
    }
    messages.push({ role: 'user', content: prompt });

    const response = await this.fetchWithTimeout(`${config.baseUrl}/chat/completions`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        model: config.model,
        messages,
        temperature: options.temperature ?? 0.2,
        ...(options.maxTokens ? { max_tokens: options.maxTokens } : {}),
      }),
    }, config.timeoutMs);

    if (!response.ok) {
      const errorText = await response.text().catch(() => '');
      throw new BadGatewayException(
        `LLM (${config.provider}) HTTP ${response.status}: ${errorText.slice(0, 300)}`,
      );
    }

    const payload = (await response.json()) as {
      choices?: Array<{ message?: { content?: string | null } }>;
    };
    const content = payload.choices?.[0]?.message?.content;
    if (typeof content !== 'string' || !content.trim()) {
      throw new Error(`Réponse vide reçue du LLM (${config.provider}).`);
    }
    return content;
  }

  private async callAnthropic(
    config: LlmConfig,
    prompt: string,
    options: LlmGenerateOptions,
  ): Promise<string> {
    if (!config.apiKey) {
      throw new Error('LLM_API_KEY est requis pour le provider anthropic.');
    }

    const response = await this.fetchWithTimeout(`${config.baseUrl}/messages`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': config.apiKey,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: config.model,
        max_tokens: options.maxTokens ?? 4096,
        temperature: options.temperature ?? 0.2,
        ...(options.systemPrompt ? { system: options.systemPrompt } : {}),
        messages: [{ role: 'user', content: prompt }],
      }),
    }, config.timeoutMs);

    if (!response.ok) {
      const errorText = await response.text().catch(() => '');
      throw new BadGatewayException(
        `LLM (anthropic) HTTP ${response.status}: ${errorText.slice(0, 300)}`,
      );
    }

    const payload = (await response.json()) as {
      content?: Array<{ type?: string; text?: string }>;
    };
    const textBlock = payload.content?.find((block) => block.type === 'text' && typeof block.text === 'string');
    if (!textBlock?.text?.trim()) {
      throw new Error('Réponse vide reçue du LLM (anthropic).');
    }
    return textBlock.text;
  }

  private async fetchWithTimeout(
    url: string,
    init: RequestInit,
    timeoutMs: number,
  ): Promise<Response> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      return await fetch(url, { ...init, signal: controller.signal });
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        throw new ServiceUnavailableException(
          `Délai d'attente dépassé (${timeoutMs} ms) lors de l'appel au serveur LLM.`,
        );
      }
      throw new ServiceUnavailableException(
        `Serveur LLM inaccessible (${url}) : ${err instanceof Error ? err.message : String(err)}`,
      );
    } finally {
      clearTimeout(timer);
    }
  }
}
