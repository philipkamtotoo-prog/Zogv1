/**
 * Zustand game store using Slices pattern
 * @module stores
 */
import { create } from 'zustand';
import { subscribeWithSelector } from 'zustand/middleware';
import type {
  Agent,
  PlayerState,
  ZogState,
  ZogActivity,
  ChatMessage,
  CombatStatus,
  BattleLog,
  AgentRuntime,
} from '../core/types';
import { GAME_CONFIG } from '../core/constants';

// Player Slice
interface PlayerSlice extends PlayerState {
  addGold: (amount: number, source?: string) => void;
  spendGold: (amount: number) => boolean;
  upgradeEquipment: (type: 'keyboard' | 'crt') => void;
}

// Zog Slice
interface ZogSlice extends ZogState {
  interact: (type: 'feed' | 'pet') => void;
  setActivity: (activity: ZogActivity) => void;
  toggleFocusMode: () => void;
  addChatMessage: (message: Omit<ChatMessage, 'id' | 'timestamp'>) => void;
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
  subscribeWithSelector((set, get) => ({
    // ============ Player Slice ============
    gold: GAME_CONFIG.INITIAL_GOLD,
    keyboardLevel: 1,
    crtLevel: 1,
    inventory: [],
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
        set((state) => ({ keyboardLevel: state.keyboardLevel + 1 }));
      } else {
        set((state) => ({ crtLevel: state.crtLevel + 1 }));
      }
    },

    // ============ Zog Slice ============
    affection: GAME_CONFIG.INITIAL_AFFECTION,
    currentActivity: 'IDLE' as ZogActivity,
    focusMode: false,
    chatHistory: [],

    interact: (type) => {
      const bonus =
        type === 'feed'
          ? GAME_CONFIG.FEED_AFFECTION_BONUS
          : GAME_CONFIG.PET_AFFECTION_BONUS;
      set((state) => ({
        affection: Math.min(
          GAME_CONFIG.MAX_AFFECTION,
          state.affection + bonus
        ),
      }));
    },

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
  }))
);
