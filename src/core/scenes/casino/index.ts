/**
 * Casino Scene Module - 星际赌场场景
 * 占位实现
 * @module core/scenes/casino
 */

import type { SceneStrategy } from '../types';
import type { BattleContext } from '../../llm/types';
import { buildCasinoCharacterPrompt } from './characterPrompt';
import { buildCasinoJudgePrompt } from './judgePrompt';
import { executeCasinoRules } from './casinoRules';

/**
 * 星际赌场场景策略
 * 占位实现
 */
export const casinoScene: SceneStrategy = {
  sceneId: 'casino_night',
  sceneName: '星际赌场',

  buildCharacterPrompt: (context: BattleContext) => {
    return buildCasinoCharacterPrompt(context);
  },

  buildJudgePrompt: (context: Parameters<typeof buildCasinoJudgePrompt>[0]) => {
    return buildCasinoJudgePrompt(context);
  },

  executeRules: (speaker, actionData, entities) => {
    return executeCasinoRules(speaker, actionData, entities);
  },
};

// 导出各个模块
export { buildCasinoCharacterPrompt } from './characterPrompt';
export { buildCasinoJudgePrompt } from './judgePrompt';
export { executeCasinoRules } from './casinoRules';
