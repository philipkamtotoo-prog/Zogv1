/**
 * Judge Prompt Generator (通用基础版)
 * 生成通用的裁判 Prompt 框架
 * 注意：具体的场景评分规则应由上层场景模块提供
 * @module core/llm
 */

export function buildJudgePrompt(context: {
  speaker: { id: string; name: string; hp: number; maxHp: number; atk: number; luck: number; personality?: string };
  targets: Array<{ id: string; name: string; hp: number; maxHp: number; stance?: 'attack' | 'defend' | 'hide' | null }>;
  pendingGodCommands: Array<{ content: string; structured_params?: Record<string, unknown> }>;
  recentLogs: Array<{ speaker: string; content: string; type: string }>;
  roundCount: number;
  peaceRoundCount: number;
  environmentalEffects: Array<{ type: string; description: string; remainingRounds: number | 'infinite' }>;
  activeModifiers?: Array<{ description: string; remainingRounds: number }>;
  worldContext: string;
  scenario?: { name: string; rules_prompt?: string };
  currentAction?: {
    dialogue: string;
    action: string;
    targetId: string;
    description: string;
    stance?: 'attack' | 'defend' | 'hide';
  };
}): string {
  const {
    speaker: _speaker,
    targets,
    pendingGodCommands,
    recentLogs,
    roundCount: _roundCount,
    peaceRoundCount,
    environmentalEffects,
    activeModifiers,
    worldContext,
    scenario: _scenario,
    currentAction,
  } = context;

  const attackerStance = currentAction?.stance || 'attack';
  const targetEntity = targets.find(t => t.id === currentAction?.targetId);
  const targetStance = targetEntity?.stance || 'attack';

  const targetsList = targets
    .map(t => `- ID: ${t.id} | ${t.name} (HP: ${t.hp}/${t.maxHp})`)
    .join('\n');

  const recentLogsText = recentLogs.length > 0
    ? recentLogs.slice(-3).map(l => `[${l.speaker}]: ${l.content}`).join('\n')
    : '（第一回合）';

  const envEffectsText = environmentalEffects.length > 0
    ? environmentalEffects.map(e => `- ${e.description} (剩余: ${e.remainingRounds === 'infinite' ? '永久' : e.remainingRounds + '回合'})`).join('\n')
    : '（无特殊环境）';

  const activeModText = activeModifiers && activeModifiers.length > 0
    ? '\n【上帝指令影响】:\n' + activeModifiers.map(e => `- ${e.description} (剩余: ${e.remainingRounds}回合)`).join('\n')
    : '';

  const crisisWarning = peaceRoundCount >= 1
    ? `\n⚠️ 和平回合警告: 已连续 ${peaceRoundCount} 回合无人受伤！当达到 1 回合时将触发环境危机！`
    : '';

  const currentActionText = currentAction
    ? `
【当前角色的行动】(你需要评估这个动作并给出判定):
- 说话者: ${currentAction.targetId}
- 角色选择的姿态: ${attackerStance}
- 对话: "${currentAction.dialogue}"
- 动作: "${currentAction.action}"
- 描述: "${currentAction.description}"
- 目标当前姿态: ${targetStance}
`
    : '';

  const godCommandsText = pendingGodCommands.length > 0
    ? pendingGodCommands.map(c => {
        let text = `- 玩家愿望: "${c.content}"`;
        if (c.structured_params) {
          text += `\n  具体效果: ${JSON.stringify(c.structured_params)}`;
        }
        return text;
      }).join('\n')
    : '（无玩家愿望）';

  // 通用层：只提供上下文和格式约束，不含场景专属规则
  const layer1 = `
【裁判身份】你是 Alien TV 的系统裁判。

你的任务是根据当前场景的规则评估角色行动，输出标准 JSON 格式。
`;

  const layer2 = `
【评分规则】请根据当前场景的特殊规则进行评判。

注意：实际效果将由系统根据公式硬编码计算，你的任务只是评估动作的表现力并输出 JSON！
`;

  const layer3 = `
${currentActionText}
【当前世界环境】:
${worldContext || '无特殊环境'}

【当前环境效果】:
${envEffectsText}
${activeModText}
${crisisWarning}

【存活目标】:
${targetsList}

【玩家愿望】:
${godCommandsText}

【最近战斗记录】:
${recentLogsText}
`;

  const layer4 = `
【输出 JSON 格式 - 死命令】:
{
  "targetId": "目标ID",
  "action_multiplier": 1.2,
  "judge_thought": "内部推理，最多50字",
  "effect": "CRITICAL | MISS | BUFF | DEBUFF | PEACE | null",
  "attackerStance": "'attack' | 'defend' | 'hide'"
}

【JSON 严格规范】:
1. 必须输出标准 JSON！严禁输出 Markdown 代码块符号！
2. action_multiplier 必须是 0.0-2.0 之间的浮点数！
`;

  return `${layer1}${layer2}${layer3}${layer4}`;
}
