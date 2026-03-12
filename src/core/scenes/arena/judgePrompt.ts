/**
 * Arena Judge Prompt - 荒岛角斗场裁判 Prompt
 * @module core/scenes/arena
 */

export function buildArenaJudgePrompt(context: {
  speaker: { id: string; name: string; hp: number; maxHp: number; atk: number; luck: number; personality?: string };
  targets: Array<{ id: string; name: string; hp: number; maxHp: number; stance?: 'attack' | 'defend' | 'hide' | null }>;
  pendingGodCommands: Array<{ content: string; structured_params?: Record<string, unknown> }>;
  recentLogs: Array<{ speaker: string; content: string; type: string }>;
  roundCount: number;
  peaceRoundCount: number;
  environmentalEffects: Array<{ type: string; description: string; remainingRounds: number | 'infinite' }>;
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

  const crisisWarning = peaceRoundCount >= 1
    ? `\n⚠️ 和平回合警告: 已连续 ${peaceRoundCount} 回合无人受伤！当达到 1 回合时将触发环境危机！`
    : '';

  const currentActionText = currentAction
    ? `
【当前角色的行动】(你需要评估这个动作并给出伤害判定):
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

  const layer1 = `
【裁判身份】你是 Alien TV 的战斗裁判。

你现在是一个纯粹的动作表现评分器！
你只需要输出 action_multiplier(0.0-2.0) 和 effect(字符串)，绝对不要直接输出伤害数值！

你的职责（仅限于）：
1. 评估当前角色的动作表现力与合理性
2. 输出动作乘数系数（0.0-2.0）
3. 添加特殊效果标签（CRITICAL/MISS/BUFF/DEBUFF/PEACE/null）
`;

  const layer2 = `
【评分规则】你现在只负责给动作的"表现力与合理性"打分，输出 action_multiplier (0.0 到 2.0的浮点数)。

1. 纯嘴炮、毫无攻击动作、"吃饭/睡觉"等生活动作，必须输出 0.0。
2. 软绵绵的攻击或普通刮痧，输出 0.5 到 0.8。
3. 标准且合理的物理/魔法攻击，输出 1.0 到 1.2。
4. 极其精彩、切中要害的弱点暴击，输出 1.5 到 2.0。

注意：实际伤害将由系统根据公式硬编码计算，你的任务只是评估动作的表现力！
`;

  const layer3 = `
${currentActionText}
【当前世界环境】:
${worldContext || '无特殊环境'}

【当前环境效果】:
${envEffectsText}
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
  "action_multiplier": 1.2,  // 必须是 0.0 到 2.0 之间的浮点数
  "judge_thought": "内部推理，最多50字",
  "effect": "CRITICAL | MISS | BUFF | DEBUFF | PEACE | null",
  "attackerStance": "必须且只能是以下三个词之一：'attack', 'defend', 'hide'。绝对不能输出 'prepare' 等任何自创词汇！如果没有特定姿态，请默认输出 'attack'。"
}

【JSON 严格规范 - 必须遵守】:
1. 必须输出标准 JSON！严禁输出 Markdown 代码块符号(如 \`\`\`json)！
2. 如果字符串内部需要引用，请使用单引号 (')，绝对不要破坏 JSON 外层的双引号！
3. action_multiplier 必须是 0.0-2.0 之间的浮点数！
`;

  return `${layer1}${layer2}${layer3}${layer4}`;
}
