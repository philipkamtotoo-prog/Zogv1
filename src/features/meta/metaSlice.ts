/**
 * Meta Store - Actor Persistent Data Management
 * Manages actor salaries, affinity, cosmetics and injected prompts
 * @module features/meta
 */
import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { GameStorageAdapter } from '../../core/storage/GameStorageAdapter';
import { useGameStore } from '../../stores';
import type { FinalReport } from '../battle/types';
import { STATIC_ACTORS } from '../../core/constants';

// =============================================================================
// Types
// =============================================================================

export interface ActorPersistentData {
  id: string;
  name: string;
  /** 演员片酬 (S 币) - 演员的私房钱 */
  salary: number;
  affinityLevel: number;
  totalGoldSpent: number;
  cosmeticSlot1: string | null;
  cosmeticSlot2: string | null;
  injectedPrompt: string | null;
  // 战报收藏
  savedReports: FinalReport[];
  maxReportSlots: number;
  /** 演员拥有的饰品 ID 列表 (COSMETIC 物品) */
  wardrobe: string[];
  /** 当前穿戴的装备 */
  equipped: { slot1?: string; slot2?: string };
}

export interface SalaryReport {
  base: number;
  bonus: number;
  penalty: number;
  total: number;
  isMVP: boolean;
}

interface MetaState {
  actors: Record<string, ActorPersistentData>;
}

// =============================================================================
// Affinity Level Config
// =============================================================================

const AFFINITY_THRESHOLDS = [
  0,      // Lv 1
  100,    // Lv 2
  350,    // Lv 3
  850,    // Lv 4
  1850,   // Lv 5
  3850,   // Lv 6
  7850,   // Lv 7
  15850,  // Lv 8
  31850,  // Lv 9
  63850,  // Lv 10
];

const MAX_AFFINITY_LEVEL = 10;

/**
 * Calculate affinity level from total gold spent
 */
function calculateAffinityLevel(totalGoldSpent: number): number {
  for (let i = AFFINITY_THRESHOLDS.length - 1; i >= 0; i--) {
    if (totalGoldSpent >= AFFINITY_THRESHOLDS[i]) {
      return i + 1;
    }
  }
  return 1;
}

/**
 * Get next level threshold
 */
function getNextLevelThreshold(currentLevel: number): number {
  if (currentLevel >= MAX_AFFINITY_LEVEL) return Infinity;
  return AFFINITY_THRESHOLDS[currentLevel];
}

// =============================================================================
// Store
// =============================================================================

interface MetaStore extends MetaState {
  // Getters
  getActor: (id: string) => ActorPersistentData | undefined;
  getActorOrCreate: (id: string, name: string) => ActorPersistentData;
  getActorsList: () => ActorPersistentData[];

  // Salary operations
  addSalary: (id: string, amount: number) => void;
  spendSalary: (id: string, amount: number) => boolean;

  // Affinity operations
  spendGoldOnActor: (id: string, goldAmount: number) => boolean;
  getAffinityProgress: (id: string) => { current: number; next: number; level: number; progressPercent: number };

  // Cosmetic operations
  unlockCosmetic: (id: string, slot: 1 | 2, emoji: string, costS: number) => boolean;
  canUnlockCosmetic: (id: string, slot: 1 | 2) => { canUnlock: boolean; reason: string };

  // Wardrobe & Equipment operations (COSMETIC items)
  actorBuyItem: (actorId: string, itemId: string, costS: number) => boolean;
  equipItem: (actorId: string, slot: 'slot1' | 'slot2', itemId: string) => boolean;
  unequipItem: (actorId: string, slot: 'slot1' | 'slot2') => void;
  getActorWardrobe: (actorId: string) => string[];

  // Injected prompt operations
  setInjectedPrompt: (id: string, prompt: string, costS: number, costG: number) => boolean;
  clearInjectedPrompt: (id: string) => void;

  // Report operations
  // 返回值: true=成功, false=重复收藏, 'FULL'=已满
  saveReport: (actorId: string, report: FinalReport, forceOverwrite?: boolean) => boolean | 'FULL';
  deleteReport: (actorId: string, reportId: string) => void;
  buyReportSlot: (actorId: string) => boolean;

  // DEV operations (for testing)
  addSalaryDev: (id: string, amount: number) => void;
  setMaxAffinityDev: (id: string) => void;
}

export const useMetaStore = create<MetaStore>()(
  persist(
    (set, get) => ({
      actors: {},

      // =============================================================================
      // Getters
      // =============================================================================

      getActor: (id: string) => {
        return get().actors[id];
      },

      getActorOrCreate: (id: string, name: string) => {
        const { actors } = get();
        const existingActor = actors[id];

        if (existingActor) {
          // 数据迁移：旧数据可能没有 wardrobe 和 equipped 字段
          // 使用可选链安全访问，如果不存在则返回空值
          const actorWithDefaults = existingActor as ActorPersistentData & {
            wardrobe?: string[];
            equipped?: { slot1?: string; slot2?: string };
          };

          if (!actorWithDefaults.wardrobe || !actorWithDefaults.equipped) {
            const migratedActor: ActorPersistentData = {
              id: existingActor.id,
              name: existingActor.name,
              salary: existingActor.salary,
              affinityLevel: existingActor.affinityLevel,
              totalGoldSpent: existingActor.totalGoldSpent,
              cosmeticSlot1: existingActor.cosmeticSlot1,
              cosmeticSlot2: existingActor.cosmeticSlot2,
              injectedPrompt: existingActor.injectedPrompt,
              savedReports: existingActor.savedReports,
              maxReportSlots: existingActor.maxReportSlots,
              wardrobe: actorWithDefaults.wardrobe || [],
              equipped: actorWithDefaults.equipped || { slot1: undefined, slot2: undefined },
            };
            set({
              actors: {
                ...actors,
                [id]: migratedActor,
              },
            });
            return migratedActor;
          }
          return existingActor;
        }
        // Create new actor
        const newActor: ActorPersistentData = {
          id,
          name,
          salary: 0,
          affinityLevel: 1,
          totalGoldSpent: 0,
          cosmeticSlot1: null,
          cosmeticSlot2: null,
          injectedPrompt: null,
          savedReports: [],
          maxReportSlots: 5,
          wardrobe: [],
          equipped: { slot1: undefined, slot2: undefined },
        };
        set({ actors: { ...actors, [id]: newActor } });
        return newActor;
      },

      getActorsList: () => {
        return Object.values(get().actors);
      },

      // =============================================================================
      // Salary operations
      // =============================================================================

      addSalary: (id: string, amount: number) => {
        // 🛡️ 防火墙：如果户口本里根本没这个人，直接拒绝操作！
        if (!STATIC_ACTORS[id]) {
          console.error(`[安全拦截] 试图给不存在的角色 ${id} 发放工资！操作已取消。`);
          return;
        }

        const { actors, getActorOrCreate } = get();
        const actor = getActorOrCreate(id, actors[id]?.name || 'Unknown');

        set({
          actors: {
            ...actors,
            [id]: {
              ...actor,
              salary: actor.salary + amount,
            },
          },
        });
      },

      spendSalary: (id: string, amount: number) => {
        const { actors } = get();
        const actor = actors[id];
        if (!actor || actor.salary < amount) {
          return false;
        }

        set({
          actors: {
            ...actors,
            [id]: {
              ...actor,
              salary: actor.salary - amount,
            },
          },
        });
        return true;
      },

      // =============================================================================
      // Affinity operations
      // =============================================================================

      spendGoldOnActor: (id: string, goldAmount: number) => {
        const { actors, getActorOrCreate } = get();
        const actor = getActorOrCreate(id, actors[id]?.name || 'Unknown');

        const newTotalGoldSpent = actor.totalGoldSpent + goldAmount;
        const newLevel = calculateAffinityLevel(newTotalGoldSpent);

        set({
          actors: {
            ...actors,
            [id]: {
              ...actor,
              totalGoldSpent: newTotalGoldSpent,
              affinityLevel: newLevel,
            },
          },
        });
        return true;
      },

      getAffinityProgress: (id: string) => {
        const { actors } = get();
        const actor = actors[id];
        if (!actor) {
          return { current: 0, next: AFFINITY_THRESHOLDS[1], level: 1, progressPercent: 0 };
        }

        const current = actor.totalGoldSpent;
        const level = actor.affinityLevel;
        const next = getNextLevelThreshold(level);
        const prev = level > 1 ? AFFINITY_THRESHOLDS[level - 1] : 0;

        const progressPercent = next === Infinity ? 100 :
          Math.min(100, Math.max(0, ((current - prev) / (next - prev)) * 100));

        return { current, next, level, progressPercent };
      },

      // =============================================================================
      // Cosmetic operations
      // =============================================================================

      unlockCosmetic: (id: string, slot: 1 | 2, emoji: string, costS: number) => {
        const { actors, spendSalary } = get();
        const actor = actors[id];
        if (!actor) return false;

        // Check if can unlock
        const slotLevel = slot === 1 ? 2 : 7;
        if (actor.affinityLevel < slotLevel) {
          return false;
        }

        // Check salary
        if (!spendSalary(id, costS)) {
          return false;
        }

        // Apply cosmetic
        set({
          actors: {
            ...actors,
            [id]: {
              ...actor,
              [slot === 1 ? 'cosmeticSlot1' : 'cosmeticSlot2']: emoji,
            },
          },
        });
        return true;
      },

      canUnlockCosmetic: (id: string, slot: 1 | 2) => {
        const { actors } = get();
        const actor = actors[id];
        if (!actor) {
          return { canUnlock: false, reason: 'Actor not found' };
        }

        const slotLevel = slot === 1 ? 2 : 7;
        if (actor.affinityLevel < slotLevel) {
          return { canUnlock: false, reason: `Requires Lv${slotLevel} affinity` };
        }

        const cost = slot === 1 ? 50 : 150;
        if (actor.salary < cost) {
          return { canUnlock: false, reason: `Requires ${cost} S salary` };
        }

        return { canUnlock: true, reason: '' };
      },

      // =============================================================================
      // Wardrobe & Equipment operations (COSMETIC items)
      // =============================================================================

      /**
       * 演员购买潮牌物品 (使用 S 币)
       */
      actorBuyItem: (actorId: string, itemId: string, costS: number) => {
        const { getActorOrCreate, spendSalary } = get();
        // 如果演员不存在，则创建（确保能正确扣除余额）
        const actor = getActorOrCreate(actorId, STATIC_ACTORS[actorId]?.name || 'Unknown');

        // 检查是否已拥有
        const wardrobe = actor.wardrobe || [];
        if (wardrobe.includes(itemId)) {
          console.warn(`Actor ${actorId} already owns item ${itemId}`);
          return false;
        }

        // 扣除 S 币
        if (!spendSalary(actorId, costS)) {
          return false;
        }

        // 添加到 wardrobe
        set((state) => {
          const currentActor = state.actors[actorId];
          return {
            actors: {
              ...state.actors,
              [actorId]: {
                ...currentActor,
                wardrobe: [...wardrobe, itemId],
              },
            },
          };
        });
        return true;
      },

      /**
       * 演员穿戴装备
       */
      equipItem: (actorId: string, slot: 'slot1' | 'slot2', itemId: string) => {
        const { actors } = get();
        const actor = actors[actorId];
        if (!actor) return false;

        // 检查是否拥有该物品
        const wardrobe = actor.wardrobe || [];
        if (!wardrobe.includes(itemId)) {
          console.warn(`Actor ${actorId} does not own item ${itemId}`);
          return false;
        }

        // 装备到槽位
        set({
          actors: {
            ...actors,
            [actorId]: {
              ...actor,
              equipped: {
                ...actor.equipped,
                [slot]: itemId,
              },
            },
          },
        });
        return true;
      },

      /**
       * 演员卸下装备
       */
      unequipItem: (actorId: string, slot: 'slot1' | 'slot2') => {
        const { actors } = get();
        const actor = actors[actorId];
        if (!actor) return;

        const newEquipped = { ...actor.equipped };
        delete newEquipped[slot];

        set({
          actors: {
            ...actors,
            [actorId]: {
              ...actor,
              equipped: newEquipped,
            },
          },
        });
      },

      /**
       * 获取演员的衣柜列表
       */
      getActorWardrobe: (actorId: string) => {
        const { actors } = get();
        const actor = actors[actorId];
        if (!actor) return [];
        return actor.wardrobe || [];
      },

      // =============================================================================
      // Injected prompt operations
      // =============================================================================

      setInjectedPrompt: (id: string, prompt: string, costS: number, costG: number) => {
        const { actors, spendSalary } = get();
        const actor = actors[id];
        if (!actor) return false;

        // Check level
        if (actor.affinityLevel < 5) {
          return false;
        }

        // Check salary
        if (!spendSalary(id, costS)) {
          return false;
        }

        // Import useGameStore for gold check
        // Note: We'll do gold check inline
        const { useGameStore } = require('../../stores');
        const goldStore = useGameStore.getState();
        if (goldStore.gold < costG) {
          // Refund salary
          get().addSalary(id, costS);
          return false;
        }

        // Deduct gold
        goldStore.addGold(-costG);

        // Set prompt
        set({
          actors: {
            ...actors,
            [id]: {
              ...actor,
              injectedPrompt: prompt,
            },
          },
        });
        return true;
      },

      clearInjectedPrompt: (id: string) => {
        const { actors } = get();
        const actor = actors[id];
        if (!actor) return;

        set({
          actors: {
            ...actors,
            [id]: {
              ...actor,
              injectedPrompt: null,
            },
          },
        });
      },

      // =============================================================================
      // Report Operations
      // =============================================================================

      saveReport: (actorId: string, report: FinalReport, forceOverwrite = false): boolean | 'FULL' => {
        const { actors, getActorOrCreate } = get();
        const actor = getActorOrCreate(actorId, report.mvp || 'Unknown');

        const currentReports = actor.savedReports || [];
        const maxSlots = actor.maxReportSlots || 5;

        // ========== 去重检查 ==========
        const isDuplicate = currentReports.some(r => r.id === report.id);
        if (isDuplicate) {
          console.warn('该高光时刻已收藏，跳过添加');
          return false;
        }
        // ========== 去重检查结束 ==========

        if (currentReports.length < maxSlots) {
          // 未满，直接存入
          const newReport = {
            id: report.id,
            timestamp: report.timestamp,
            headline: report.headline,
            summary: report.summary,
            winner: report.winner,
            mvp: report.mvp,
            highlightQuote: report.highlightQuote,
            style: report.style,
          };
          set({
            actors: {
              ...actors,
              [actorId]: { ...actor, savedReports: [newReport, ...currentReports] },
            },
          });
          return true;
        } else if (forceOverwrite) {
          // 已满但强制覆盖：删除最早的一条
          const newReport = {
            id: report.id,
            timestamp: report.timestamp,
            headline: report.headline,
            summary: report.summary,
            winner: report.winner,
            mvp: report.mvp,
            highlightQuote: report.highlightQuote,
            style: report.style,
          };
          const updatedReports = [newReport, ...currentReports.slice(0, maxSlots - 1)];
          set({
            actors: {
              ...actors,
              [actorId]: { ...actor, savedReports: updatedReports },
            },
          });
          return true;
        } else {
          // 已满且不强制覆盖
          return 'FULL';
        }
      },

      deleteReport: (actorId: string, reportId: string) => {
        const { actors } = get();
        const actor = actors[actorId];
        if (!actor) return;

        const updatedReports = (actor.savedReports || []).filter(r => r.id !== reportId);
        set({
          actors: {
            ...actors,
            [actorId]: { ...actor, savedReports: updatedReports },
          },
        });
      },

      buyReportSlot: (actorId: string) => {
        const { actors, getActorOrCreate } = get();
        const actor = getActorOrCreate(actorId, 'Unknown');

        const maxSlots = actor.maxReportSlots || 5;
        if (maxSlots >= 10) return false; // 上限 10

        // 计算价格：第1次500，第2次800...
        const currentCount = maxSlots - 5; // 0, 1, 2, 3, 4
        const prices = [500, 800, 1200, 1800, 2500];
        const cost = prices[currentCount] || 2500;

        // 检查 G 币余额
        const gold = useGameStore.getState().gold;
        if (gold < cost) return false;

        // 扣除 G 币
        useGameStore.getState().spendGold(cost);

        // 扩容
        set({
          actors: {
            ...actors,
            [actorId]: { ...actor, maxReportSlots: maxSlots + 1 },
          },
        });
        return true;
      },

      // =============================================================================
      // DEV operations
      // =============================================================================

      addSalaryDev: (id: string, amount: number) => {
        get().addSalary(id, amount);
      },

      setMaxAffinityDev: (id: string) => {
        const { actors, getActorOrCreate } = get();
        const actor = getActorOrCreate(id, actors[id]?.name || 'Unknown');

        set({
          actors: {
            ...actors,
            [id]: {
              ...actor,
              affinityLevel: MAX_AFFINITY_LEVEL,
              totalGoldSpent: AFFINITY_THRESHOLDS[MAX_AFFINITY_LEVEL - 1],
            },
          },
        });
      },
    }),
    {
      name: 'meta-storage',
      storage: createJSONStorage(() => GameStorageAdapter),
    }
  )
);
