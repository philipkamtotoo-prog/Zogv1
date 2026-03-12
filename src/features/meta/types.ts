/**
 * Game Item Types - Type definitions for all game items
 * @module features/meta
 */

/**
 * Item category types
 */
export type ItemCategory = 'SNACK' | 'BATTLE' | 'COSMETIC';

/**
 * Currency types
 */
export type CurrencyType = 'G' | 'S';

/**
 * Game item definition
 */
export interface GameItem {
  id: string;
  name: string;
  price: number;
  currency: CurrencyType;
  category: ItemCategory;
  effect: string;       // UI显示的效果文本
  icon: string;
  description: string; // 详细描述

  // 数值效果 (Optional)
  affectionBonus?: number; // 零食专用：加好感
  healAmount?: number;     // 战斗专用：回血
  focusTarget?: boolean;   // 战斗专用：标记目标为集火
  buffType?: string;       // 战斗/装备专用：Buff类型
}

/**
 * 角色静态数据 (SSOT: Single Source of Truth)
 * 包含角色在 UI 和 AI 中使用的所有静态配置
 */
export interface StaticActorData {
  id?: string;          // 可选：Record 的 key 即为 id
  name: string;         // 显示名称
  avatar: string;       // Emoji 或图片路径
  desc: string;         // UI显示的简短描述

  // AI 核心配置
  systemPrompt: string;  // LLM 的 System Prompt (人设核心)
  battleStyle: string;   // 战斗风格描述 (用于生成战斗旁白)

  // 初始数值配置
  baseHp: number;        // 初始血量
  baseAtk: number;      // 初始攻击倾向
}

/**
 * Actor equipment slots
 */
export interface ActorEquipment {
  slot1?: string;
  slot2?: string;
}
