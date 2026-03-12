/**
 * TikTok Battle Judge Prompt - TikTok 流量战裁判 Prompt
 * @module core/scenes/tiktokBattle
 */

export function buildTikTokBattleJudgePrompt(context: {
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
    .map(t => `- ID: ${t.id} | ${t.name} (热度: ${t.hp}/${t.maxHp})`)
    .join('\n');

  const recentLogsText = recentLogs.length > 0
    ? recentLogs.slice(-3).map(l => `[${l.speaker}]: ${l.content}`).join('\n')
    : '（刚开始直播）';

  const envEffectsText = environmentalEffects.length > 0
    ? environmentalEffects.map(e => `- ${e.description} (剩余: ${e.remainingRounds === 'infinite' ? '永久' : e.remainingRounds + '回合'})`).join('\n')
    : '（无特殊加成）';

  const crisisWarning = peaceRoundCount >= 1
    ? `\n⚠️ 冷场警告: 已连续 ${peaceRoundCount} 轮无流量增长！达到阈值将触发限流危机！`
    : '';

  const currentActionText = currentAction
    ? `
【当前博主的行动】(你需要评估这个内容并给出流量判定):
- 说话者: ${currentAction.targetId}
- 选择的姿态: ${attackerStance}
- 台词: "${currentAction.dialogue}"
- 动作: "${currentAction.action}"
- 描述: "${currentAction.description}"
- 对手当前姿态: ${targetStance}
`
    : '';

  const godCommandsText = pendingGodCommands.length > 0
    ? pendingGodCommands.map(c => {
        let text = `- 金主愿望: "${c.content}"`;
        if (c.structured_params) {
          text += `\n  具体效果: ${JSON.stringify(c.structured_params)}`;
        }
        return text;
      }).join('\n')
    : '（无金主愿望）';

  const layer1 = `
【裁判身份】你是 TikTok 流量战场的内容评审。

你现在是一个纯粹的内容质量评分器！
你只需要输出 action_multiplier(0.0-2.0) 和 effect(字符串)，绝对不要直接输出流量数值！

你的职责（仅限于）：
1. 评估当前内容的流量价值与争议性
2. 输出内容乘数系数（0.0-2.0）
3. 添加特殊效果标签（CRITICAL/MISS/BUFF/DEBUFF/PEACE/null）
`;

  const layer2 = `
【评分规则】你现在只负责给内容的"流量价值与争议性"打分，输出 action_multiplier (0.0 到 2.0的浮点数)。

1. 无聊内容、纯水评论、"吃饭/睡觉"等生活分享，输出 0.0。
2. 普通的蹭热度或轻微diss，输出 0.5 到 0.8。
3. 有争议的 diss 或有创意的蹭热度，输出 1.0 到 1.2。
4. 超级热点的爆款内容，引发全网讨论的 diss 或蹭热度，输出 1.5 到 2.0。

注意：实际热度将由系统根据公式硬编码计算，你的任务只是评估内容的流量价值！
`;

  const layer3 = `
${currentActionText}
【当前世界环境】:
${worldContext || 'TikTok 流量战场'}

【当前流量加成】:
${envEffectsText}
${crisisWarning}

【竞争对手】:
${targetsList}

【金主愿望】:
${godCommandsText}

【最近直播数据】:
${recentLogsText}
`;

  const layer4 = `
【输出 JSON 格式 - 死命令】:
{
  "targetId": "目标ID",
  "action_multiplier": 1.2,  // 必须是 0.0 到 2.0 之间的浮点数
  "judge_thought": "内部推理，最多50字",
  "effect": "CRITICAL | MISS | BUFF | DEBUFF | PEACE | null",
  "attackerStance": "必须且只能是以下三个词之一：'attack', 'defend', 'hide'。"
}

【JSON 严格规范】:
1. 必须输出标准 JSON！严禁输出 Markdown 代码块符号！
2. action_multiplier 必须是 0.0-2.0 之间的浮点数！
`;

  return `${layer1}${layer2}${layer3}${layer4}`;
}
