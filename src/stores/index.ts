/**
 * Zustand game store using Slices pattern
 * @module stores
 */
import { create } from 'zustand';
import { subscribeWithSelector } from 'zustand/middleware';
import { persist } from 'zustand/middleware';
import type {
  Agent,
  PlayerState,
  ZogActivity,
  ChatMessage,
  CombatStatus,
  BattleLog,
  AgentRuntime,
} from '../core/types';
import { GAME_CONFIG, KEYBOARD_LEVEL_CONFIG, SHOP_ITEMS, SNACK_SHOP_ITEMS } from '../core/constants';
import { useZogStore } from '../features/zog/zogSlice';

// Player Slice
interface PlayerSlice extends PlayerState {
  inventory: Record<string, number>;  // 通用库存：itemId -> quantity
  addGold: (amount: number, source?: string) => void;
  spendGold: (amount: number) => boolean;
  upgradeEquipment: (type: 'keyboard' | 'crt') => boolean;
  buyItem: (itemId: string) => boolean;      // 通用购买方法
  consumeItem: (itemId: string) => boolean;  // 通用消耗方法
  // Getter functions (派生数据，不存储在 state 中)
  getUpgradeCost: (level: number) => number;
  getMaxChars: () => number;
  getKeyboardConfig: () => { maxChars: number; upgradeCost: number };
}

// Zog Slice (不再继承 ZogState - 经验系统已移至 useZogStore)
interface ZogSlice {
  currentActivity: ZogActivity;
  focusMode: boolean;
  chatHistory: ChatMessage[];
  setActivity: (activity: ZogActivity) => void;
  toggleFocusMode: () => void;
  addChatMessage: (message: Omit<ChatMessage, 'id' | 'timestamp'>) => void;
  consumeSnack: (itemId: string) => boolean;
}

// Arena Draft Slice
interface ArenaDraftSlice {
  draftMode: 'DIRECTOR' | 'REALTIME';
  availableAgents: Agent[];
  selectedScenario: string | null;
  activeMutations: string[];
  betTargetId: string | null;
  betAmount: number;
  setDraftMode: (mode: 'DIRECTOR' | 'REALTIME') => void;
  rerollAgents: () => void;
  selectScenario: (id: string) => void;
  setActiveMutations: (mutations: string[]) => void;
  placeBet: (agentId: string, amount: number) => void;
  clearBet: () => void;
}

// Combat Slice
interface CombatSlice {
  combatStatus: CombatStatus;
  roundCount: number;
  agentsRuntime: AgentRuntime[];
  battleLogs: BattleLog[];
  godPromptQueue: string[];
  startCombat: () => void;
  pauseCombat: () => void;
  resumeCombat: () => void;
  appendLog: (log: Omit<BattleLog, 'id' | 'timestamp'>) => void;
  nextRound: () => void;
  endCombat: () => void;
  submitGodPrompt: (prompt: string) => void;
  clearGodPrompt: () => void;
}

// Settings Slice
interface SettingsSlice {
  volume: number;
  language: string;
  apiConfig: {
    provider: 'gemini' | 'openai' | 'claude';
    apiKey: string;
    model: string;
  };
  setVolume: (volume: number) => void;
  setLanguage: (lang: string) => void;
  setApiConfig: (config: Partial<SettingsSlice['apiConfig']>) => void;
}

// Main Store type
export type GameStore = PlayerSlice &
  ZogSlice &
  ArenaDraftSlice &
  CombatSlice &
  SettingsSlice;

// Main Store
export const useGameStore = create<GameStore>()(
  subscribeWithSelector(
    persist(
      (set, get) => ({
        // ============ Player Slice ============
        gold: GAME_CONFIG.INITIAL_GOLD,
        keyboardLevel: 1,
        crtLevel: 1,
        inventory: {},  // 通用库存：itemId -> quantity
        statistics: { watchTime: 0, interventions: 0 },

        addGold: (amount, _source) =>
          set((state) => ({ gold: state.gold + amount })),

        spendGold: (amount) => {
          const { gold } = get();
          if (gold >= amount) {
            set({ gold: gold - amount });
            return true;
          }
          return false;
        },

        upgradeEquipment: (type) => {
          if (type === 'keyboard') {
            const { keyboardLevel, gold } = get();
            if (keyboardLevel >= GAME_CONFIG.KEYBOARD_MAX_LEVEL) return false;

            const nextLevel = keyboardLevel + 1;
            const cost = KEYBOARD_LEVEL_CONFIG[nextLevel]?.upgradeCost || 0;

            if (gold >= cost) {
              set({
                gold: gold - cost,
                keyboardLevel: nextLevel,
              });
              return true;
            }
            return false;
          } else {
            // CRT 升级逻辑（暂不处理费用）
            set((state) => ({ crtLevel: state.crtLevel + 1 }));
            return true;
          }
        },

        // 通用购买道具
        buyItem: (itemId: string) => {
          const item = SHOP_ITEMS[itemId];
          if (!item) return false;  // 物品不存在

          const { gold, inventory } = get();
          if (gold < item.price) return false;  // 金币不足

          // 扣金币，加库存
          set({
            gold: gold - item.price,
            inventory: {
              ...inventory,
              [itemId]: (inventory[itemId] || 0) + 1,
            },
          });
          return true;
        },

        // 通用消耗道具
        consumeItem: (itemId: string) => {
          const { inventory } = get();
          const currentQty = inventory[itemId] || 0;

          if (currentQty <= 0) return false;  // 库存不足

          set({
            inventory: {
              ...inventory,
              [itemId]: currentQty - 1,
            },
          });
          return true;
        },

        // Getter functions - 派生数据，不存储在 state 中
        getUpgradeCost: (level: number) => {
          return KEYBOARD_LEVEL_CONFIG[level + 1]?.upgradeCost || 0;
        },

        getMaxChars: () => {
          const level = get().keyboardLevel;
          return KEYBOARD_LEVEL_CONFIG[level]?.maxChars || 5;
        },

        getKeyboardConfig: () => {
          const level = get().keyboardLevel;
          return KEYBOARD_LEVEL_CONFIG[level] || { maxChars: 5, upgradeCost: 0 };
        },

    // ============ Zog Slice (已简化 - 经验系统移至 useZogStore) ============
    currentActivity: 'IDLE' as ZogActivity,
    focusMode: false,
    chatHistory: [],

    setActivity: (activity) => set({ currentActivity: activity }),

    toggleFocusMode: () => set((state) => ({ focusMode: !state.focusMode })),

    addChatMessage: (message) =>
      set((state) => ({
        chatHistory: [
          ...state.chatHistory,
          {
            ...message,
            id: crypto.randomUUID(),
            timestamp: Date.now(),
          },
        ],
      })),

    /**
     * 消耗零食，增加经验值
     * 零食需要先购买入库，然后在此处消耗
     * 经验值增加逻辑移至 useZogStore.addExp()
     */
    consumeSnack: (itemId: string) => {
      const item = SNACK_SHOP_ITEMS[itemId];
      if (!item) return false;  // 零食不存在

      const { inventory } = get();
      const currentQty = inventory[itemId] || 0;

      if (currentQty <= 0) return false;  // 库存不足

      // 扣库存
      set({
        inventory: {
          ...inventory,
          [itemId]: currentQty - 1,
        },
      });

      // 调用 useZogStore 增加经验值
      const expBonus = item.expBonus || 0;
      if (expBonus > 0) {
        useZogStore.getState().addExp(expBonus, 'GIFT');
      }

      return true;
    },

    // ============ Arena Draft Slice ============
    draftMode: 'DIRECTOR',
    availableAgents: [],
    selectedScenario: null,
    activeMutations: [],
    betTargetId: null,
    betAmount: 0,

    setDraftMode: (mode) => set({ draftMode: mode }),

    rerollAgents: () => {
      // TODO: Implement gacha logic - Pending implementation
    },

    selectScenario: (id) => set({ selectedScenario: id }),

    setActiveMutations: (mutations) => set({ activeMutations: mutations }),

    placeBet: (agentId, amount) =>
      set({ betTargetId: agentId, betAmount: amount }),

    clearBet: () => set({ betTargetId: null, betAmount: 0 }),

    // ============ Combat Slice ============
    combatStatus: 'IDLE' as CombatStatus,
    roundCount: 0,
    agentsRuntime: [],
    battleLogs: [],
    godPromptQueue: [],

    startCombat: () =>
      set({ combatStatus: 'FIGHTING', roundCount: 1, battleLogs: [] }),

    pauseCombat: () => set({ combatStatus: 'PAUSED' }),

    resumeCombat: () => set({ combatStatus: 'FIGHTING' }),

    appendLog: (log) =>
      set((state) => ({
        battleLogs: [
          ...state.battleLogs,
          { ...log, id: crypto.randomUUID(), timestamp: Date.now() },
        ],
      })),

    nextRound: () => set((state) => ({ roundCount: state.roundCount + 1 })),

    endCombat: () => set({ combatStatus: 'ENDED' }),

    submitGodPrompt: (prompt) =>
      set((state) => ({
        godPromptQueue: [...state.godPromptQueue, prompt],
      })),

    clearGodPrompt: () => set({ godPromptQueue: [] }),

    // ============ Settings Slice ============
    volume: 0.5,
    language: 'zh-CN',
    apiConfig: { provider: 'gemini', apiKey: '', model: 'gemini-2.0-flash' },

    setVolume: (volume) => set({ volume }),

    setLanguage: (lang) => set({ language: lang }),

    setApiConfig: (config) =>
      set((state) => ({ apiConfig: { ...state.apiConfig, ...config } })),
    }), // close the (set, get) => ({ object
    { // persist options
      name: 'game-storage',
      partialize: (state) => ({
        // 只持久化 PlayerSlice 的数据
        gold: state.gold,
        inventory: state.inventory,  // 持久化整个库存对象
        keyboardLevel: state.keyboardLevel,
        crtLevel: state.crtLevel,
        // ZogSlice 数据（经验系统移至 useZogStore 独立持久化）
        currentActivity: state.currentActivity,
        focusMode: state.focusMode,
        chatHistory: state.chatHistory,
      }),
    } // close persist options
  ) // close persist
  ) // close subscribeWithSelector
); // close create
