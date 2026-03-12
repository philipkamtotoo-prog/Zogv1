/**
 * Unified Fetch Completion Function for BYOK
 * Pure native fetch implementation - no third-party SDK
 * @module core/llm
 */
import { useModelConfigStore } from '../../features/settings/modelConfigSlice';
import type { AIRoleType } from '../../core/types';

// =============================================================================
// Types
// =============================================================================

/** OpenAI compatible message format */
export interface OpenAIMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
  name?: string;
}

/** Fetch completion options */
export interface FetchCompletionOptions {
  temperature?: number;
  maxTokens?: number;
  response_format?: { type: 'json_object' | 'text' };
}

/** Fetch completion response */
export interface FetchCompletionResponse {
  id: string;
  choices: Array<{
    index: number;
    message: {
      role: string;
      content: string;
    };
    finish_reason: string;
  }>;
  usage?: {
    prompt_tokens: number;
    completion_tokens: number;
    total_tokens: number;
  };
}

// =============================================================================
// Constants
// =============================================================================

/** Request timeout in milliseconds */
const REQUEST_TIMEOUT = 60000; // 60 seconds - 给复杂推理充足的生成窗口

// =============================================================================
// Main Function
// =============================================================================

/**
 * Unified AI completion function
 * @param messages - OpenAI format messages
 * @param roleType - Role type for model selection (agent/judge/zog/reporter)
 * @param options - Additional options
 * @returns Promise resolving to response content
 */
export async function fetchAICompletion(
  messages: OpenAIMessage[],
  roleType: AIRoleType,
  options: FetchCompletionOptions = {}
): Promise<string> {
  // 1. Dynamic config reading
  const config = useModelConfigStore.getState().config;

  // Check if API Key is configured
  if (!config.apiKey || config.apiKey.trim().length === 0) {
    throw new Error('[Fetch Error] API Key 未配置！请先在设置中配置您的 API Key。');
  }

  const { baseURL, apiKey } = config;
  const targetModel = config.models[roleType];

  // 2. Build endpoint
  const endpoint = baseURL.endsWith('/')
    ? `${baseURL}chat/completions`
    : `${baseURL}/chat/completions`;

  // 3. Build payload with Judge JSON constraint
  const payload: Record<string, unknown> = {
    model: targetModel,
    messages,
    temperature: options.temperature ?? 0.7,
  };

  // Add maxTokens if provided
  if (options.maxTokens) {
    payload.max_tokens = options.maxTokens;
  }

  // 🚨 Judge JSON constraint: Force JSON mode to prevent game crash!
  if (roleType === 'judge') {
    payload.response_format = { type: 'json_object' };
  } else if (options.response_format) {
    // Allow override for non-judge roles
    payload.response_format = options.response_format;
  }

  // 4. Create AbortController with timeout
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT);

  try {
    // 5. Make fetch request with standard OpenAI compatible headers
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });

    // Clear timeout after response
    clearTimeout(timeoutId);

    // 6. Handle response
    if (!response.ok) {
      const errorBody = await response.text();
      throw new Error(`[API Error] ${response.status} ${response.statusText}: ${errorBody}`);
    }

    const data: FetchCompletionResponse = await response.json();

    // 7. Extract content
    const content = data.choices?.[0]?.message?.content;

    if (!content) {
      throw new Error('[API Error] AI 返回了空响应，请重试。');
    }

    return content;
  } catch (error) {
    // Clear timeout on error
    clearTimeout(timeoutId);

    // Handle abort (timeout) error
    if (error instanceof Error && error.name === 'AbortError') {
      throw new Error('AI 思考超时，请重试。');
    }

    // Re-throw other errors
    throw error;
  }
}

// =============================================================================
// Test Connection Helper
// =============================================================================

/**
 * Test connection with a simple prompt
 * @returns Promise resolving to true if successful
 */
export async function testConnection(): Promise<boolean> {
  const config = useModelConfigStore.getState().config;

  if (!config.apiKey || config.apiKey.trim().length === 0) {
    throw new Error('API Key 未配置');
  }

  const { baseURL, apiKey } = config;

  const endpoint = baseURL.endsWith('/')
    ? `${baseURL}chat/completions`
    : `${baseURL}/chat/completions`;

  // Use the current provider's default model for testing
  const testModel = config.models.agent;

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT);

  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: testModel,
        messages: [{ role: 'user', content: 'Say "hello" in one word.' }],
        max_tokens: 10,
        temperature: 0.7,
      }),
      signal: controller.signal,
    });

    clearTimeout(timeoutId);

    if (!response.ok) {
      const errorBody = await response.text();
      throw new Error(`连接失败: ${response.status} ${errorBody}`);
    }

    const data: FetchCompletionResponse = await response.json();

    if (!data.choices || data.choices.length === 0) {
      throw new Error('连接失败: 无有效响应');
    }

    return true;
  } catch (error) {
    clearTimeout(timeoutId);

    if (error instanceof Error && error.name === 'AbortError') {
      throw new Error('连接超时，请检查网络或 API Key 是否正确。');
    }

    throw error;
  }
}
