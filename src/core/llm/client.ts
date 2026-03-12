/**
 * LLM Client
 * Unified client using native fetch - BYOK compatible
 * @module core/llm
 */
import type { BattleContext, BattleResponse, GenerateOptions, ClarificationResult, ClarificationContext, JudgeVerdict, JudgeContext } from './types';
import { formatBattlePrompt } from './characterPrompt';
import { buildPreTrialJudgePrompt } from './preTrialJudgePrompt';
import { buildJudgePrompt } from './judgePrompt';
import { useBattleStore } from '../../features/battle/battleSlice';
import { safeParseJSON } from './jsonParser';
import { fetchAICompletion } from './fetchCompletion';

// =============================================================================
// Configuration
// =============================================================================

const DEFAULT_MAX_TOKENS = 500;
const DEFAULT_TEMPERATURE = 0.8;

// =============================================================================
// Utility Functions
// =============================================================================

/**
 * Parse battle response using unified JSON parser
 * Note: Character no longer outputs damage/effect/judge_comment - those come from Judge
 */
function parseBattleResponse(content: string): BattleResponse | null {
  // Character only outputs: dialogue, action, thought, description, targetId
  console.log('[LLM] Raw content:', content.substring(0, 200));

  const result = safeParseJSON<BattleResponse>(content);

  if (!result.success || !result.data) {
    console.warn('[LLM] Parse failed:', result.error, 'Raw:', content.substring(0, 200));
    return null;
  }

  const normalized = normalizeResponse(result.data);
  return normalized;
}

/**
 * Normalize response fields with defaults
 * Note: damage now comes from judgeVerdict, not from character response
 * 强制覆盖 damage/effect，不接受 LLM 返回的值
 */
function normalizeResponse(parsed: Partial<BattleResponse>): BattleResponse {
  return {
    dialogue: parsed.dialogue || '',
    action: parsed.action,
    targetId: parsed.targetId || '',  // 允许为空，后续验证会处理
    damage: 0,  // 强制为 0，不接受 LLM 返回的值
    thought: parsed.thought || '',
    description: parsed.description || parsed.action || '',
    effect: undefined,   // 强制为 undefined
    stance: parsed.stance,  // 保留角色选择的战斗姿态
    stateUpdates: parsed.stateUpdates,
  };
}

/**
 * Parse intent clarification response using unified JSON parser
 * v3.0: 极简版 - 清洗 Markdown 污染，只解析 status + clarify_type
 * v3.1: 软着陆版 - 增加容错机制，防止解析失败导致游戏卡死
 */
function parseClarificationResponse(content: string): ClarificationResult {
  console.log('[Clarification] Raw response:', content.substring(0, 200));

  // ===== Markdown 清洗 =====
  // 强制剥离首尾可能的 ```json 和 ``` 标记
  let cleanedContent = content.trim();
  cleanedContent = cleanedContent.replace(/^```json\s*/i, '').replace(/\s*```$/i, '');
  cleanedContent = cleanedContent.replace(/^```\s*/i, '').replace(/\s*```$/i, '');
  cleanedContent = cleanedContent.trim();

  console.log('[Clarification] Cleaned response:', cleanedContent.substring(0, 200));

  // ===== 第一层：尝试常规解析 =====
  let result = safeParseJSON<ClarificationResult>(cleanedContent);

  // ===== 第二层：暴力清洗（软着陆） =====
  if (!result.success || !result.data) {
    console.warn('[Clarification] 常规解析失败，尝试暴力清洗:', result.error);

    // 用正则强行提取第一个 { 和最后一个 } 之间的内容
    const fixedJson = cleanedContent.match(/\{[\s\S]*\}/)?.[0];
    if (fixedJson) {
      console.log('[Clarification] 提取到的 JSON 片段:', fixedJson.substring(0, 100));
      result = safeParseJSON<ClarificationResult>(fixedJson);
    }
  }

  // ===== 第三层：兜底方案 =====
  if (!result.success || !result.data) {
    console.error('[Clarification] 所有解析方式均失败，使用兜底方案');
    // 实在没救了，给个默认的 CLARIFY 兜底，别让游戏崩了
    return {
      status: 'CLARIFY',
      clarify_type: 'INTENSITY',
      reason: '解析失败，默认询问强度',
    };
  }

  // 解析 v3.0 极简版响应
  const parsed = result.data as unknown as Record<string, unknown>;

  // 兼容旧字段映射（如果 LLM 返回旧格式）
  let status: 'PASS' | 'REJECT' | 'CLARIFY' = 'PASS';
  let clarify_type: 'TARGET' | 'DURATION' | 'INTENSITY' | null = null;

  // 旧字段兼容映射 - 先检查 raw 数据
  const rawStatus = (parsed.status as string) ?? '';
  const rawMissingInfo = (parsed.missing_info as string) ?? '';
  const rawClarifyType = (parsed.clarify_type as string) ?? '';

  if (rawStatus === 'PASS' || rawStatus === 'VALID') {
    status = 'PASS';
  } else if (rawStatus === 'REJECT' || rawStatus === 'REJECTED') {
    status = 'REJECT';
  } else if (rawStatus === 'CLARIFY') {
    status = 'CLARIFY';
  }

  // 解析 clarify_type
  if (rawClarifyType === 'TARGET') {
    clarify_type = 'TARGET';
  } else if (rawClarifyType === 'DURATION') {
    clarify_type = 'DURATION';
  } else if (rawClarifyType === 'INTENSITY') {
    clarify_type = 'INTENSITY';
  }

  // 如果clarify_type是undefined，尝试从 missing_info 映射
  if (!clarify_type && rawMissingInfo) {
    if (rawMissingInfo === 'TARGET') {
      clarify_type = 'TARGET';
    } else if (rawMissingInfo === 'DURATION') {
      clarify_type = 'DURATION';
    }
  }

  // 如果 status 为 CLARIFY 但 clarify_type 为 null，默认设为 TARGET
  if (status === 'CLARIFY' && !clarify_type) {
    clarify_type = 'TARGET';
  }

  return {
    status,
    clarify_type,
    reject_reason: parsed.reject_reason as string | undefined,
    reason: parsed.reason as string | undefined,
  };
}

/**
 * Validate parsed response has required fields
 * Returns sanitized response with defaults if validation fails
 */
function validateResponse(response: BattleResponse | null, context: { targets: { id: string; name: string; hp: number }[] }): BattleResponse | null {
  if (!response) {
    return null;
  }

  // If dialogue is missing or empty, set a default
  if (!response.dialogue || typeof response.dialogue !== 'string' || response.dialogue.trim() === '') {
    console.warn('[LLM] Dialogue missing, using default');
    response.dialogue = '（沉默）';
  }

  // targetId 强化验证：优先选择血量最低的目标
  if (!response.targetId || typeof response.targetId !== 'string' || response.targetId.trim() === '') {
    if (context.targets.length > 0) {
      // 按血量排序，选择血量最低的目标
      const sortedTargets = [...context.targets].sort((a, b) => a.hp - b.hp);
      const lowestTarget = sortedTargets[0];
      console.warn(`[LLM] TargetId missing, using lowest HP target: ${lowestTarget.name} (HP: ${lowestTarget.hp})`);
      response.targetId = lowestTarget.id;
    } else {
      console.error('[LLM] No targets available!');
      return null;
    }
  }

  // 强制覆盖 damage/effect，不接受 LLM 返回的值
  response.damage = 0;
  response.effect = undefined;

  // Ensure new fields exist
  if (!response.thought) {
    response.thought = '正在寻找攻击机会...';
  }
  if (!response.description) {
    response.description = response.action || '准备发动攻击';
  }

  return response;
}

// =============================================================================
// LLM Client Class (Using Native Fetch)
// =============================================================================

/**
 * LLM Client Singleton
 * Uses fetchAICompletion for all API calls - BYOK compatible
 */
export class LLMClient {
  private static instance: LLMClient | null = null;

  /**
   * Private constructor - use getInstance()
   */
  private constructor() {
    // No longer needs initialization - reads from store dynamically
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
   * Check if client is ready (has API key configured)
   */
  isReady(): boolean {
    // Will be checked by fetchAICompletion internally
    return true;
  }

  /**
   * Generate battle dialogue and action
   * @param context - Battle context
   * @param options - Generation options
   * @param customSystemPrompt - Optional custom system prompt (for scene-based prompts)
   */
  async generateBattleLog(
    context: BattleContext,
    _options: GenerateOptions = {},
    customSystemPrompt?: string
  ): Promise<BattleResponse> {

    // Get worldContext from store
    const { worldContext } = useBattleStore.getState();

    // Format the character system prompt with context
    // Use custom prompt if provided (from scene strategy), otherwise use default
    const characterPrompt = customSystemPrompt || formatBattlePrompt(context);

    // ===== LLM Prompt Debug Console =====
    console.groupCollapsed('🔍 [LLM Prompt Debug] ' + context.speaker.name);
    console.log('=== Character System Prompt ===');
    console.log(characterPrompt);
    console.groupEnd();
    // ===== End Debug =====

    // Judge system prompt (contains environment and damage rules)
    const judgePrompt = `
你是文字大逃杀游戏的 AI 裁判。你的任务是根据角色的行动 (Action) 和当前世界环境 (World Context) 判定结果。

【当前世界环境 (最高优先级)】:
${worldContext || "无特殊环境"}
(注意：如果环境发生剧变，如"重力消失"、"停电"，请务必在判词中体现，并调整伤害数值。例如重力消失时，近战命中率大幅下降。)

【伤害判定法则 (必须严格遵守)】:

攻击行为：只有明确的攻击动作 (Attack, Strike, Shoot, 攻击, 殴打, 射击) 才能造成伤害。

非攻击行为：如果行动是 "分析 (Analyze)", "移动 (Move)", "准备 (Prepare)", "嘲讽 (Taunt)", "观察", "充电", "维修" 等，伤害 (damage) 必须为 0！除非环境本身有危害 (如岩浆，酸雨)。

逻辑自洽：不要为了推进游戏而强行扣血。如果角色只是在观察，damage 应为 0。

【输出格式】:
返回 JSON 格式，包含 damage, effect 等字段。不要输出 judge_comment！
`;

    // Validate we have targets
    if (context.targets.length === 0) {
      throw new Error('No targets available for attack');
    }

    // Build messages with TWO system prompts
    const messages: Array<{ role: 'system' | 'user'; content: string }> = [
      {
        role: 'system' as const,
        content: characterPrompt,
      },
      {
        role: 'system' as const,
        content: judgePrompt,
      },
    ];

    // Add recent conversation context as user message
    const lastLog = context.recentLogs[context.recentLogs.length - 1];
    if (lastLog) {
      messages.push({
        role: 'user' as const,
        content: `轮到 ${context.speaker.name} 了。上一轮 ${lastLog.speaker} 说：「${lastLog.content}」`,
      });
    } else {
      messages.push({
        role: 'user' as const,
        content: `轮到 ${context.speaker.name} 了。开始你的回合！`,
      });
    }

    // ===== DEBUG: 打印完整的最终 Prompt =====
    console.log('【发送给大模型的最终Prompt】', characterPrompt);

    try {
      // Make API call using native fetch (BYOK)
      const content = await fetchAICompletion(messages, 'agent', {
        temperature: _options?.temperature ?? DEFAULT_TEMPERATURE,
        maxTokens: _options?.maxTokens || DEFAULT_MAX_TOKENS,
      });

      if (!content) {
        throw new Error('Empty response from LLM');
      }

      // Parse and validate response
      let response = parseBattleResponse(content);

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
    const messages = [{ role: 'user' as const, content: prompt }];
    return fetchAICompletion(messages, 'agent', {
      temperature: options.temperature ?? DEFAULT_TEMPERATURE,
      maxTokens: options.maxTokens || DEFAULT_MAX_TOKENS,
    });
  }

  /**
   * Clarify user intent - generate questions for ambiguous inputs
   */
  async clarifyIntent(
    userInput: string,
    context: ClarificationContext
  ): Promise<ClarificationResult> {
    const prompt = buildPreTrialJudgePrompt(userInput, context);
    const messages = [{ role: 'user' as const, content: prompt }];

    try {
      const content = await fetchAICompletion(messages, 'judge', {
        temperature: 0.3,
        maxTokens: 1000,
      });

      if (!content) {
        throw new Error('API返回空响应，请重试');
      }

      // 解析响应（现在返回兜底对象，不会返回 null）
      const result = parseClarificationResponse(content);

      // 直接返回结果（软着陆机制已内置兜底）
      return result;
    } catch (error) {
      if (error instanceof Error) {
        throw new Error(`意图澄清失败: ${error.message}`);
      }
      throw error;
    }
  }

  /**
   * Generate judge verdict - evaluates actions and generates damage judgments
   * Uses judge role type - will automatically force JSON mode!
   * @param context - Judge context
   * @param currentAction - Current action to evaluate
   * @param customSystemPrompt - Optional custom system prompt (for scene-based prompts)
   */
  async generateJudgeVerdict(
    context: JudgeContext,
    currentAction?: {
      dialogue: string;
      action: string;
      targetId: string;
      description: string;
      stance?: 'attack' | 'defend' | 'hide';
    },
    customSystemPrompt?: string
  ): Promise<JudgeVerdict> {
    // System Prompt: 包含 DM 身份、铁律（裁判只分析角色台词的伤害，不处理上帝指令）
    // Use custom prompt if provided (from scene strategy), otherwise use default
    const defaultSystemPrompt = `你是 Alien TV 节目的 AI 裁判（Game Master）。

【DM 身份定义 - 绝对权威】:
- 你的真实身份是 Alien TV 节目的幕后导演（Game Master）
- 玩家 Zog 只是在电视机前乱敲键盘的低科技外星观众
- Zog 的指令本质上是"强烈的观众愿望"，但他**没有超级管理员权限**
- 你拥有对宇宙规则的最后解释权！

【血腥大逃杀铁律 - 最高优先级】:
- 无论当前所处的场景设定是什么，只要角色发起了明确的攻击，都必须判定有效并给出 10-35 的 damage
- 绝对禁止以"不符合当前环境"为由，将攻击行为的伤害判为 0

【被动状态处理】:
- 如果角色选择了"（沉默）"或放弃行动，可以判定其因环境或神罚而受到伤害

【输出 JSON 格式】:
{
  "targetId": "目标ID",
  "damage": 0到40,
  "judge_thought": "裁判的内部推理过程（仅用于 Debug）",
  "effect": "CRITICAL | MISS | BUFF | DEBUFF | PEACE | null"
}

⚠️ 只输出 JSON，不要其他内容！绝对不要输出 judge_comment！`;

    // Use custom system prompt if provided, otherwise use default
    const systemPrompt = customSystemPrompt || defaultSystemPrompt;

    // User Prompt: 包含当前回合的具体判定信息
    const userPrompt = buildJudgePrompt({
      ...context,
      currentAction,
    });

    // ===== LLM Prompt Debug Console =====
    console.groupCollapsed('🔍 [LLM Prompt Debug] Judge');
    console.log('=== Judge System Prompt ===');
    console.log(systemPrompt);
    console.log('=== Judge User Prompt ===');
    console.log(userPrompt);
    console.groupEnd();
    // ===== End Debug =====

    const messages = [
      { role: 'system' as const, content: systemPrompt },
      { role: 'user' as const, content: userPrompt }
    ];

    console.log('[Judge API] Using role: judge (JSON mode forced)');

    try {
      // Use roleType='judge' - fetchAICompletion will FORCE response_format: { type: 'json_object' }
      const content = await fetchAICompletion(messages, 'judge', {
        temperature: 0.3,
        maxTokens: 600,
      });

      if (!content) {
        throw new Error('API返回空响应，请重试');
      }

      const result = safeParseJSON<JudgeVerdict>(content);

      if (!result.success || !result.data) {
        console.warn('[Judge] Parse failed:', result.error);
        // Return default verdict on parse failure
        return {
          targetId: context.targets[0]?.id || '',
          action_multiplier: 1.0,
          damage: 0,
          effect: 'MISS',
        };
      }

      const verdict = result.data;

      // Debug 日志 - 输出裁判的内部推理过程
      if (verdict.judge_thought) {
        console.log('[Judge Thought]', verdict.judge_thought);
      }

      // Validate target exists
      const targetExists = context.targets.some(t => t.id === verdict.targetId);
      if (!targetExists && context.targets.length > 0) {
        verdict.targetId = context.targets[0].id;
      }

      return verdict;
    } catch (error) {
      console.error('[Judge API Error]', error);
      return {
        targetId: context.targets[0]?.id || '',
        action_multiplier: 1.0,
        damage: 0,
        effect: 'MISS',
      };
    }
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
 * Quick judge verdict function
 */
export async function generateJudgeVerdict(
  context: JudgeContext,
  currentAction?: {
    dialogue: string;
    action: string;
    targetId: string;
    description: string;
  }
): Promise<JudgeVerdict> {
  return llmClient.generateJudgeVerdict(context, currentAction);
}

/**
 * Initialize with API key (deprecated - now reads from store)
 * Kept for backward compatibility
 */
export function initLLM(_apiKey: string): void {
  // No longer needed - config is read from store dynamically
  console.warn('[LLM] initLLM() is deprecated. Configuration is now read from store.');
}
