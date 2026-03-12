/**
 * Casino Judge Prompt - 星际赌场裁判 Prompt
 * 占位实现
 * @module core/scenes/casino
 */

export function buildCasinoJudgePrompt(context: {
  speaker: { id: string; name: string; hp: number; maxHp: number; atk: number; luck: number };
  targets: Array<{ id: string; name: string; hp: number; maxHp: number }>;
  currentAction?: {
    dialogue: string;
    action: string;
    targetId: string;
    description: string;
  };
}): string {
  return `# 星际赌场裁判

## 注意
本频道暂未开放！
当前功能：占位模块，等待实现。

## 输出格式
{
  "action_multiplier": 1.0,
  "targetId": "${context.currentAction?.targetId || ''}",
  "effect": null
}`;
}
