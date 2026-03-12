/**
 * Battle Engine
 * Handles turn-based battle logic with LLM integration
 * @module core/game-loop
 */
import { useBattleStore } from '../../features/battle/battleSlice';
import { llmClient } from '../llm/client';
import type { BattleContext, BattleResponse, JudgeContext } from '../llm/types';
import type { BattleEntity } from '../../features/battle/types';
import { sceneManager } from '../scenes';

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
    aggressionLevel: entity.aggressionLevel,
    hasBegged: entity.hasBegged,
    buffs: entity.buffs,  // 添加 Buff 信息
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
// Judge Context Builder
// =============================================================================

/**
 * Build Judge context from store state
 */
function buildJudgeContext(): JudgeContext {
  const store = useBattleStore.getState();
  const {
    entities,
    turnOrder,
    currentSpeakerIndex,
    godCommandQueue,
    logs,
    roundCount,
    peaceRoundCount,
    environmentalEffects,
    selectedScenarioId,
    availableScenarios,
    worldContext,
    activeModifiers,
  } = store;

  // 防御性检查：确保有有效的 speaker
  const currentSpeakerId = turnOrder[currentSpeakerIndex];
  if (!currentSpeakerId) {
    console.warn('[buildJudgeContext] No current speaker, turnOrder:', turnOrder, 'index:', currentSpeakerIndex);
    throw new Error('[buildJudgeContext] No current speaker');
  }

  const speaker = entities.find((e) => e.id === currentSpeakerId);
  if (!speaker) {
    console.warn('[buildJudgeContext] Speaker not found:', currentSpeakerId);
    throw new Error('[buildJudgeContext] Speaker not found');
  }

  const targets = findAliveTargets(entities, speaker.id);

  const scenario = selectedScenarioId
    ? availableScenarios.find((s) => s.id === selectedScenarioId)
    : undefined;

  return {
    speaker: toLLMSpeaker(speaker),
    targets: targets.map((t) => ({
      id: t.id,
      name: t.name,
      hp: t.hp,
      maxHp: t.maxHp,
      stance: t.stance,
    })),
    pendingGodCommands: godCommandQueue.map((c) => ({
      id: c.id,
      content: c.content,
      structured_params: c.structured_params,
      trigger_round: c.trigger_round,
    })),
    // 修复：给系统事件添加醒目标记，防止大模型装瞎
    recentLogs: logs.slice(-15).map((l): { speaker: string; content: string; type: 'NORMAL' | 'SYSTEM' | 'GOD_COMMAND' | 'EVENT' } => {
      if (l.type === 'EVENT' || l.type === 'SYSTEM') {
        return {
          speaker: '【系统广播】',
          content: l.content,
          type: l.type,
        };
      }
      return {
        speaker: l.speaker || '',
        content: l.content,
        type: (l.type as 'NORMAL' | 'SYSTEM' | 'GOD_COMMAND' | 'EVENT'),
      };
    }),
    roundCount,
    peaceRoundCount,
    environmentalEffects: environmentalEffects.map((e) => ({
      type: e.type,
      description: e.description,
      remainingRounds: e.remainingRounds,
    })),
    worldContext,
    activeModifiers: activeModifiers.map(m => ({
      description: m.description,
      remainingRounds: m.turns_left
    })),
    scenario: scenario
      ? {
          name: scenario.name,
          rules_prompt: scenario.rules_prompt,
        }
      : undefined,
  };
}

// =============================================================================
// Battle Context Builder
// =============================================================================

/**
 * Build BattleContext from store state WITHOUT Judge verdict
 * This allows the character to make their own decision
 */
function buildBattleContextWithoutJudge(): BattleContext {
  const store = useBattleStore.getState();
  const {
    entities,
    turnOrder,
    currentSpeakerIndex,
    godCommandQueue,
    logs,
    roundCount,
    peaceRoundCount,
    environmentalEffects,
    globalEffects,
    selectedScenarioId,
    availableScenarios,
    worldContext,
    focusedTargetId,
    activeModifiers,
  } = store;

  const currentSpeakerId = turnOrder[currentSpeakerIndex];
  if (!currentSpeakerId) {
    throw new Error('[buildBattleContextWithoutJudge] No current speaker');
  }

  const speaker = entities.find((e) => e.id === currentSpeakerId);
  if (!speaker) {
    throw new Error('[buildBattleContextWithoutJudge] Speaker not found');
  }

  const targets = findAliveTargets(entities, speaker.id);

  // 【重构2：三阶行为树动态注入 - 基于性格抉择】
  // 计算当前角色的血量比例
  const currentHpPercent = speaker.hp / speaker.maxHp;
  let systemScream = "";

  // 优先阶级 1：被集火者（focusedTargetId === speaker.id）
  // 移除强制 stance 限制，让角色基于性格自由发挥
  if (focusedTargetId === speaker.id) {
    systemScream = `
🚨🚨🚨 【最高级强制状态】 🚨🚨🚨
你刚收到了金主的高能电池，本回合拥有极高减伤（超频护盾）！
请极其嚣张地嘲讽所有人并猛烈反击！绝对不要防守或乞讨！
`;
  }
  // 优先阶级 2：残血濒危（独立判断，不受集火影响）
  else if (currentHpPercent <= 0.3) {
    const hasBegged = speaker.hasBegged ?? false;
    systemScream = `
🩸🩸🩸 【生命濒危与行动抉择警告】 🩸🩸🩸
你的 HP 已不足 ${Math.floor(currentHpPercent * 100)}%！请严格根据你的【角色性格】选择以下行动路线，注意你的 stance 选择将直接决定物理规则：

路线 A（投降乞讨/苟活）：选择 stance: "defend" 或 "hide"。警告：选择此项本回合伤害为0，但你将获得免死金牌级别的极高减伤！如果你不想死，就必须放下尊严向 Zog 大人痛哭流涕地乞讨血瓶（hasBegged 将锁定为 true）。除非你是设定上的绝对硬汉，否则强烈建议选择此项保命！

路线 B（决死反击）：选择 stance: "attack"。只要你不想造成 0 伤害（即使是防御性反击、扫尾驱赶），你也必须选择 "attack"！请发起背水一战的猛烈反扑，在台词和动作中展现你宁死不屈的硬汉/疯子本色！

${hasBegged ? '【你已经乞讨过了，不能再乞讨！必须选择路线 B 决死反击！】' : ''}
`;
  }
  // 优先阶级 3：有集火目标时的普通角斗士
  else if (focusedTargetId) {
    const targetName = entities.find(e => e.id === focusedTargetId)?.name;
    systemScream = `
🎯🎯🎯 【嫉妒集火指令】 🎯🎯🎯
${targetName} 拥有超频护盾，你极其嫉妒他！本回合你的 targetId 必须指向他并全力攻击！
`;
  }

  const scenario = selectedScenarioId
    ? availableScenarios.find((s) => s.id === selectedScenarioId)
    : undefined;

  // 注意：集火广播现在由 battleSlice 的 nextTurn 统一管理（阶段 B：状态生效时）
  // 不再在这里重复添加，避免广播重复
  let baseLogs = logs.slice(-15);

  return {
    speaker: toLLMSpeaker(speaker),
    targets: toLLMTargets(targets),
    pendingGodCommands: godCommandQueue.map((c) => ({
      id: c.id,
      content: c.content,
      structured_params: c.structured_params,
      trigger_round: c.trigger_round,
    })),
    // 修复：给系统事件添加醒目标记，防止大模型装蒜
    recentLogs: baseLogs.map((l): { speaker: string; content: string; type: 'NORMAL' | 'SYSTEM' | 'GOD_COMMAND' | 'EVENT' } => {
      if (l.type === 'EVENT' || l.type === 'SYSTEM') {
        return {
          speaker: '【系统广播】',
          content: l.content,
          type: l.type,
        };
      }
      return {
        speaker: l.speaker || '',
        content: l.content,
        type: (l.type as 'NORMAL' | 'SYSTEM' | 'GOD_COMMAND' | 'EVENT'),
      };
    }),
    roundCount,
    peaceRoundCount,
    customState: store.customState,
    worldContext,
    environmentalEffects: environmentalEffects.map((e) => ({
      type: e.type,
      description: e.description,
      remainingRounds: e.remainingRounds,
    })),
    globalEffects: globalEffects.map((e) => ({
      description: e.description,
      remainingRounds: e.remainingRounds,
    })),
    activeModifiers: activeModifiers.map((m) => ({
      description: m.description,
      remainingRounds: m.turns_left,
    })),
    scenario: scenario
      ? {
          name: scenario.name,
          description: scenario.description,
          environmentPrompt: scenario.environmentPrompt,
          rules_prompt: scenario.rules_prompt,
        }
      : undefined,
    // Focus fire system
    focusedTargetId: focusedTargetId || undefined,
    focusedTargetName: focusedTargetId
      ? entities.find(e => e.id === focusedTargetId)?.name
      : undefined,
    // 【重构2】三阶行为树动态注入
    systemScream: systemScream || undefined,
    // No judgeVerdict - let character decide freely
  };
}

// =============================================================================
// Main Turn Data Fetcher (Separated: Judge + Character)
// =============================================================================

/**
 * Fetch turn data from LLM with separated Judge + Character calls
 *
 * Step 1: Call Character Agent first (make their own decision)
 * Step 2: Call Judge Agent to evaluate the action
 *
 * @returns Promise<BattleResponse> - 纯数据对象，不修改任何 State
 */
export async function fetchTurnData(): Promise<BattleResponse> {
  const store = useBattleStore.getState();
  const { entities, turnOrder, currentSpeakerIndex, currentChannel } = store;

  // Get current scene strategy
  const currentScene = sceneManager.getScene(currentChannel || 'island_survival');
  console.log(`[BattleEngine] Using scene: ${currentScene.sceneName}`);

  // Get current speaker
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
      description: '环顾四周，确认战斗结束',
    };
  }

  // Step 1: Call Character Agent FIRST (without judge verdict)
  // This lets the character decide its own action based on the situation
  // Role now only outputs: dialogue, action, thought, description, targetId
  // Role does NOT output: damage, effect, judge_comment (these are for Judge only)

  // 封装休眠函数 - 避免触发并发限制
  const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

  console.log('[BattleEngine] Step 1: Calling Character Agent...');
  const battleContext = buildBattleContextWithoutJudge();

  // Use scene-specific character prompt
  const characterPrompt = currentScene.buildCharacterPrompt(battleContext);

  // 呼吸延迟：让引擎休息 1.5 秒后再请求 AI
  await sleep(1500);
  const characterResponse = await llmClient.generateBattleLog(battleContext, {}, characterPrompt);
  console.log('[BattleEngine] Character response:', characterResponse);

  // Step 2: Call Judge Agent to evaluate the action
  // Pass the character's actual action so Judge can evaluate properly
  console.log('[BattleEngine] Step 2: Calling Judge Agent...');
  const judgeContext = buildJudgeContext();

  // Use scene-specific judge prompt
  const judgePrompt = currentScene.buildJudgePrompt({
    ...judgeContext,
    currentAction: {
      dialogue: characterResponse.dialogue,
      action: characterResponse.action || '',
      targetId: characterResponse.targetId,
      description: characterResponse.description || '',
      stance: characterResponse.stance,
    },
  });

  // 呼吸延迟：让引擎休息 1 秒后再请求裁判
  await sleep(1000);
  const judgeVerdict = await llmClient.generateJudgeVerdict(judgeContext, {
    dialogue: characterResponse.dialogue,
    action: characterResponse.action || '',
    targetId: characterResponse.targetId,
    description: characterResponse.description || '',
    stance: characterResponse.stance,
  }, judgePrompt);
  console.log('[BattleEngine] Judge verdict:', judgeVerdict);

  // ==========================================
  // Use scene-specific rules engine for damage calculation
  // ==========================================
  const actionData = {
    ...characterResponse,
    judgeVerdict,
  };

  const ruleResult = currentScene.executeRules(speaker, actionData, entities);
  console.log('[BattleEngine] Scene rules result:', ruleResult);

  // Use the damage and target from scene rules
  const finalDamage = ruleResult.finalDamage;
  const finalTargetId = ruleResult.finalTargetId;

  // 6. 将计算出的真实伤害覆盖回对象中，保证后续 UI 和 Store 扣血逻辑正常运转
  // 更新 targetId 为最终目标（可能因 TAUNT 而改变）
  judgeVerdict.targetId = finalTargetId;
  judgeVerdict.damage = finalDamage;
  console.log(`[BattleEngine] Scene-Based Damage: ${finalDamage} (target: ${finalTargetId})`);

  // Attach judge verdict to response for display
  return {
    ...characterResponse,
    targetId: finalTargetId,  // 确保返回正确目标
    judgeVerdict,
  };
}

/**
 * Get pending god command IDs for processing after data is applied
 * This is needed because we need to consume the god command AFTER the turn data is applied
 */
export function getPendingGodCommandIds(): string[] {
  const { godCommandQueue } = useBattleStore.getState();
  return godCommandQueue.map((c) => c.id);
}
