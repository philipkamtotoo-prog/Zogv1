/**
 * Zog State Management (Slice)
 * Zustand store for Zog companion system
 * @module features/zog
 */
import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { GameStorageAdapter } from '../../core/storage/GameStorageAdapter';
import { useGameStore } from '../../stores';
import { fetchAICompletion } from '../../core/llm/fetchCompletion';
import { buildZogScriptPrompt, ZogScriptResponse } from '../../core/llm/zogPrompt';
import { safeParseJSON } from '../../core/llm/jsonParser';
import type { ZogState, ZogSessionScript, MemoryFragment } from './types';

// =============================================================================
// Constants
// =============================================================================

/** State transition intervals in milliseconds */
const TICK_INTERVAL = 3 * 60 * 1000; // 3 minutes between state changes

/** Scavenge duration in milliseconds */
const SCAVENGE_DURATION = 10 * 60 * 1000; // 10 minutes

/** Scavenge cooldown in milliseconds */
const SCAVENGE_COOLDOWN = 10 * 60 * 1000; // 10 minutes cooldown

/** Experience thresholds for 10 levels */
const EXP_THRESHOLDS = [0, 20, 70, 170, 370, 770, 1570, 3170, 6370, 16369];

/** Calculate level from experience */
function getLevelFromExp(exp: number): number {
  return EXP_THRESHOLDS.reduce((lv, threshold, idx) =>
    exp >= threshold ? idx + 1 : lv, 1
  );
}

// =============================================================================
// Types
// =============================================================================

interface ZogSliceState {
  /** Current Zog state */
  currentState: ZogState;
  /** Current LLM generated script */
  currentScript: ZogSessionScript | null;
  /** Whether Zog is away scavenging */
  isAway: boolean;
  /** When Zog started scavenging */
  awayStartTime: number | null;
  /** When scavenge will be available again */
  scavengeAvailableAt: number;
  /** When daily script was last generated */
  dailyScriptGeneratedAt: number;
  /** Current displayed line */
  currentLine: string | null;
  /** Memory fragments (reserved for future) */
  memories: MemoryFragment[];
  /** Whether script is being generated */
  isGenerating: boolean;
  /** Chat history for persistent conversation */
  chatHistory: Array<{ id: string; role: 'user' | 'assistant'; content: string }>;
  /** Cumulative experience points (0-16369) */
  exp: number;
  /** Current level (1-10) */
  level: number;
}

// =============================================================================
// Store
// =============================================================================

interface ZogStore extends ZogSliceState {
  /** Generate daily script using LLM */
  generateDailyScript: () => Promise<void>;

  /** Tick state - called periodically to update Zog's behavior */
  tickState: () => void;

  /** Start scavenging */
  startScavenge: () => boolean;

  /** Complete scavenging and collect rewards */
  completeScavenge: () => { gold: number; item?: string; text: string } | null;

  /** Interrupt to chat mode */
  interruptForChat: () => void;

  /** Resume from chat mode */
  resumeFromChat: () => void;

  /** Check if scavenge is available */
  canScavenge: () => boolean;

  /** Add experience points */
  addExp: (amount: number, source: 'GIFT' | 'CHAT') => void;

  /** Add a message to chat history */
  addChatMessage: (message: { role: 'user' | 'assistant'; content: string }) => void;
}

export const useZogStore = create<ZogStore>()(
  persist(
    (set, get) => ({
      // ============ Initial State ============
      currentState: 'IDLE_SOFA',
      currentScript: null,
      isAway: false,
      awayStartTime: null,
      scavengeAvailableAt: 0,
      dailyScriptGeneratedAt: 0,
      currentLine: null,
      memories: [],
      isGenerating: false,
      chatHistory: [],
      exp: 0,
      level: 1,

      // ============ Actions ============

      /**
       * Add a message to chat history
       */
      addChatMessage: (message: { role: 'user' | 'assistant'; content: string }) =>
        set((state) => ({
          chatHistory: [...state.chatHistory, { ...message, id: crypto.randomUUID() }],
        })),

      /**
       * Add experience points
       * No cap - can increase infinitely
       */
      addExp: (amount: number, _source: 'GIFT' | 'CHAT') => {
        set((state) => {
          const newExp = state.exp + amount;
          const newLevel = getLevelFromExp(newExp);
          return { exp: newExp, level: newLevel };
        });
      },

      /**
       * Generate daily script using LLM
       * Uses level to determine prompt tone
       */
      generateDailyScript: async () => {
        const state = get();
        if (state.isGenerating) return;

        set({ isGenerating: true });

        try {
          // Get current level for prompt tone
          const level = state.level;
          const systemPrompt = buildZogScriptPrompt(level);

          // Call LLM
          const content = await fetchAICompletion(
            [
              { role: 'system' as const, content: systemPrompt },
              { role: 'user' as const, content: '请生成今天的生活剧本。' },
            ],
            'zog',
            {
              temperature: 0.8,
              maxTokens: 2000,
              response_format: { type: 'json_object' },
            }
          );

          // Parse response
          const result = safeParseJSON<ZogScriptResponse>(content);

          if (!result.success || !result.data) {
            console.error('[Zog] Failed to parse script:', result.error);
            throw new Error('Failed to generate Zog script');
          }

          const script = result.data;

          // Convert to ZogSessionScript format
          const sessionScript: ZogSessionScript = {
            offlineSummary: script.offlineSummary,
            scavengeLoot: {
              gold: script.scavengeLoot.gold,
              item: script.scavengeLoot.item || undefined,
              text: script.scavengeLoot.text,
            },
            fridgeLines: script.fridgeLines,
            radioLines: script.radioLines,
            sofaLines: script.sofaLines,
          };

          // Update state with new script
          set({
            currentScript: sessionScript,
            dailyScriptGeneratedAt: Date.now(),
            currentLine: sessionScript.sofaLines[0] || null,
          });

          console.log('[Zog] Daily script generated successfully');
        } catch (error) {
          console.error('[Zog] Failed to generate daily script:', error);
          throw error;
        } finally {
          set({ isGenerating: false });
        }
      },

      /**
       * Tick state - periodically called to update Zog's behavior
       * Randomly switches between SOFA / FRIDGE / RADIO states
       * and displays random lines from the script
       */
      tickState: () => {
        const state = get();

        // Don't tick if away or chatting
        if (state.isAway || state.currentState === 'INTERACTING_CHAT') {
          return;
        }

        // If no script, can't tick
        if (!state.currentScript) {
          return;
        }

        // Randomly choose a new state
        const states: ZogState[] = ['IDLE_SOFA', 'BUSY_FRIDGE', 'BUSY_RADIO'];
        const randomState = states[Math.floor(Math.random() * states.length)];

        // Get lines for the new state
        let lines: string[] = [];
        switch (randomState) {
          case 'IDLE_SOFA':
            lines = state.currentScript.sofaLines;
            break;
          case 'BUSY_FRIDGE':
            lines = state.currentScript.fridgeLines;
            break;
          case 'BUSY_RADIO':
            lines = state.currentScript.radioLines;
            break;
        }

        // Pick a random line
        const randomLine = lines[Math.floor(Math.random() * lines.length)];

        set({
          currentState: randomState,
          currentLine: randomLine,
        });
      },

      /**
       * Start scavenging
       * Returns false if on cooldown or already away
       */
      startScavenge: () => {
        const state = get();
        const now = Date.now();

        // Check cooldown
        if (now < state.scavengeAvailableAt) {
          return false;
        }

        // Already away
        if (state.isAway) {
          return false;
        }

        set({
          isAway: true,
          awayStartTime: now,
          currentState: 'AWAY_SCAVENGING',
          currentLine: '我出门啦！',
        });

        // Schedule return
        setTimeout(() => {
          get().completeScavenge();
        }, SCAVENGE_DURATION);

        return true;
      },

      /**
       * Complete scavenging and collect rewards
       */
      completeScavenge: () => {
        const state = get();

        if (!state.isAway || !state.awayStartTime) {
          return null;
        }

        // Generate loot based on script or random
        let loot: { gold: number; item: string | undefined; text: string };

        if (state.currentScript?.scavengeLoot) {
          loot = {
            gold: state.currentScript.scavengeLoot.gold,
            item: state.currentScript.scavengeLoot.item ?? undefined,
            text: state.currentScript.scavengeLoot.text,
          };
        } else {
          // Random fallback loot
          const items = ['旧电视遥控器', '生锈的齿轮', '外星塑料瓶', '不明发光碎片'];
          loot = {
            gold: Math.floor(Math.random() * 50) + 10,
            item: items[Math.floor(Math.random() * items.length)],
            text: '看！我捡到了好宝贝！',
          };
        }

        // Add gold to player
        if (loot.gold > 0) {
          useGameStore.getState().addGold(loot.gold, 'scavenge');
        }

        // Update state
        set({
          isAway: false,
          awayStartTime: null,
          scavengeAvailableAt: Date.now() + SCAVENGE_COOLDOWN,
          currentState: 'IDLE_SOFA',
          currentLine: loot.text,
        });

        return loot;
      },

      /**
       * Interrupt to chat mode
       */
      interruptForChat: () => {
        set({
          currentState: 'INTERACTING_CHAT',
          currentLine: '嗯？干什么？',
        });
      },

      /**
       * Resume from chat mode
       */
      resumeFromChat: () => {
        set({
          currentState: 'IDLE_SOFA',
        });
      },

      /**
       * Check if scavenge is available
       */
      canScavenge: () => {
        const state = get();
        const now = Date.now();
        return !state.isAway && now >= state.scavengeAvailableAt;
      },
    }),
    {
      name: 'zog-storage',
      storage: createJSONStorage(() => GameStorageAdapter),
      partialize: (state) => ({
        // Only persist essential state
        currentScript: state.currentScript,
        isAway: state.isAway,
        awayStartTime: state.awayStartTime,
        scavengeAvailableAt: state.scavengeAvailableAt,
        dailyScriptGeneratedAt: state.dailyScriptGeneratedAt,
        memories: state.memories,
        chatHistory: state.chatHistory,
        exp: state.exp,
        level: state.level,
      }),
    }
  )
);

// =============================================================================
// Utility: Start Zog tick loop
// =============================================================================

/**
 * Start the Zog tick loop
 * Should be called when the hub view is mounted
 */
let tickIntervalId: ReturnType<typeof setInterval> | null = null;

export function startZogTickLoop() {
  if (tickIntervalId) return;

  tickIntervalId = setInterval(() => {
    useZogStore.getState().tickState();
  }, TICK_INTERVAL);

  console.log('[Zog] Tick loop started');
}

/**
 * Stop the Zog tick loop
 * Should be called when leaving hub view
 */
export function stopZogTickLoop() {
  if (tickIntervalId) {
    clearInterval(tickIntervalId);
    tickIntervalId = null;
    console.log('[Zog] Tick loop stopped');
  }
}
