/**
 * Arena Rules - 荒岛角斗场硬编码规则
 * 包含物理伤害计算公式和 Buff 拦截逻辑
 * @module core/scenes/arena
 */

import type { BattleEntity } from '../../../features/battle/types';
import type { ActionData, RuleResult } from '../types';

/**
 * 执行荒岛角斗场的硬编码规则
 * 包含完整的伤害计算公式和 Buff 拦截逻辑
 * @param speaker - 当前攻击者实体（必须传入）
 * @param actionData - 包含 AI 返回的动作数据和裁判评估结果
 * @param entities - 场上所有实体
 */
export function executeArenaRules(
  speaker: BattleEntity,
  actionData: ActionData,
  entities: BattleEntity[]
): RuleResult {
  const logs: string[] = [];

  if (!speaker) {
    console.warn('[ArenaRules] Speaker not found, returning zero damage');
    return {
      finalDamage: 0,
      finalTargetId: actionData.targetId || '',
      logs: ['[ArenaRules] 攻击者未找到，伤害为 0'],
    };
  }

  // 获取目标
  // 找到除了 speaker 之外的血量最高的存活实体作为默认目标
  const aliveTargets = entities.filter(e => e.isAlive && e.id !== speaker.id);
  let targetId = actionData.judgeVerdict?.targetId || actionData.targetId || '';

  // ==========================================
  // 步骤 0: 反自残拦截（绝对物理防线）
  // ==========================================
  // 如果目标是自己，强制扭转
  if (targetId === speaker.id) {
    console.warn(`[Arena Rules] 触发反自残防线！${speaker.name} 试图攻击自己，被系统强制扭转！`);
    logs.push(`[Arena Rules] 触发反自残防线！${speaker.name} 试图攻击自己，被系统强制扭转！`);
    // 强行从存活名单里找一个不是自己的倒霉蛋
    if (aliveTargets.length > 0) {
      // 选择血量最高的敌人作为目标
      const highestHpTarget = aliveTargets.sort((a, b) => b.hp - a.hp)[0];
      targetId = highestHpTarget.id;
      logs.push(`[Arena Rules] 自动选择目标: ${highestHpTarget.name}`);
    }
  }

  // 如果没有指定目标或目标已死亡，选择血量最高的存活目标
  if (!targetId || !aliveTargets.find(t => t.id === targetId)) {
    const highestHpTarget = aliveTargets.sort((a, b) => b.hp - a.hp)[0];
    targetId = highestHpTarget?.id || '';
  }

  // 获取裁判评估的表现分
  const multiplier = typeof actionData.judgeVerdict?.action_multiplier === 'number'
    ? actionData.judgeVerdict.action_multiplier
    : 1.0;

  let finalDamage = 0;

  // ==========================================
  // 步骤 1: Buff 拦截逻辑 - TAUNT 强制转向
  // ==========================================
  let finalTargetId = targetId;
  const tauntingEntity = entities.find(e =>
    e.isAlive && e.buffs?.some(b => b.type === 'TAUNT')
  );

  if (tauntingEntity && tauntingEntity.id !== speaker.id) {
    finalTargetId = tauntingEntity.id;
    logs.push(`[Buff Engine] 触发嘲讽！攻击目标被强行扭转至: ${tauntingEntity.name}`);
  }

  // ==========================================
  // 步骤 2: 基础伤害计算
  // 基础攻击力 * AI表现分 * 随机波动骰子(0.8-1.2)
  // ==========================================
  const baseAtk = speaker.atk || 20;
  const diceRoll = 0.8 + Math.random() * 0.4;
  finalDamage = Math.floor(baseAtk * multiplier * diceRoll);

  // ==========================================
  // 步骤 3: 攻击者姿态判定
  // 自己防守/躲藏/乞讨时，绝对不能造成伤害
  // ==========================================
  const attackerStance = actionData.stance || 'attack';
  if (attackerStance === 'defend' || attackerStance === 'hide') {
    finalDamage = 0;
    logs.push(`[Arena Rules] ${speaker.name} 选择 ${attackerStance} 姿态，伤害归零`);
  }

  // ==========================================
  // 步骤 4: 目标防守减伤判定
  // 读取目标当前真实的 stance
  // ==========================================
  const actualTarget = entities.find(e => e.id === finalTargetId);
  const targetStance = actualTarget?.stance || 'attack';

  if (finalDamage > 0 && (targetStance === 'defend' || targetStance === 'hide')) {
    finalDamage = Math.floor(finalDamage * 0.3); // 目标防御，减免 70% 伤害
    logs.push(`[Arena Rules] ${actualTarget?.name} 处于 ${targetStance} 姿态，伤害减免至 ${finalDamage}`);
  }

  // ==========================================
  // 步骤 5: ATK_UP Buff 修正
  // ==========================================
  const atkUpBuff = speaker.buffs?.find(b => b.type === 'ATK_UP');
  if (finalDamage > 0 && atkUpBuff) {
    finalDamage = Math.floor(finalDamage * (atkUpBuff.value || 1.5));
    logs.push(`[Buff Engine] ${speaker.name} 攻击力提升！伤害 x${atkUpBuff.value || 1.5}`);
  }

  // ==========================================
  // 步骤 6: DEF_UP Buff 修正（实际上是目标防御虚弱）
  // ==========================================
  const defUpBuff = actualTarget?.buffs?.find(b => b.type === 'DEF_UP');
  if (finalDamage > 0 && defUpBuff) {
    finalDamage = Math.floor(finalDamage * (defUpBuff.value || 0.5));
    logs.push(`[Buff Engine] ${actualTarget?.name} 防御虚弱！伤害 x${defUpBuff.value || 0.5}`);
  }

  // 记录最终伤害计算
  logs.push(`[Arena Rules] 最终伤害: ${baseAtk} (ATK) × ${multiplier.toFixed(2)} (表现分) × ${diceRoll.toFixed(2)} (骰子) = ${finalDamage}`);

  return {
    finalDamage,
    finalTargetId,
    logs,
  };
}

/**
 * 导出为标准规则执行函数
 */
export const arenaRules = {
  execute: executeArenaRules,
};
