/**
 * LLM Client
 * Singleton client for SiliconFlow API communication
 * @module core/llm
 */
import OpenAI from 'openai';
import type { BattleContext, BattleResponse, GenerateOptions } from './types';
import { formatBattlePrompt } from './prompts';
import { useBattleStore } from '../../features/battle/battleSlice';

// =============================================================================
// Configuration
// =============================================================================

const DEFAULT_MODEL = 'Qwen/Qwen2.5-7B-Instruct';
const DEFAULT_MAX_TOKENS = 500;
const DEFAULT_TEMPERATURE = 0.8;

// =============================================================================
// Utility Functions
// =============================================================================

/**
 * Aggressive JSON parsing - handles Markdown, quotes, and malformed JSON
 * Tries multiple strategies to extract valid JSON from LLM response
 */
function parseBattleResponse(content: string): BattleResponse | null {
  // Step 1: 暴力清洗 - 移除所有 markdown 标记和多余文本
  let cleanJson = content
    .replace(/```json/gi, '')
    .replace(/```/g, '')
    .replace(/`/g, '')
    // 移除中文引号
    .replace(/[""]/g, '"')
    .replace(/['']/g, '"')
    // 移除多余空白
    .trim();

  // Step 2: 掐头去尾 - 只保留第一个 { 和最后一个 }
  const firstBrace = cleanJson.indexOf('{');
  const lastBrace = cleanJson.lastIndexOf('}');

  if (firstBrace === -1 || lastBrace === -1 || lastBrace <= firstBrace) {
    console.warn('[LLM] No valid JSON object found');
    return null;
  }

  cleanJson = cleanJson.substring(firstBrace, lastBrace + 1);

  // Step 3: 尝试解析
  try {
    const parsed = JSON.parse(cleanJson) as BattleResponse;
    // 额外的字段规范化
    return normalizeResponse(parsed);
  } catch (e) {
    // Step 4: 尝试修复常见问题
    try {
      // 修复单引号
      let fixed = cleanJson.replace(/'/g, '"');
      // 修复缺少引号的 key
      fixed = fixed.replace(/([{,]\s*)([a-zA-Z_][a-zA-Z0-9_]*)\s*:/g, '$1"$2":');
      // 修复尾部逗号
      fixed = fixed.replace(/,(\s*[}\]])/g, '$1');
      const parsed = JSON.parse(fixed) as BattleResponse;
      return normalizeResponse(parsed);
    } catch (e2) {
      console.error('[LLM] JSON Parse Failed:', e2);
      return null;
    }
  }
}

/**
 * Normalize response fields with defaults
 */
function normalizeResponse(parsed: Partial<BattleResponse>): BattleResponse {
  return {
    dialogue: parsed.dialogue || '',
    action: parsed.action,
    targetId: parsed.targetId || '',
    damage: typeof parsed.damage === 'number' ? parsed.damage : 15,
    // New fields replacing attackReason
    thought: parsed.thought || '',
    description: parsed.description || parsed.action || '',
    judge_comment: parsed.judge_comment || '',
    effect: parsed.effect || undefined,
    stateUpdates: parsed.stateUpdates,
  };
}

/**
 * Validate parsed response has required fields
 * Returns sanitized response with defaults if validation fails
 */
function validateResponse(response: BattleResponse | null, context: { targets: { id: string; name: string }[] }): BattleResponse | null {
  if (!response) {
    return null;
  }

  // If dialogue is missing, try to extract from content (for when LLM returns extra text)
  if (!response.dialogue || typeof response.dialogue !== 'string') {
    // Try to recover - set a default
    response.dialogue = response.dialogue || '（沉默）';
  }

  // If targetId is missing or invalid, use first target
  if (!response.targetId || typeof response.targetId !== 'string') {
    if (context.targets.length > 0) {
      response.targetId = context.targets[0].id;
    } else {
      return null;
    }
  }

  // If damage is invalid, use default
  if (typeof response.damage !== 'number' || response.damage < 0) {
    response.damage = 15; // Default damage
  }

  // Ensure new fields exist
  if (!response.thought) {
    response.thought = '正在思考战术...';
  }
  if (!response.description) {
    response.description = response.action || '进行了一次攻击';
  }
  if (!response.judge_comment) {
    response.judge_comment = '裁判正在观察...';
  }

  return response;
}

// =============================================================================
// LLM Client Class
// =============================================================================

/**
 * LLM Client Singleton
 *
 * Handles communication with SiliconFlow API (OpenAI compatible)
 */
export class LLMClient {
  private static instance: LLMClient | null = null;
  private client: OpenAI | null = null;
  private apiKey: string | null = null;

  /**
   * Private constructor - use getInstance()
   */
  private constructor() {
    // Lazy initialization - will be set when first API call is made
  }

  /**
   * Get singleton instance
   */
  static getInstance(): LLMClient {
    if (!LLMClient.instance) {
      LLMClient.instance = new LLMClient();
    }
    return LLMClient.instance;
  }

  /**
   * Initialize the client with API key
   * Can be called multiple times to update the key
   */
  initialize(apiKey: string): void {
    this.apiKey = apiKey;
    this.client = new OpenAI({
      apiKey,
      baseURL: 'https://api.siliconflow.cn/v1',
      dangerouslyAllowBrowser: true, // Required for client-side usage
    });
  }

  /**
   * Check if client is initialized
   */
  isReady(): boolean {
    return this.client !== null && this.apiKey !== null;
  }

  /**
   * Ensure client is initialized before API calls
   */
  private ensureReady(): OpenAI {
    if (!this.client) {
      const envKey = import.meta.env.VITE_SILICONFLOW_API_KEY;
      if (!envKey) {
        throw new Error(
          'LLM Client not initialized. Call initialize(apiKey) or set VITE_SILICONFLOW_API_KEY environment variable.'
        );
      }
      this.initialize(envKey);
    }
    return this.client!;
  }

  /**
   * Generate battle dialogue and action
   *
   * @param context - Battle context including speaker, targets, logs, etc.
   * @param options - Generation options (model, temperature, etc.)
   * @returns BattleResponse with dialogue, action, damage, and target
   */
  async generateBattleLog(
    context: BattleContext,
    options: GenerateOptions = {}
  ): Promise<BattleResponse> {
    const client = this.ensureReady();
    const model = options.model || DEFAULT_MODEL;

    // Get worldContext from store
    const { worldContext } = useBattleStore.getState();

    // Format the character system prompt with context
    const characterPrompt = formatBattlePrompt(context);

    // Judge system prompt (contains environment and damage rules)
    const judgePrompt = `
你是文字大逃杀游戏的 AI 裁判。你的任务是根据角色的行动 (Action) 和当前世界环境 (World Context) 判定结果。

【当前世界环境 (最高优先级)】:
${worldContext || "无特殊环境"}
(注意：如果环境发生剧变，如"重力消失"、"停电"，请务必在判词中体现，并调整伤害数值。例如重力消失时，近战命中率大幅下降。)

【伤害判定法则 (必须严格遵守)】:

攻击行为：只有明确的攻击动作 (Attack, Strike, Shoot, 攻击, 殴打, 射击) 才能造成伤害。

非攻击行为：如果行动是 "分析 (Analyze)", "移动 (Move)", "准备 (Prepare)", "嘲讽 (Taunt)", "观察", "充电", "维修" 等，伤害 (damage) 必须为 0！除非环境本身有危害 (如岩浆，酸雨)。

逻辑自洽：不要为了推进游戏而强行扣血。如果角色只是在观察，判词应为 "正在寻找机会"，damage: 0。

【输出格式】:
返回 JSON 格式，包含 judge_comment, damage, effect 等字段。
`;

    // Validate we have targets
    if (context.targets.length === 0) {
      throw new Error('No targets available for attack');
    }

    // Build messages with TWO system prompts
    const messages: OpenAI.Chat.ChatCompletionMessageParam[] = [
      {
        role: 'system',
        content: characterPrompt,
      },
      {
        role: 'system',
        content: judgePrompt,
      },
    ];

    // Add recent conversation context as user message
    const lastLog = context.recentLogs[context.recentLogs.length - 1];
    if (lastLog) {
      messages.push({
        role: 'user',
        content: `轮到 ${context.speaker.name} 了。上一轮 ${lastLog.speaker} 说：「${lastLog.content}」`,
      });
    } else {
      messages.push({
        role: 'user',
        content: `轮到 ${context.speaker.name} 了。开始你的回合！`,
      });
    }

    try {
      // Make API call
      const completion = await client.chat.completions.create({
        model,
        messages,
        max_tokens: options.maxTokens || DEFAULT_MAX_TOKENS,
        temperature: options.temperature ?? DEFAULT_TEMPERATURE,
        stream: false,
      });

      const content = completion.choices[0]?.message?.content;
      if (!content) {
        throw new Error('Empty response from LLM');
      }

      // Parse and validate response
      let response = parseBattleResponse(content);
      console.log('[LLM] Raw response:', content);
      console.log('[LLM] Parsed response:', response);

      if (!response) {
        throw new Error('Failed to parse LLM response as valid JSON');
      }

      // Validate and apply defaults if needed
      response = validateResponse(response, context);
      if (!response) {
        throw new Error('Invalid response format from LLM');
      }

      // Verify target exists (with fuzzy matching)
      const targetExists = context.targets.some((t) => t.id === response.targetId);
      if (!targetExists) {
        // 尝试通过名字匹配
        const targetByName = context.targets.find(
          (t) => t.name.toLowerCase() === response.targetId.toLowerCase()
        );

        if (targetByName) {
          response.targetId = targetByName.id;
          console.log(`[LLMClient] Matched target by name: ${targetByName.name}`);
        } else {
          // Fallback to first target
          const fallbackTarget = context.targets[0];
          response.targetId = fallbackTarget.id;
          console.warn(`[LLMClient] Invalid target ID, fell back to ${fallbackTarget.name}`);
        }
      }

      return response;
    } catch (error) {
      if (error instanceof Error) {
        throw new Error(`LLM generation failed: ${error.message}`);
      }
      throw error;
    }
  }

  /**
   * Generate a simple response (for testing or simple cases)
   */
  async generateSimple(
    prompt: string,
    options: GenerateOptions = {}
  ): Promise<string> {
    const client = this.ensureReady();
    const model = options.model || DEFAULT_MODEL;

    const completion = await client.chat.completions.create({
      model,
      messages: [{ role: 'user', content: prompt }],
      max_tokens: options.maxTokens || DEFAULT_MAX_TOKENS,
      temperature: options.temperature ?? DEFAULT_TEMPERATURE,
    });

    return completion.choices[0]?.message?.content || '';
  }
}

// =============================================================================
// Singleton Export
// =============================================================================

/**
 * Export singleton instance for easy importing
 */
export const llmClient = LLMClient.getInstance();

// =============================================================================
// Convenience Functions
// =============================================================================

/**
 * Quick generation function - use when you don't need custom options
 */
export async function generateBattleLog(context: BattleContext): Promise<BattleResponse> {
  return llmClient.generateBattleLog(context);
}

/**
 * Initialize with API key
 */
export function initLLM(apiKey: string): void {
  llmClient.initialize(apiKey);
}
