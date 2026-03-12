/**
 * Scene Strategy Types - 场景策略接口定义
 * 定义每个场景必须实现的标准接口
 */

import type { BattleEntity } from '../../features/battle/types';
import type { BattleContext as LLMBattleContext, JudgeContext as LLMJudgeContext } from '../llm/types';
import type { JudgeVerdict } from '../llm/types';

/** 战斗上下文 - 直接使用 LLM 模块的类型 */
export type BattleContext = LLMBattleContext;

/** 裁判上下文 - 直接使用 LLM 模块的类型 */
export type JudgeContext = LLMJudgeContext;

/** AI 返回的动作数据 */
export interface ActionData {
  dialogue: string;
  targetId: string;
  thought?: string;
  description?: string;
  stance?: string;
  action?: string;
  // 裁判评估结果
  judgeVerdict?: JudgeVerdict;
}

/** 规则执行结果 */
export interface RuleResult {
  finalDamage: number;
  finalTargetId: string;
  logs: string[];
}

/**
 * 场景策略接口
 * 每个场景模块必须实现此接口
 */
export interface SceneStrategy {
  /** 场景唯一标识 */
  sceneId: string;
  /** 场景显示名称 */
  sceneName: string;

  /**
   * 获取该场景专属的角色扮演 Prompt
   */
  buildCharacterPrompt: (context: LLMBattleContext) => string;

  /**
   * 获取该场景专属的裁判/系统 Prompt
   */
  buildJudgePrompt: (context: LLMJudgeContext & { currentAction?: {
    dialogue: string;
    action: string;
    targetId: string;
    description: string;
    stance?: 'attack' | 'defend' | 'hide';
  }}) => string;

  /**
   * 执行该场景专属的硬编码数值结算
   * 包含伤害公式和Buff拦截逻辑
   * @param speaker - 当前攻击者实体
   * @param actionData - 包含 characterResponse 和 judgeVerdict
   * @param entities - 场上所有实体
   */
  executeRules: (speaker: BattleEntity, actionData: ActionData, entities: BattleEntity[]) => RuleResult;
}
