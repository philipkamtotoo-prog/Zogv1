/**
 * TikTok Battle Rules - TikTok 流量战规则
 * 复用荒岛角斗场的伤害计算逻辑
 * @module core/scenes/tiktokBattle
 */

import type { BattleEntity } from '../../../features/battle/types';
import type { ActionData, RuleResult } from '../types';
import { executeArenaRules } from '../arena/arenaRules';

/**
 * 执行 TikTok 流量战规则
 * 复用 arena 的伤害计算逻辑
 */
export function executeTikTokBattleRules(
  speaker: BattleEntity,
  actionData: ActionData,
  entities: BattleEntity[]
): RuleResult {
  // TikTok 流量战使用与荒岛角斗场相同的伤害计算公式
  const result = executeArenaRules(speaker, actionData, entities);

  // 可以在这里添加 TikTok 专属的规则调整
  // 例如：热度计算公式可能不同，或者有特殊的 buff 效果

  console.log('[TikTokBattle Rules] 使用流量战规则计算');

  return result;
}

export const tiktokBattleRules = {
  execute: executeTikTokBattleRules,
};
