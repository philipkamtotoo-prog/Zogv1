/**
 * LLM Prompt Templates
 * System prompts and formatting for battle dialogue generation
 * @module core/llm
 */
import type { BattleContext } from './types';

/**
 * Build complete system prompt with "Sandwich" structure
 *
 * Layer 1: 绝对身份与场景 (System Context) - 最高权重
 * Layer 2: 任务目标 (The Task)
 * Layer 3: 格式死命令 (The Format Lock - 放最后!)
 *
 * Why: LLM 有 Recency Bias，把格式要求放最后能提高 JSON 输出正确率
 */
export function buildSystemPrompt(context: BattleContext): string {
  const {
    speaker,
    targets,
    pendingGodCommands,
    recentLogs,
    roundCount,
    scenario,
    customState,
    worldContext,
  } = context;

  const personality = speaker.personality || '勇敢的战士';
  const speakingStyle = speaker.speakingStyle || '普通对话';
  const promptInjection = speaker.promptInjection || '';

  // ========== Layer 1: 绝对身份与场景 (System Context) ==========
  const layer1 = `[CRITICAL SCENARIO: ${scenario?.name || '竞技场'}]
${scenario?.rules_prompt || '战斗没有规则，只有胜负！'}

You are ${speaker.name}.
Personality: ${personality}
Speaking Style: ${speakingStyle}
${promptInjection ? `Extra Instruction: ${promptInjection}` : ''}`;

  // ========== World Context Section ==========
  const worldContextSection = `
【当前世界环境与规则】(必须严格遵守):
${worldContext || '无'}
`;

  // ========== Layer 2: 任务目标 (The Task) ==========
  const targetsList = targets
    .map((t) => `- ID: ${t.id} | ${t.name} (HP: ${t.hp}/${t.maxHp})`)
    .join('\n');
  const stateInfo = Object.entries(customState)
    .map(([k, v]) => `${k}: ${v}`)
    .join(', ') || '无';
  const godCommands =
    pendingGodCommands.length > 0
      ? pendingGodCommands.map((c) => `- 上帝指令: "${c.content}"`).join('\n')
      : '（无）';
  const recent =
    recentLogs.length > 0
      ? recentLogs
          .slice(-3)
          .map((l) => `[${l.speaker}]: ${l.content}`)
          .join('\n')
      : '（第一回合）';

  const layer2 = `# 你的任务
当前是第 ${roundCount} 天。

【上帝指令】(最高优先级 - 必须遵守!):
${godCommands}

场景状态: ${stateInfo}
对手:
${targetsList}
最近对话: ${recent}

你的目标: 根据你的性格和场景规则，选择一个对手进行攻击或互动。

# 集火策略 (Focus Fire Strategy)
- 如果发现队友正在攻击某目标，且该目标血量低，应优先集火该目标
- 与队友配合，造成更高伤害
- 观察战场态势，选择最佳战术`;

  // ========== Layer 3: 格式死命令 (The Format Lock - 放最后!) ==========
  const layer3 = `[MANDATORY OUTPUT FORMAT]
你只能输出一个有效的 JSON 对象，不要包含任何思考、markdown 或开头文本。
只输出 JSON，不要其他内容！

JSON 结构:
{
  "dialogue": "你的台词（必须体现场景和性格）",
  "action": "你的动作",
  "thought": "你此时的内心战术思考",
  "description": "具体动作描写（如：闪避、攻击部位等）",
  "judge_comment": "裁判对你的动作的客观评价",
  "targetId": "目标ID（必须是上述列表中的ID，如 entity_1）",
  "damage": 10到30之间的伤害值,
  "effect": "CRITICAL | MISS | null"
}`;

  // 组合: Layer 1 -> World Context -> Layer 2 -> Layer 3 (关键：格式要求放最后)
  return `${layer1}

${worldContextSection}

${layer2}

${layer3}`;
}

/**
 * Format battle prompt (legacy, kept for compatibility)
 * @deprecated Use buildSystemPrompt instead
 */
export function formatBattlePrompt(context: BattleContext): string {
  return buildSystemPrompt(context);
}

/**
 * Alternative: Aggressive combat prompt
 */
export const AGGRESSIVE_PROMPT = `你是 Doda 星球斗兽场最凶残的战士。你的信条是：要么赢，要么死。

当前情况：
- 你的 HP: {hp}/{max_hp}
- 对手: {targets}
- 上帝指令: {god_commands}

规则：
1. 语言要充满攻击性和蔑视
2. 攻击动作要残忍但有创意
3. 如果血量低于 30%，进入狂战士模式
4. 必须用中文

输出 JSON 格式同上。`;

/**
 * Alternative: Tactical combat prompt
 */
export const TACTICAL_PROMPT = `你是 Doda 星球斗兽场的战术大师。冷静、计算、致命。

当前情况：
- 你的 HP: {hp}/{max_hp}
- 对手: {targets}
- 上帝指令: {god_commands}

规则：
1. 语言冷静，带有嘲讽
2. 分析对手弱点进行攻击
3. 善于利用环境和时机
4. 必须用中文

输出 JSON 格式同上。`;
