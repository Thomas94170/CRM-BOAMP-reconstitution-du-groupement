export type LlmProviderType = 'ollama' | 'openai-compatible' | 'anthropic';

export interface LlmConfig {
  provider: LlmProviderType;
  model: string;
  apiKey: string;
  baseUrl: string;
  timeoutMs: number;
}

export interface LlmGenerateOptions {
  systemPrompt?: string;
  temperature?: number;
  maxTokens?: number;
}

export interface LlmDiagnosticResult {
  ok: boolean;
  provider: LlmProviderType;
  model: string;
  baseUrl: string;
  hasApiKey: boolean;
  latencyMs: number;
  response?: string;
  error?: string;
}
