/**
 * Battle Loop
 * Handles turn-based battle logic with LLM integration
 * @module core/game-loop
 */
import { useBattleStore } from '../../features/battle/battleSlice';
import { llmClient } from '../llm/client';
import type { BattleContext, BattleResponse } from '../llm/types';
import type { BattleEntity } from '../../features/battle/types';

// =============================================================================
// Helper Functions
// =============================================================================

/**
 * Find alive entities excluding a specific entity
 */
function findAliveTargets(
  entities: BattleEntity[],
  excludeId: string
): BattleEntity[] {
  return entities.filter((e) => e.id !== excludeId && e.isAlive);
}

/**
 * Convert BattleEntity to LLM speaker format
 */
function toLLMSpeaker(entity: BattleEntity) {
  return {
    id: entity.id,
    name: entity.name,
    hp: entity.hp,
    maxHp: entity.maxHp,
    atk: entity.atk,
    luck: entity.luck,
    obedience: entity.obedience,
    personality: entity.personality,
    speakingStyle: entity.speakingStyle,
    promptInjection: entity.promptInjection,
  };
}

/**
 * Convert entities to LLM target format
 */
function toLLMTargets(entities: BattleEntity[]) {
  return entities.map((e) => ({
    id: e.id,
    name: e.name,
    hp: e.hp,
    maxHp: e.maxHp,
    atk: e.atk,
    luck: e.luck,
    obedience: e.obedience,
    personality: e.personality,
    speakingStyle: e.speakingStyle,
    promptInjection: e.promptInjection,
  }));
}

// =============================================================================
// Main Turn Data Fetcher (Pure Function - No Side Effects)
// =============================================================================

/**
 * Fetch turn data from LLM
 *
 * This is a PURE function that only fetches data and returns it.
 * It does NOT modify any Store state (no addLog, damageEntity, nextTurn, etc.)
 * The caller (BattleScreen) is responsible for applying the data to the Store.
 *
 * @returns Promise<BattleResponse> - 纯数据对象，不修改任何 State
 */
export async function fetchTurnData(): Promise<BattleResponse> {
  const store = useBattleStore.getState();
  const {
    entities,
    turnOrder,
    currentSpeakerIndex,
    godCommandQueue,
    logs,
    roundCount,
    selectedScenarioId,
    availableScenarios,
  } = store;

  // Get current speaker ID and entity
  const currentSpeakerId = turnOrder[currentSpeakerIndex];
  if (!currentSpeakerId) {
    throw new Error('[fetchTurnData] No current speaker found');
  }

  const speaker = entities.find((e) => e.id === currentSpeakerId);
  if (!speaker) {
    throw new Error('[fetchTurnData] Speaker entity not found');
  }

  // Find alive targets
  const targets = findAliveTargets(entities, speaker.id);
  if (targets.length === 0) {
    // No targets - return a special response that indicates battle is over
    return {
      dialogue: `${speaker.name} 环顾四周，发现已经没有敌人了...`,
      targetId: '',
      damage: 0,
      thought: '已经没有敌人了',
      description: '环顾四周',
      judge_comment: '战斗结束',
    };
  }

  // Find scenario by ID
  const scenario = selectedScenarioId
    ? availableScenarios.find((s) => s.id === selectedScenarioId)
    : undefined;

  // Assemble BattleContext
  const context: BattleContext = {
    speaker: toLLMSpeaker(speaker),
    targets: toLLMTargets(targets),
    pendingGodCommands: godCommandQueue.map((c) => ({
      id: c.id,
      content: c.content,
    })),
    recentLogs: logs.slice(-5).map((l) => ({
      speaker: l.speaker || '',
      content: l.content,
      type: l.type,
    })),
    roundCount,
    customState: store.customState,
    worldContext: store.worldContext,
    scenario: scenario
      ? {
          name: scenario.name,
          description: scenario.description,
          environmentPrompt: scenario.environmentPrompt,
          rules_prompt: scenario.rules_prompt,
        }
      : undefined,
  };

  // Call LLM
  const response = await llmClient.generateBattleLog(context);

  // Return pure data - do NOT modify any Store state here
  return response;
}

/**
 * Get pending god command IDs for processing after data is applied
 * This is needed because we need to consume the god command AFTER the turn data is applied
 */
export function getPendingGodCommandIds(): string[] {
  const { godCommandQueue } = useBattleStore.getState();
  return godCommandQueue.map((c) => c.id);
}
