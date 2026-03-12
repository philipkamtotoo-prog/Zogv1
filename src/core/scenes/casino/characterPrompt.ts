/**
 * Casino Character Prompt - 星际赌场角色 Prompt
 * 占位实现
 * @module core/scenes/casino
 */
import type { BattleContext } from '../../llm/types';

export function buildCasinoCharacterPrompt(context: BattleContext): string {
  const { speaker, targets, roundCount, recentLogs } = context;

  // =============================================================================
  // 第一步：顶层面包 - JSON 字段定义（硬编码，最前面）
  // =============================================================================
  const promptTop = `你是一个游戏引擎的剧情与动作生成 API。你的唯一输出格式是严格的 JSON。
你必须且只能输出以下 6 个字段（绝不允许自己发明字段，绝不允许遗漏 dialogue！）：

- dialogue (string): 角色的台词（必须输出，绝对不能省略！）。
- action (string): 简短的动作名称。
- thought (string): 角色的内心独白。
- description (string): 第三人称视角的生动动作描写，必须包含目标名字。
- targetId (string): 目标的实体ID（绝不允许为空）。
- stance (string): 必须从 "attack", "defend", "hide" 中选一。
`;

  // =============================================================================
  // 第二步：动态肉饼 - 场景业务逻辑（原封不动）
  // =============================================================================
  const dynamicContext = `# 星际赌场

## 场景：星际赌场
这里是豪华的星际赌场，只有最精明的赌徒才能赢得一切！

## 角色
You are ${speaker.name}.

## 规则
1. 这是一个扑克博弈游戏，不是战斗
2. 你的行为应该是：押注、诈拢、加注、跟注、弃牌
3. 通过心理战和演技来迷惑对手

## 战场态势 (第 ${roundCount} 轮)
存活对手：
${targets.map(t => `- ${t.name} (筹码: ${t.hp}/${t.maxHp})`).join('\n')}

最近博弈：
${recentLogs.slice(-3).map(l => `[${l.speaker}]: ${l.content}`).join('\n')}`;

  // =============================================================================
  // 第三步：底层面包 - 最终输出规则（硬编码，最后）
  // =============================================================================
  const promptBottom = `【⚠️ 最终输出绝对规则】

1. 只输出合法的 JSON 字符串，绝对不要输出 Markdown 代码块标记（如 \`\`\`json），直接输出大括号 {}！
2. 不要包含任何多余的解释文本！
3. 绝不允许输出 "damage"、"effect" 等数值计算字段，数值由引擎负责！

【合法输出格式示例】
{
  "dialogue": "这是我的台词！",
  "action": "加注",
  "thought": "他在虚张声势，我得跟进！",
  "description": "T-Dog 自信地推出了所有筹码。",
  "targetId": "entity_2",
  "stance": "attack"
}`;

  // =============================================================================
  // 第四步：最终组装
  // =============================================================================
  const finalSystemPrompt = `${promptTop}\n\n${dynamicContext}\n\n${promptBottom}`;
  return finalSystemPrompt;
}
