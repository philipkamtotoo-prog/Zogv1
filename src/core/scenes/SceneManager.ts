/**
 * Scene Manager - 场景路由器
 * 根据频道 ID 返回对应的场景策略
 * @module core/scenes
 */

import { arenaScene } from './arena';
import { tiktokBattleScene } from './tiktokBattle';
import { casinoScene } from './casino';
import type { SceneStrategy } from './types';

/**
 * 频道 ID 到场景策略的映射
 */
const SCENE_MAP: Record<string, SceneStrategy> = {
  'tiktok_battle': tiktokBattleScene,  // TikTok 流量战
  'island_survival': arenaScene,        // 荒岛大逃杀
  'casino_night': casinoScene,           // 星际赌场
};

/**
 * 默认兜底场景
 */
const DEFAULT_SCENE = arenaScene;

/**
 * 场景管理器
 * 负责根据频道 ID 返回对应的场景策略
 */
class SceneManager {
  /**
   * 根据频道 ID 获取对应的场景策略
   * @param channelId 频道 ID
   * @returns 场景策略
   */
  getScene(channelId: string): SceneStrategy {
    const scene = SCENE_MAP[channelId];
    if (scene) {
      console.log(`[SceneManager] Using scene: ${scene.sceneName} (${channelId})`);
      return scene;
    }

    console.warn(`[SceneManager] Unknown channel: ${channelId}, using default: ${DEFAULT_SCENE.sceneName}`);
    return DEFAULT_SCENE;
  }

  /**
   * 获取所有可用的场景
   * @returns 场景列表
   */
  getAllScenes(): SceneStrategy[] {
    return Object.values(SCENE_MAP);
  }

  /**
   * 获取场景名称
   * @param channelId 频道 ID
   * @returns 场景名称
   */
  getSceneName(channelId: string): string {
    const scene = this.getScene(channelId);
    return scene.sceneName;
  }
}

// 导出单例
export const sceneManager = new SceneManager();

// 导出类型
export type { SceneStrategy } from './types';
