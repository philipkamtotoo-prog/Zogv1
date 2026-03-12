/**
 * LLM Communication Layer Types
 * Defines types for LLM API communication
 * @module core/llm
 */

/**
 * Context provided to LLM for generating battle dialogue
 */
export interface BattleContext {
  /** The entity who is speaking this turn */
  speaker: {
    id: string;
    name: string;
    hp: number;
    maxHp: number;
    atk: number;
    luck: number;
    obedience: number;
    personality?: string;
    speakingStyle?: string;
    promptInjection?: string;
  };

  /** Available targets (other alive entities) */
  targets: Array<{
    id: string;
    name: string;
    hp: number;
    maxHp: number;
    atk: number;
    luck: number;
    obedience: number;
    personality?: string;
    speakingStyle?: string;
    promptInjection?: string;
  }>;

  /** Pending god commands from user */
  pendingGodCommands: Array<{
    id: string;
    content: string;
  }>;

  /** Recent battle logs for context (last 3-5 turns) */
  recentLogs: Array<{
    speaker: string;
    content: string;
    type: 'NORMAL' | 'SYSTEM' | 'GOD_COMMAND' | 'EVENT';
  }>;

  /** Current round number */
  roundCount: number;

  /** Battle scenario info */
  scenario?: {
    name: string;
    description: string;
    environmentPrompt?: string;
    rules_prompt?: string;
  };

  /** Scenario-specific state (for rules engine) */
  customState: Record<string, unknown>;

  /** World context for LLM (scenario rules and environment) */
  worldContext: string;
}

/**
 * Response format expected from LLM
 */
export interface BattleResponse {
  /** The dialogue spoken by the entity */
  dialogue: string;

  /** Action description (e.g., "*angrily throws microphone*") */
  action?: string;

  /** Target entity ID to attack */
  targetId: string;

  /** Damage to deal (base 10-30, modified by ATK and luck) */
  damage: number;

  /** Character's internal tactical thinking (shown as gray italic above dialogue) */
  thought: string;

  /** Specific action description (e.g., "侧身闪过激光，猛击它的侧翼") */
  description: string;

  /** Judge's objective comment on the action */
  judge_comment: string;

  /** Optional: special effect or event */
  effect?: 'CRITICAL' | 'MISS' | 'BUFF' | 'DEBUFF';

  /** Optional: state updates for scenario-specific state */
  stateUpdates?: Record<string, unknown>;
}

/**
 * LLM Generation options
 */
export interface GenerateOptions {
  /** Model to use */
  model?: string;

  /** Maximum tokens in response */
  maxTokens?: number;

  /** Temperature for randomness (0-2) */
  temperature?: number;

  /** Whether to enable JSON mode strictly */
  jsonMode?: boolean;
}

/**
 * LLM API Error
 */
export interface LLMError {
  code: string;
  message: string;
  details?: unknown;
}
