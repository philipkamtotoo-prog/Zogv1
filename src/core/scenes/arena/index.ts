/**
 * Arena Scene Module - 荒岛角斗场场景
 * @module core/scenes/arena
 */

import type { SceneStrategy } from '../types';
import type { BattleContext } from '../../llm/types';
import { buildArenaCharacterPrompt } from './characterPrompt';
import { buildArenaJudgePrompt } from './judgePrompt';
import { executeArenaRules } from './arenaRules';

/**
 * 荒岛角斗场场景策略
 * 实现 SceneStrategy 接口
 */
export const arenaScene: SceneStrategy = {
  sceneId: 'island_survival',
  sceneName: '荒岛大逃杀',

  buildCharacterPrompt: (context: BattleContext) => {
    return buildArenaCharacterPrompt(context);
  },

  buildJudgePrompt: (context: Parameters<typeof buildArenaJudgePrompt>[0]) => {
    return buildArenaJudgePrompt(context);
  },

  executeRules: (speaker, actionData, entities) => {
    return executeArenaRules(speaker, actionData, entities);
  },
};

// 导出各个模块供外部使用
export { buildArenaCharacterPrompt } from './characterPrompt';
export { buildArenaJudgePrompt } from './judgePrompt';
export { executeArenaRules } from './arenaRules';
