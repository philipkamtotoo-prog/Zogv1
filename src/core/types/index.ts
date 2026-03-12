/**
 * Core type definitions for Alien TV game
 * @module core/types
 */

/**
 * Agent base data structure
 */
export interface Agent {
  id: string;
  name: string;
  personality: string;
  hp: number;
  atk: number;
  luck: number;
  avatar: string;
}

/**
 * Player state interface
 */
export interface PlayerState {
  gold: number;
  keyboardLevel: number;
  crtLevel: number;
  inventory: Record<string, number>;  // 通用库存：itemId -> quantity
  statistics: {
    watchTime: number;
    interventions: number;
  };
}

/**
 * Zog activity types
 */
export type ZogActivity = 'IDLE' | 'SLEEP' | 'WORK' | 'WALK';

/**
 * Zog state interface
 */
export interface ZogState {
  affection: number;
  currentActivity: ZogActivity;
  focusMode: boolean;
  walkState?: {
    startTime: number;
    expectedReturnTime: number;
    pendingRewards: unknown[];
  };
  chatHistory: ChatMessage[];
}

/**
 * Chat message interface
 */
export interface ChatMessage {
  id: string;
  role: 'user' | 'zog';
  content: string;
  timestamp: number;
}

/**
 * Combat status types
 */
export type CombatStatus = 'IDLE' | 'PREPARING' | 'FIGHTING' | 'PAUSED' | 'ENDED';

/**
 * Battle log entry
 */
export interface BattleLog {
  id: string;
  speakerId: string;
  content: string;
  action?: string;
  timestamp: number;
}

/**
 * Agent runtime state during combat
 */
export interface AgentRuntime extends Agent {
  currentHp: number;
  buffs: Buff[];
  isAlive: boolean;
}

/**
 * Buff/Debuff effect
 */
export interface Buff {
  id: string;
  type: string;
  duration: number;
  value: number;
}

/**
 * Scenario interface
 */
export interface Scenario {
  id: string;
  name: string;
  description: string;
  winCondition: 'HP' | 'ATK' | 'LUCK';
}

/**
 * Mutation effect interface
 */
export interface Mutation {
  id: string;
  name: string;
  description: string;
  effect: string;
}

/**
 * Arena draft state
 */
export interface ArenaDraftState {
  draftMode: 'DIRECTOR' | 'REALTIME';
  availableAgents: Agent[];
  selectedScenario: string | null;
  activeMutations: string[];
  betTargetId: string | null;
  betAmount: number;
}

/**
 * Settings state
 */
export interface SettingsState {
  volume: number;
  language: string;
  apiConfig: {
    provider: 'gemini' | 'openai' | 'claude';
    apiKey: string;
    model: string;
  };
}

/**
 * Model provider types (BYOK)
 */
export type ModelProvider = 'siliconflow' | 'deepseek';

/**
 * Model configuration for BYOK
 */
export interface ModelConfig {
  provider: ModelProvider;
  baseURL: string;
  apiKey: string;
  models: {
    agent: string;
    judge: string;
    zog: string;
    reporter: string;
  };
}

/**
 * Role types for AI calls
 */
export type AIRoleType = 'agent' | 'judge' | 'zog' | 'reporter';
