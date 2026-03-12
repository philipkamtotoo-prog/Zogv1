/**
 * Casino Rules - 星际赌场规则
 * 占位实现
 * @module core/scenes/casino
 */

import type { BattleEntity } from '../../../features/battle/types';
import type { ActionData, RuleResult } from '../types';

/**
 * 执行星际赌场规则
 * 占位实现 - 暂未开放
 */
export function executeCasinoRules(
  _speaker: BattleEntity,
  actionData: ActionData,
  _entities: BattleEntity[]
): RuleResult {
  console.log('[Casino Engine] 赌场规则触发，本频道暂未开放');

  // 占位实现：打印提示，返回零伤害
  return {
    finalDamage: 0,
    finalTargetId: actionData.targetId || '',
    logs: [
      '[Casino Engine] 赌场规则触发，本频道暂未开放',
      '[Casino Engine] 功能开发中，敬请期待！',
    ],
  };
}

export const casinoRules = {
  execute: executeCasinoRules,
};
