/**
 * Zog Types - Type definitions for Zog companion system
 * @module features/zog
 */

/**
 * Zog activity states
 */
export type ZogState =
  | 'IDLE_SOFA'     // 在沙发上发呆
  | 'BUSY_FRIDGE'   // 在冰箱附近
  | 'BUSY_RADIO'    // 在收音机旁边
  | 'AWAY_SCAVENGING' // 出门捡垃圾
  | 'INTERACTING_CHAT'; // 与玩家聊天中

/**
 * LLM generated script package for a session
 */
export interface ZogSessionScript {
  /** Summary of what happened during offline time */
  offlineSummary: string;
  /** Loot from scavenging trip */
  scavengeLoot: {
    gold: number;
    item?: string;
    text: string;
  };
  /** Lines when Zog is near the fridge */
  fridgeLines: string[];
  /** Radio news lines */
  radioLines: string[];
  /** Lines when Zog is on the sofa */
  sofaLines: string[];
}

/**
 * Memory fragment for vector storage (reserved for future use)
 */
export interface MemoryFragment {
  id: string;
  text: string;
  vector: number[];
  timestamp: number;
}

/**
 * Affection level stages
 */
export type AffectionStage = 'stranger' | 'acquaintance' | 'friend' | 'bestie';

/**
 * Zog affinity stage info
 */
export interface AffectionStageInfo {
  stage: AffectionStage;
  min: number;
  max: number;
  description: string;
}

/**
 * Helper to get affection stage from affection value
 */
export function getAffectionStage(affection: number): AffectionStageInfo {
  if (affection <= 20) {
    return { stage: 'stranger', min: 0, max: 20, description: '陌生人模式，爱答不理' };
  } else if (affection <= 50) {
    return { stage: 'acquaintance', min: 21, max: 50, description: '礼貌但冷淡' };
  } else if (affection <= 80) {
    return { stage: 'friend', min: 51, max: 80, description: '开始亲近，会分享日常' };
  } else {
    return { stage: 'bestie', min: 81, max: 100, description: '无话不谈，非常话痨' };
  }
}
