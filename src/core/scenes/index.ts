/**
 * Scenes Module - 场景管理模块
 * @module core/scenes
 */

// 导出类型
export type { SceneStrategy, BattleContext, JudgeContext, ActionData, RuleResult } from './types';

// 导出场景管理器
export { sceneManager } from './SceneManager';

// 导出各个场景模块
export { arenaScene } from './arena';
export { tiktokBattleScene } from './tiktokBattle';
export { casinoScene } from './casino';
