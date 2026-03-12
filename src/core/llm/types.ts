/**
 * LLM Communication Layer Types
 * Defines types for LLM API communication
 * @module core/llm
 */

// =============================================================================
// Import from features/battle
// =============================================================================

import type { BattleStatus, Buff } from '../../features/battle/types';
import type { ClarificationQuestion, ClarificationOption } from '../../features/battle/types';

// Re-export for convenience
export type { BattleStatus, ClarificationQuestion, ClarificationOption, Buff };

// =============================================================================
// Judge verdict for a turn
// =============================================================================

/** Effect type for battle resolution */
export type EffectType = 'DAMAGE' | 'DEFENSE' | 'DODGE' | 'NONE';

/**
 * Judge verdict for a turn
 */
export interface JudgeVerdict {
  /** Target entity ID */
  targetId: string;
  /** AI action performance multiplier (0.0 - 2.0) - determines damage coefficient */
  action_multiplier: number;
  /** Judge's internal reasoning (debug only) */
  judge_thought?: string;
  /** Special effect */
  effect?: 'CRITICAL' | 'MISS' | 'BUFF' | 'DEBUFF' | 'PEACE';
  /** Effect type for battle resolution */
  effectType?: EffectType;
  /** Environmental event triggered */
  environmentalEvent?: {
    type: string;
    description: string;
  };
  /** Attacker's stance (attack/defend/hide) - for dual stance calculation */
  attackerStance?: 'attack' | 'defend' | 'hide';
  /** Damage - now calculated by TypeScript hardcoded formula, not by LLM */
  damage?: number;
}

/**
 * Environmental crisis event
 * Triggered when Peace_Round_Count >= 4
 */
export interface EnvironmentalCrisis {
  id: string;
  type: 'random_disaster';
  description: string;
  effects: Record<string, unknown>;
}

/**
 * Context for Judge Agent
 */
export interface JudgeContext {
  speaker: {
    id: string;
    name: string;
    hp: number;
    maxHp: number;
    atk: number;
    luck: number;
    personality?: string;
    speakingStyle?: string;
    hasBegged?: boolean;
  };
  targets: Array<{
    id: string;
    name: string;
    hp: number;
    maxHp: number;
  }>;
  pendingGodCommands: Array<{
    id: string;
    content: string;
    structured_params?: Record<string, unknown>;
    trigger_round?: number;
  }>;
  recentLogs: Array<{
    speaker: string;
    content: string;
    type: string;
  }>;
  roundCount: number;
  peaceRoundCount: number;
  environmentalEffects: Array<{
    type: string;
    description: string;
    remainingRounds: number | 'infinite';
  }>;
  activeModifiers?: Array<{
    description: string;
    remainingRounds: number;
  }>;
  worldContext: string;
  scenario?: {
    name: string;
    rules_prompt?: string;
  };
}

// =============================================================================
// Battle Context Types
// =============================================================================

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
    aggressionLevel?: 'PEACEFUL' | 'NEUTRAL' | 'AGGRESSIVE' | 'MANIAC';
    hasBegged?: boolean;
    buffs?: Buff[];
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
    /** Structured params from intent clarification (if any) */
    structured_params?: {
      action_type: string;
      target_id?: string;
      value_tier?: string;
      duration?: number;
      flavor_text?: string;
      [key: string]: unknown;
    };
    /** Trigger round for the command */
    trigger_round?: number;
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

  /** Environmental effects from world context */
  environmentalEffects?: Array<{
    type: string;
    description: string;
    remainingRounds: number | 'infinite';
  }>;

  /** Peace round counter */
  peaceRoundCount?: number;

  /** Global effects from god commands (e.g., "all characters have itchy effect") */
  globalEffects?: Array<{
    description: string;
    remainingRounds: number | 'infinite';
  }>;

  /** Active modifiers from v3.0 lifecycle system (God commands with duration) */
  activeModifiers?: Array<{
    description: string;
    remainingRounds: number;
  }>;

  /** Current focus fire target (set by high energy battery) */
  focusedTargetId?: string;
  focusedTargetName?: string;

  /** Dynamic system scream - three-tier behavior tree injection */
  systemScream?: string;

  /** Judge verdict to include in character prompt */
  judgeVerdict?: JudgeVerdict;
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

  /** Damage (set to 0 - Character no longer outputs damage, Judge provides this) */
  damage: number;

  /** Character's internal tactical thinking (shown as gray italic above dialogue) */
  thought: string;

  /** Specific action description -第三人称生动动作描写，必须包含目标名字 */
  description: string;

  /** Battle stance for this turn: attack, defend, or hide */
  stance?: 'attack' | 'defend' | 'hide';

  /** Optional: special effect or event */
  effect?: 'CRITICAL' | 'MISS' | 'BUFF' | 'DEBUFF';

  /** Optional: state updates for scenario-specific state */
  stateUpdates?: Record<string, unknown>;

  /** Optional: judge verdict for this turn */
  judgeVerdict?: JudgeVerdict;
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

// ============================================================================
// Intent Clarification Types
// ============================================================================

/**
 * Intent clarification result from LLM
 * v3.0: 极简版 - 只输出 status + clarify_type，不再生成 confirmed_action
 */
export interface ClarificationResult {
  /** Status: PASS = 合法放行, REJECT = 越权拦截, CLARIFY = 需要澄清 */
  status: 'PASS' | 'REJECT' | 'CLARIFY';
  /** 如果需要澄清，澄清类型由前端硬编码生成 */
  clarify_type?: 'TARGET' | 'DURATION' | 'INTENSITY' | null;
  /** 如果被拦截，说明原因 */
  reject_reason?: string;
  /** 简短理由（可选） */
  reason?: string;
}

/**
 * Context for intent clarification
 */
export interface ClarificationContext {
  /** Current round number */
  roundCount: number;
  /** Alive entities in battle with full status */
  entities: Array<{
    id: string;
    name: string;
    hp: number;
    maxHp: number;
    atk?: number;
    status?: string; // 如 "critical", "healthy", "shielded"
  }>;
  /** Current scenario info */
  scenario?: {
    name: string;
    description: string;
    rules_prompt?: string;
  };
  /** Recent battle logs for context */
  recentLogs?: Array<{
    speaker: string;
    content: string;
    type: string;
  }>;
  /** Current world context */
  worldContext?: string;
}

// ============================================================================
// Reporter Types
// ============================================================================

/**
 * Reporter result for battle briefings
 */
export interface ReporterResult {
  /** Headline for the briefing */
  headline: string;
  /** Summary content */
  summary: string;
  /** Style indicator */
  style?: 'amused' | 'shocked' | 'concerned' | 'gleeful' | 'celebratory' | 'disappointed';
  /** Winner name (final report only) */
  winner?: string;
  /** MVP name (final report only) */
  mvp?: string;
  /** Highlight quote (final report only) */
  highlight_quote?: string;
}
