/**
 * TikTok Battle Scene Module - TikTok 流量战场场景
 * @module core/scenes/tiktokBattle
 */

import type { SceneStrategy } from '../types';
import type { BattleContext } from '../../llm/types';
import { buildTikTokBattleCharacterPrompt } from './characterPrompt';
import { buildTikTokBattleJudgePrompt } from './judgePrompt';
import { executeTikTokBattleRules } from './tiktokBattleRules';

/**
 * TikTok 流量战场景策略
 */
export const tiktokBattleScene: SceneStrategy = {
  sceneId: 'tiktok_battle',
  sceneName: 'TikTok 流量战',

  buildCharacterPrompt: (context: BattleContext) => {
    return buildTikTokBattleCharacterPrompt(context);
  },

  buildJudgePrompt: (context: Parameters<typeof buildTikTokBattleJudgePrompt>[0]) => {
    return buildTikTokBattleJudgePrompt(context);
  },

  executeRules: (speaker, actionData, entities) => {
    return executeTikTokBattleRules(speaker, actionData, entities);
  },
};

// 导出各个模块
export { buildTikTokBattleCharacterPrompt } from './characterPrompt';
export { buildTikTokBattleJudgePrompt } from './judgePrompt';
export { executeTikTokBattleRules } from './tiktokBattleRules';
