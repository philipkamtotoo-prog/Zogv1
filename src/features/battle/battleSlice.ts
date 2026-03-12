/**
 * Battle State Management (Slice)
 * Zustand slice for managing battle state and actions
 * @module features/battle
 */
import { create } from 'zustand';
import type {
  BattlePhase,
  BattleStatus,
  BattleEntity,
  BattleLog,
  GodCommand,
  BattleScenario,
  BattleMutation,
  ClarificationQuestion,
  EnvironmentalEffect,
  EnvironmentalCrisis,
  GlobalEffect,
  ActiveModifier,
  PeriodicBriefing,
  FinalReport,
  ActionItem,
} from './types';
import type { BattleResponse, JudgeVerdict } from '../../core/llm/types';
import { GAME_CONFIG, SHOP_ITEMS, STATIC_ACTORS, ACTOR_SLUG_MAP } from '../../core/constants';
import { MOCK_SCENARIOS, MOCK_MUTATIONS } from './mockData';
import { fireAndForgetReporter, generateFinalReport } from '../../core/game-loop/reporter';
import { useGameStore } from '../../stores';
import { useMetaStore } from '../meta/metaSlice';

// =============================================================================
// Constants
// =============================================================================

const MAX_LOGS = 100; // Limit logs per battle to prevent Token explosion

// Salary Constants (片酬配置)
const SALARY_BASE_RANK = [40, 20, 10, 0, 0]; // 排名对应底薪: 1st, 2nd, 3rd, 4th, 5th
const SALARY_MVP_BONUS = 20; // MVP 额外奖励
const SALARY_ZERO_CONTRIBUTION_PENALTY = 10; // 摸鱼惩罚

// =============================================================================
// Types
// =============================================================================

interface BattleSliceState {
  // Phase management
  phase: BattlePhase;
  // Action Queue System (v4.0)
  actionQueue: ActionItem[];
  playMode: 'AUTO' | 'MANUAL';
  isFetchingLLM: boolean;
  isWaitingForClick: boolean;  // 手动模式专属锁
  // Battle runtime status (精细化状态机)
  battleStatus: BattleStatus;
  // 记忆体：进入上帝干预前的状态（用于预审结束后恢复）
  previousBattleStatus: BattleStatus | null;

  roundCount: number;

  // Peace round counter for environmental crisis
  peaceRoundCount: number;

  // Focus fire system (集火系统)
  focusedTargetId: string | null;       // 当前回合的集火目标
  pendingFocusTargetId: string | null;  // 下一回合生效的集火目标

  // Current judge verdict (for display)
  currentJudgeVerdict: JudgeVerdict | null;

  // Entities
  entities: BattleEntity[];

  // Logs and commands
  logs: BattleLog[];
  godCommandQueue: GodCommand[];

  // Selection state
  availableScenarios: BattleScenario[];
  availableMutations: BattleMutation[];
  selectedScenarioId: string | null;
  activeMutationIds: string[];
  betTargetId: string | null;
  betAmount: number;

  // Turn management
  turnOrder: string[];
  currentSpeakerIndex: number;
  currentSpeakerId: string | null; // Derived: turnOrder[currentSpeakerIndex]
  isGenerating: boolean;

  // Environmental effects (global state)
  environmentalEffects: Array<{
    id: string;
    type: string;
    description: string;
    remainingRounds: number | 'infinite';
    createdAt: number;
  }>;

  // Global effects from god commands (e.g., "everyone is itchy")
  globalEffects: Array<{
    id: string;
    description: string;
    remainingRounds: number | 'infinite';
    createdAt: number;
  }>;

  // Active modifiers with lifecycle (v3.0 - replaces globalEffects for new commands)
  activeModifiers: ActiveModifier[];

  // Scenario-specific state (for rules engine)
  customState: Record<string, unknown>;

  // World context for LLM (scenario rules and environment)
  worldContext: string;

  // Current channel/scene for the battle
  currentChannel: 'tiktok_battle' | 'island_survival' | 'casino_night';

  // Intent Clarification State
  isClarifying: boolean;
  currentClarification: {
    commandId: string;
    // v3.0: simplified mode - frontend generates options based on clarify_type
    clarify_type?: 'TARGET' | 'DURATION' | 'INTENSITY' | null;
    // Legacy: simplified mode - missing_info (for backward compatibility)
    missing_info?: 'TARGET' | 'DURATION' | 'NONE';
    // Legacy: LLM-generated questions (deprecated)
    questions?: ClarificationQuestion[];
    currentQuestionIndex: number;
    selectedAnswers: Record<string, string>;
    timeout: number;
  } | null;

  // Reporter State (战中/战后简报)
  periodicBriefings: PeriodicBriefing[];
  finalReport: FinalReport | null;
  isGeneratingBriefing: boolean;
  isGeneratingFinalReport: boolean;

  // Settlement Report (资金流水)
  settlementReport: {
    baseReward: number;
    betResult: { win: boolean; payout: number };
    totalGold: number;
  } | null;

  // Salary Report (片酬结算)
  salaryReport: Record<string, {
    base: number;
    bonus: number;
    penalty: number;
    total: number;
    isMVP: boolean;
  }> | null;

  // Optimistic UI for God Commands
  isAnalyzingGodCommand: boolean;
  tempAnalysisLogId: string | null;
}

interface BattleSlice extends BattleSliceState {
  // Phase transitions
  setPhase: (phase: BattlePhase) => void;
  startDrafting: () => void;
  startSetup: () => void;
  startFighting: () => void;
  startSettlement: () => void;

  // Entity management
  setEntities: (entities: BattleEntity[]) => void;
  updateEntity: (id: string, updates: Partial<BattleEntity>) => void;
  damageEntity: (id: string, amount: number) => void;
  applyBuff: (entityId: string, buff: BattleEntity['buffs'][0]) => void;
  tickBuffs: () => void;

  // Scenario & Effects
  setGlobalEffects: (effects: GlobalEffect[]) => void;
  setCustomState: (state: Record<string, unknown>) => void;
  setCurrentChannel: (channel: 'tiktok_battle' | 'island_survival' | 'casino_night') => void;

  // Economy: Healing (空投医疗包)
  healEntity: (entityId: string, amount: number) => boolean;
  useInventoryItem: (itemId: string, targetId: string) => boolean;

  // Log management
  addLog: (log: Omit<BattleLog, 'id' | 'timestamp'>) => void;
  clearLogs: () => void;

  // God command (user intervention)
  addGodCommand: (content: string) => void;
  consumeGodCommand: (id: string) => void;
  clearGodCommands: () => void;

  // Optimistic UI for God Commands
  setAnalyzingGodCommand: (analyzing: boolean) => void;
  setTempAnalysisLogId: (logId: string | null) => void;

  // Action Queue System (v4.0)
  enqueueActions: (actions: ActionItem[]) => void;
  dequeueAction: () => ActionItem | undefined;
  clearQueue: () => void;
  setPlayMode: (mode: 'AUTO' | 'MANUAL') => void;
  setIsFetchingLLM: (isFetching: boolean) => void;
  setIsWaitingForClick: (waiting: boolean) => void;

  // Intent Clarification
  startClarification: (commandId: string, clarifyType?: 'TARGET' | 'DURATION' | 'INTENSITY' | null, questions?: ClarificationQuestion[]) => void;
  submitClarificationAnswer: (questionId: string, optionId: string) => void;
  nextClarificationQuestion: () => void;
  completeClarification: () => void;
  cancelClarification: (reason?: 'timeout' | 'cancel') => void;
  // NEW: Direct target selection (for clarify_type === 'TARGET')
  selectTargetAndComplete: (targetId: string, targetName: string) => void;
  // NEW: Duration selection (for clarify_type === 'DURATION')
  selectDurationAndComplete: (duration: number | 'permanent', durationText: string) => void;
  // NEW: Intensity selection (for clarify_type === 'INTENSITY')
  selectIntensityAndComplete: (value: string, label: string, turns: number) => void;

  // Active modifiers lifecycle (v3.0)
  injectModifier: (description: string, turns: number) => void;
  tickModifiers: () => void;

  // Turn management
  nextTurn: () => void;
  applyTurnResult: (response: BattleResponse) => void;
  setTurnOrder: (order: string[]) => void;
  setWorldContext: (context: string) => void;

  // Selection
  selectScenario: (id: string) => void;
  toggleMutation: (id: string) => void;
  placeBet: (entityId: string, amount: number) => void;

  // Battle control
  setGenerating: (generating: boolean) => void;
  pauseBattle: () => void;
  resumeBattle: () => void;
  togglePause: () => void;

  // Battle status management
  setBattleStatus: (status: BattleStatus) => void;

  // Peace round management
  incrementPeaceRound: () => void;
  resetPeaceRound: () => void;

  // Judge verdict
  setCurrentJudgeVerdict: (verdict: JudgeVerdict | null) => void;

  // Environmental effects
  addEnvironmentalEffect: (effect: Omit<EnvironmentalEffect, 'id' | 'createdAt'>) => void;
  updateEnvironmentalEffects: () => void;
  checkAndTriggerCrisis: () => EnvironmentalCrisis | null;

  resetBattle: () => void;
}

// =============================================================================
// Initial State
// =============================================================================

const initialState: BattleSliceState = {

  phase: 'DRAFTING',

  // Action Queue System (v4.0)
  actionQueue: [],
  playMode: 'AUTO',
  isFetchingLLM: false,
  isWaitingForClick: false,
  battleStatus: 'IDLE',
  previousBattleStatus: null,
  roundCount: 0,
  peaceRoundCount: 0,
  focusedTargetId: null,
  pendingFocusTargetId: null,
  currentJudgeVerdict: null,
  entities: [],
  logs: [],
  godCommandQueue: [],
  availableScenarios: MOCK_SCENARIOS,
  availableMutations: MOCK_MUTATIONS,
  selectedScenarioId: null,
  activeMutationIds: [],
  betTargetId: null,
  betAmount: 0,
  turnOrder: [],
  currentSpeakerIndex: 0,
  currentSpeakerId: null,
  isGenerating: false,
  environmentalEffects: [],
  globalEffects: [],
  activeModifiers: [],
  customState: {},
  worldContext: 'Doda星球斗兽场正在进行激烈的战斗...',
  currentChannel: 'island_survival',
  isClarifying: false,
  currentClarification: null,
  // Reporter State
  periodicBriefings: [],
  finalReport: null,
  isGeneratingBriefing: false,
  isGeneratingFinalReport: false,
  // Settlement Report
  settlementReport: null,

  // Salary Report
  salaryReport: null,

  // Optimistic UI for God Commands
  isAnalyzingGodCommand: false,
  tempAnalysisLogId: null,

};

// =============================================================================
// Slice Implementation
// =============================================================================

export const useBattleStore = create<BattleSlice>()((set, get) => ({
  ...initialState,

  // ---------------------------------------------------------------------------
  // Phase Transitions
  // ---------------------------------------------------------------------------

  setPhase: (phase) => set({ phase }),

  startDrafting: () => {
    // 从 STATIC_ACTORS 创建战斗实体
    // 必须使用 Object.entries 获取原始 key 作为 ID
    const entities = Object.entries(STATIC_ACTORS).map(([key, staticActor]) => ({
      id: key, // 直接使用 STATIC_ACTORS 的 key: entity_1, entity_2, etc.
      name: staticActor.name,
      avatar: staticActor.avatar,
      personality: staticActor.desc,
      speakingStyle: staticActor.battleStyle,
      hp: staticActor.baseHp,
      maxHp: staticActor.baseHp,
      atk: staticActor.baseAtk,
      luck: 50,
      obedience: 50,
      isAlive: true,
      buffs: [],
      stats: { damageDealt: 0, damageTaken: 0, healingReceived: 0 },
    }));
    set({
      ...initialState,
      phase: 'DRAFTING',
      entities,
      logs: [],
      godCommandQueue: [],
      roundCount: 0,
    });
  },

  startSetup: () => set({ phase: 'SETUP' }),

  startFighting: () => {
    const { entities, selectedScenarioId, availableScenarios } = get();

    // Get initial custom state from selected scenario
    const selectedScenario = selectedScenarioId
      ? availableScenarios.find((s) => s.id === selectedScenarioId)
      : null;
    const initialCustomState = selectedScenario?.initial_state || {};

    // Fisher-Yates shuffle - randomize ONCE, then keep fixed order
    const shuffled = [...entities].filter((e) => e.isAlive);
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    const turnOrder = shuffled.map((e) => e.id);

    const initialLog: Omit<BattleLog, 'id' | 'timestamp'> = {
      content: `战斗开始！场景：${selectedScenario?.name || '默认'}`,
      type: 'SYSTEM',
    };

    // =============================================================================
    // 鲶鱼效应 (The Troublemaker Guarantee)
    // 强制随机选择至少一个角色设置为 MANIAC（疯狗模式）
    // 确保战斗不会和平发育
    // =============================================================================
    let worldContext = selectedScenario?.rules_prompt || 'Doda星球斗兽场正在进行激烈的战斗...';

    if (entities.length > 0) {
      // 随机选择一个角色设为 MANIAC
      const maniacIndex = Math.floor(Math.random() * entities.length);
      const maniacEntity = entities[maniacIndex];

      // 修改实体的好战程度
      entities[maniacIndex] = {
        ...maniacEntity,
        aggressionLevel: 'MANIAC',
      };

      // 强制追加 MANIAC 规则到世界上下文
      worldContext = worldContext + `\n\n【绝对规则 - 鲶鱼效应】: ${maniacEntity.name} 处于极度狂躁状态，必须主动挑事，绝不和平发育！它会用最挑衅的语言攻击任何目标！`;

      // 添加系统日志通知玩家
      initialLog.content = `战斗开始！场景：${selectedScenario?.name || '默认'}\n🐟 鲶鱼效应激活：${maniacEntity.name} 进入疯狗模式！`;
    }

    // 重置所有实体的 stats（避免跨局数据污染MVP评选）
    const entitiesWithResetStats = entities.map(e => ({
      ...e,
      stats: { damageDealt: 0, damageTaken: 0, healingReceived: 0 },
    }));

    set({
      phase: 'FIGHTING',
      battleStatus: 'COMBAT_RUNNING',
      roundCount: 1,
      peaceRoundCount: 0,
      currentJudgeVerdict: null,
      turnOrder,
      currentSpeakerIndex: 0,
      currentSpeakerId: turnOrder[0] || null,
      customState: initialCustomState,
      environmentalEffects: [],
      worldContext,
      entities: entitiesWithResetStats, // 重置 stats 后设置 entities
      logs: [
        {
          ...initialLog,
          id: crypto.randomUUID(),
          timestamp: Date.now(),
        },
      ],
    });

    // 触发战斗开始事件，启动自驱动队列
    setTimeout(() => {
      window.dispatchEvent(new CustomEvent('battle:start'));
    }, 100);
  },

  startSettlement: () => {
    const { entities, betTargetId, betAmount, addLog } = get();

    // 1. 基础完赛低保
    useGameStore.getState().addGold(GAME_CONFIG.SETTLEMENT_BASE_REWARD);
    addLog({
      content: `💰 战斗结束，获得完赛低保 ${GAME_CONFIG.SETTLEMENT_BASE_REWARD} G`,
      type: 'SYSTEM',
    });

    // 2. 片酬计算 (Salary Calculation)
    // 2.1 计算贡献值 = 伤害 + 治疗量
    const entitiesWithContribution = entities.map(e => ({
      ...e,
      contribution: e.stats.damageDealt + (e.stats.healingReceived || 0),
    }));

    // 2.2 按 HP 排序确定排名（存活优先，血量次之）
    const sortedByRank = [...entitiesWithContribution].sort((a, b) => {
      if (a.isAlive !== b.isAlive) return b.isAlive ? 1 : -1;
      return b.hp - a.hp;
    });

    // 2.3 计算 MVP（贡献最高）
    let mvpId = '';
    let maxContribution = -1;
    entitiesWithContribution.forEach(e => {
      if (e.contribution > maxContribution) {
        maxContribution = e.contribution;
        mvpId = e.id;
      }
    });
    const mvp = entities.find(e => e.id === mvpId);

    // 2.4 生成 salaryReport
    const salaryReport: Record<string, { base: number; bonus: number; penalty: number; total: number; isMVP: boolean }> = {};
    const metaStore = useMetaStore.getState();

    sortedByRank.forEach((e, index) => {
      const isMVP = e.id === mvpId;
      const hasZeroContribution = e.contribution === 0 && e.isAlive;

      // 底薪
      const base = SALARY_BASE_RANK[index] || 0;
      // MVP 奖励
      const bonus = isMVP ? SALARY_MVP_BONUS : 0;
      // 摸鱼惩罚
      const penalty = hasZeroContribution ? -SALARY_ZERO_CONTRIBUTION_PENALTY : 0;
      // 合计
      const total = base + bonus + penalty;

      salaryReport[e.id] = { base, bonus, penalty, total, isMVP };

      // 真实发放片酬
      if (total !== 0) {
        // 使用 ACTOR_SLUG_MAP 确保传入真实 ID（处理 LLM 返回的名字或伪 ID）
        const realId = ACTOR_SLUG_MAP[e.id.toLowerCase()] || e.id;
        if (STATIC_ACTORS[realId]) {
          metaStore.addSalary(realId, total);
        } else {
          console.error(`[结算异常] 无法找到演员 ${e.id} 的真实身份，已跳过发薪。`);
        }
        addLog({
          content: total > 0
            ? `💵 ${e.name} 获得片酬 ${total > 0 ? '+' : ''}${total} S${isMVP ? ' (MVP奖励)' : ''}`
            : `⛓️ ${e.name} 摸鱼惩罚 ${total} S`,
          type: 'SYSTEM',
        });
      }
    });

    // 3. 押注结算（平局庄家通吃）
    let betResult = { win: false, payout: 0 };
    if (betTargetId && betAmount > 0) {
      // 只有真正的唯一存活者才能触发 payout
      const winner = entities.find(e => e.isAlive);
      if (winner && winner.id === betTargetId) {
        const payout = betAmount * GAME_CONFIG.BETTING_ODDS;
        useGameStore.getState().addGold(payout);
        betResult = { win: true, payout };
        addLog({
          content: `🎰 押注成功！${winner.name} 获胜，获得 ${payout} G (本金 ${betAmount} × ${GAME_CONFIG.BETTING_ODDS})`,
          type: 'SYSTEM',
        });
      } else {
        addLog({
          content: `🎰 押注失败！${winner ? winner.name : '无存活者'} 获胜`,
          type: 'SYSTEM',
        });
      }
    }

    // 5. 记录资金流水报告
    const settlementReport = {
      baseReward: GAME_CONFIG.SETTLEMENT_BASE_REWARD,
      betResult,
      totalGold: useGameStore.getState().gold,
    };

    // 6. 清空押注
    get().placeBet('', 0);

    // 7. 设置状态
    set({
      phase: 'SETTLEMENT',
      battleStatus: 'IDLE',
      settlementReport,
      salaryReport,
    });

    // 8. 显示 MVP（已在片酬计算中显示片酬信息）
    // 额外显示贡献值详情
    if (mvp) {
      const contribution = mvp.stats.damageDealt + (mvp.stats.healingReceived || 0);
      addLog({
        content: `🏆 MVP: ${mvp.name} (贡献: ${contribution})`,
        type: 'SYSTEM',
      });
    }

    // 强制刷新 UI，确保组件重新渲染
    setTimeout(() => {
      set({ phase: 'SETTLEMENT' });
    }, 0);

    // 触发战后小结 (fire-and-forget)
    console.log('[Battle] Triggering final report');
    generateFinalReport();
  },

  // ---------------------------------------------------------------------------
  // Entity Management
  // ---------------------------------------------------------------------------

  setEntities: (entities) => set({ entities }),

  setGlobalEffects: (effects) => set({ globalEffects: effects }),

  setCustomState: (state) => set({ customState: state }),

  setCurrentChannel: (channel) => set({ currentChannel: channel }),

  updateEntity: (id, updates) =>
    set((state) => ({
      entities: state.entities.map((e) =>
        e.id === id ? { ...e, ...updates } : e
      ),
    })),

  /**
   * Apply damage to an entity
   * @param id - Entity ID
   * @param amount - Damage amount
   */
  damageEntity: (id, amount) => {
    const attackerId = get().currentSpeakerId;

    set((state) => ({
      entities: state.entities.map((e) => {
        // 1. 如果是受害者，增加承伤，扣除血量
        if (e.id === id) {
          const newHp = Math.max(0, e.hp - amount);
          // 如果刚好受害者也是攻击者（自残），要同时更新 damageDealt
          const damageDealtAdd = (id === attackerId) ? amount : 0;
          return {
            ...e,
            hp: newHp,
            isAlive: newHp > 0,
            stats: {
              ...e.stats,
              damageTaken: e.stats.damageTaken + amount,
              damageDealt: e.stats.damageDealt + damageDealtAdd,
            },
          };
        }
        // 2. 如果是攻击者（且不是自残），增加造成伤害
        if (e.id === attackerId) {
          return {
            ...e,
            stats: { ...e.stats, damageDealt: e.stats.damageDealt + amount },
          };
        }
        // 3. 其他吃瓜群众保持不变
        return e;
      }),
    }));
  },

  applyBuff: (entityId, buff) =>
    set((state) => ({
      entities: state.entities.map((e) => {
        if (e.id !== entityId) return e;
        const existingBuffs = e.buffs || [];
        const existingIndex = existingBuffs.findIndex(b => b.type === buff.type);
        if (existingIndex >= 0) {
          // 存在同类 Buff，刷新持续时间
          const newBuffs = [...existingBuffs];
          newBuffs[existingIndex] = { ...buff };
          return { ...e, buffs: newBuffs };
        } else {
          // 不存在，新增 Buff
          return { ...e, buffs: [...existingBuffs, buff] };
        }
      }),
    })),

  // Tick all buffs - reduce duration by 1 and remove expired buffs
  tickBuffs: () =>
    set((state) => ({
      entities: state.entities.map((e) => {
        const buffs = e.buffs || [];
        if (buffs.length === 0) return e;
        // All buffs duration - 1, filter out expired
        const tickedBuffs = buffs
          .map(b => ({ ...b, duration: b.duration - 1 }))
          .filter(b => b.duration > 0);
        return { ...e, buffs: tickedBuffs };
      }),
    })),

  // ---------------------------------------------------------------------------
  // Economy: Healing (空投医疗包)
  // ---------------------------------------------------------------------------

  /**
   * Heal an entity by amount
   * @param entityId - Entity ID
   * @param amount - Heal amount
   * @returns true if healing was successful
   */
  healEntity: (entityId, amount) => {
    const { entities, addLog } = get();
    const entity = entities.find(e => e.id === entityId);

    // 防御性检查：实体不存在或已死亡
    if (!entity || !entity.isAlive) return false;

    // 计算实际恢复量（不超过最大HP）
    const actualHealed = Math.min(amount, entity.maxHp - entity.hp);
    if (actualHealed <= 0) return false; // 已满血

    // 更新实体
    set((state) => ({
      entities: state.entities.map(e =>
        e.id === entityId
          ? {
              ...e,
              hp: Math.min(e.maxHp, e.hp + amount),
              stats: {
                ...e.stats,
                healingReceived: e.stats.healingReceived + actualHealed,
              },
            }
          : e
      ),
    }));

    // 添加系统日志
    addLog({
      content: `💊 Zog 为 [${entity.name}] 投放了天降医疗包，恢复 ${actualHealed} 点生命值！`,
      type: 'SYSTEM',
    });

    return true;
  },

  /**
   * Use inventory item on target entity (通用库存道具使用方法)
   * 优先使用库存，库存不足时不自动购买
   * @param itemId - 物品ID
   * @param targetId - 目标实体ID
   * @returns true if use was successful
   */
  useInventoryItem: (itemId: string, targetId: string) => {
    const { entities, healEntity, addLog } = get();
    const item = SHOP_ITEMS[itemId];
    if (!item) return false;

    // 1. 检查库存
    const inventory = useGameStore.getState().inventory;
    if (!inventory[itemId] || inventory[itemId] <= 0) return false;

    // 2. 检查目标状态（集火道具不需要检查血量）
    const entity = entities.find(e => e.id === targetId);
    const isFocusItem = item.focusTarget === true;
    if (!entity || !entity.isAlive) return false;
    if (!isFocusItem && entity.hp >= entity.maxHp) return false;

    // 3. 消耗库存
    useGameStore.getState().consumeItem(itemId);

    // 4. 应用道具效果 (解耦并串行执行，不允许过早return)
    let effectApplied = false;

    // 效果 A：加血逻辑 (执行但不return)
    if (item.healAmount) {
      const healed = healEntity(targetId, item.healAmount);
      if (healed) effectApplied = true;
    }

    // 效果 B：集火标记逻辑 (动态读取配置，不写死 itemId)
    // 重构：拆分为阶段 A - 状态施加时的广播
    if (item.focusTarget) {
      set({ pendingFocusTargetId: targetId });
      // 阶段 A：状态施加时的广播 - 神明操作风格
      addLog({
        content: `🔋 [神明操作] 伟大的 Zog 向 ${entity.name} 投掷了高能电池！目标充能完毕，被打上【集火印记】，下回合即将遭祸！`,
        type: 'EVENT',
        speaker: 'SYSTEM'
      });
      effectApplied = true;
    }

    // 5. 只有当至少一个效果成功应用时，才返回 true
    if (effectApplied) {
      return true;
    }

    return false;
  },

  // ---------------------------------------------------------------------------
  // Log Management
  // ---------------------------------------------------------------------------

  /**
   * Add a new log entry
   * @param log - Log data without id and timestamp
   */
  addLog: (log) =>
    set((state) => {
      const newLog = { ...log, id: crypto.randomUUID(), timestamp: Date.now() };
      let newLogs = [...state.logs, newLog];
      // Limit logs to prevent memory issues
      if (newLogs.length > MAX_LOGS) {
        newLogs = newLogs.slice(newLogs.length - MAX_LOGS);
      }
      return { logs: newLogs };
    }),

  clearLogs: () => set({ logs: [] }),

  // ---------------------------------------------------------------------------
  // God Command (User Intervention)
  // ---------------------------------------------------------------------------

  /**
   * Add a god command to the queue
   * Immediately shows in log as "sent", keeps in queue for Game Loop to consume
   * @param content - The user's intervention prompt
   */
  addGodCommand: (content) => {
    const { roundCount } = get();

    const command: GodCommand = {
      id: crypto.randomUUID(),
      content,
      timestamp: Date.now(),
      status: 'PENDING',
    };

    // Immediately show as sent in log
    get().addLog({
      content: `⚡️ 指令已发送: "${content}"`,
      type: 'GOD_COMMAND',
    });

    // Update worldContext (god command has highest priority)
    set((state) => ({
      godCommandQueue: [...state.godCommandQueue, command],
      worldContext: (state.worldContext || '') + `\n[Round ${roundCount} God Command]: ${content}`,
    }));
  },

  /**
   * Consume a god command after Game Loop has sent it to AI
   * Only removes the command when explicitly called by external Game Loop
   * @param id - The command ID to consume
   */
  consumeGodCommand: (id) => {
    const { godCommandQueue, addLog } = get();
    const command = godCommandQueue.find((c) => c.id === id);

    if (!command) return;

    // Log the god command effect
    addLog({
      content: `✨ 上帝降临: ${command.content}`,
      type: 'EVENT',
    });

    // Remove consumed command from queue
    set((state) => ({
      godCommandQueue: state.godCommandQueue.filter((c) => c.id !== id),
    }));
  },

  clearGodCommands: () => set({ godCommandQueue: [] }),

  // ---------------------------------------------------------------------------
  // Optimistic UI for God Commands
  // ---------------------------------------------------------------------------

  setAnalyzingGodCommand: (analyzing: boolean) => set({ isAnalyzingGodCommand: analyzing }),

  setTempAnalysisLogId: (logId: string | null) => set({ tempAnalysisLogId: logId }),

  // ---------------------------------------------------------------------------
  // Action Queue System (v4.0)
  // ---------------------------------------------------------------------------

  enqueueActions: (actions) => set((state) => ({
    actionQueue: [...state.actionQueue, ...actions]
  })),

  dequeueAction: () => {
    let action: ActionItem | undefined;
    set((state) => {
      if (state.actionQueue.length === 0) return {};
      action = state.actionQueue[0];
      return { actionQueue: state.actionQueue.slice(1) };
    });
    return action;
  },

  clearQueue: () => set({ actionQueue: [] }),

  setPlayMode: (mode) => set({ playMode: mode }),

  setIsFetchingLLM: (isFetching) => set({ isFetchingLLM: isFetching }),

  setIsWaitingForClick: (waiting) => set({ isWaitingForClick: waiting }),

  // ---------------------------------------------------------------------------
  // Intent Clarification
  // ---------------------------------------------------------------------------

  /**
   * Start intent clarification process
   * v3.0: Now accepts clarify_type for simplified frontend-generated options
   */
  startClarification: (commandId, clarifyType, questions) => {
    set({
      isClarifying: true,
      currentClarification: {
        commandId,
        clarify_type: clarifyType,
        missing_info: undefined, // Legacy
        questions,
        currentQuestionIndex: 0,
        selectedAnswers: {},
        timeout: Date.now() + 15000, // 15 seconds timeout
      },
    });
  },

  /**
   * Direct target selection - for missing_info === 'TARGET'
   * Frontend generates options from entities list
   */
  selectTargetAndComplete: (_targetId, targetName) => {
    const { currentClarification, godCommandQueue, roundCount, addLog } = get();
    if (!currentClarification) return;

    const { commandId } = currentClarification;

    // Log the selection
    addLog({
      content: `选择了目标: ${targetName}`,
      type: 'GOD_COMMAND',
    });

    // Update the god command with the selected target
    const commandIndex = godCommandQueue.findIndex(c => c.id === commandId);

    // 读取记忆体
    const prevStatus = get().previousBattleStatus;

    if (commandIndex !== -1) {
      const updatedQueue = [...godCommandQueue];
      updatedQueue[commandIndex] = {
        ...updatedQueue[commandIndex],
        status: 'CONFIRMED',
        trigger_round: roundCount,
      };

      // V3.0 Lifecycle: Inject as ActiveModifier instead of structured_params
      get().injectModifier(`针对目标: ${targetName}`, 1);

      set({
        godCommandQueue: updatedQueue,
        isClarifying: false,
        currentClarification: null,
        previousBattleStatus: null,
      });
    } else {
      set({
        isClarifying: false,
        currentClarification: null,
        previousBattleStatus: null,
        isWaitingForClick: false,
      });
    }

    // 根据之前的状态决定是否恢复游戏循环
    if (prevStatus === 'PAUSED') {
      set({ battleStatus: 'PAUSED' });
    } else {
      set({ battleStatus: 'COMBAT_RUNNING' });
    }
  },

  /**
   * Direct duration selection - for missing_info === 'DURATION'
   * Frontend generates hardcoded options: [1回合, 2回合, 3回合, 永久]
   */
  selectDurationAndComplete: (duration, durationText) => {
    const { currentClarification, godCommandQueue, roundCount, addLog } = get();
    if (!currentClarification) return;

    const { commandId } = currentClarification;

    // Log the selection
    addLog({
      content: `选择了持续时间: ${durationText}`,
      type: 'GOD_COMMAND',
    });

    // Update the god command with the selected duration
    const commandIndex = godCommandQueue.findIndex(c => c.id === commandId);

    // 读取记忆体
    const prevStatus = get().previousBattleStatus;

    if (commandIndex !== -1) {
      const updatedQueue = [...godCommandQueue];
      updatedQueue[commandIndex] = {
        ...updatedQueue[commandIndex],
        status: 'CONFIRMED',
        trigger_round: roundCount,
      };

      // V3.0 Lifecycle: Inject as ActiveModifier instead of structured_params
      get().injectModifier(`环境效果持续: ${durationText}`, duration === 'permanent' ? -1 : duration);

      set({
        godCommandQueue: updatedQueue,
        isClarifying: false,
        currentClarification: null,
        previousBattleStatus: null,
      });
    } else {
      set({
        isClarifying: false,
        currentClarification: null,
        previousBattleStatus: null,
        isWaitingForClick: false,
      });
    }

    // 根据之前的状态决定是否恢复游戏循环
    if (prevStatus === 'PAUSED') {
      set({ battleStatus: 'PAUSED' });
    } else {
      set({ battleStatus: 'COMBAT_RUNNING' });
    }
  },

  /**
   * Intensity selection - for clarify_type === 'INTENSITY'
   * Frontend generates hardcoded options: [轻微, 中等, 强烈]
   */
  selectIntensityAndComplete: (value, label, turns) => {
    const { currentClarification, godCommandQueue, roundCount, addLog, injectModifier } = get();
    if (!currentClarification) return;

    const { commandId } = currentClarification;

    // Log the selection
    addLog({
      content: `选择了强度: ${label}`,
      type: 'GOD_COMMAND',
    });

    // Inject the active modifier with lifecycle
    injectModifier(`强度: ${label}`, turns);

    // Update the god command
    const commandIndex = godCommandQueue.findIndex(c => c.id === commandId);

    // 读取记忆体
    const prevStatus = get().previousBattleStatus;

    if (commandIndex !== -1) {
      const updatedQueue = [...godCommandQueue];
      updatedQueue[commandIndex] = {
        ...updatedQueue[commandIndex],
        status: 'CONFIRMED',
        structured_params: {
          action_type: 'environment',
          intensity: value,
          turns,
          flavor_text: `${label}，持续 ${turns} 回合`,
        },
        trigger_round: roundCount,
      };

      set({
        godCommandQueue: updatedQueue,
        isClarifying: false,
        currentClarification: null,
        previousBattleStatus: null,
      });
    } else {
      set({
        isClarifying: false,
        currentClarification: null,
        previousBattleStatus: null,
        isWaitingForClick: false,
      });
    }

    // 根据之前的状态决定是否恢复游戏循环
    if (prevStatus === 'PAUSED') {
      set({ battleStatus: 'PAUSED' });
    } else {
      set({ battleStatus: 'COMBAT_RUNNING' });
    }
  },

  /**
   * Inject a new active modifier (v3.0 lifecycle system)
   */
  injectModifier: (description, turns) => {
    const modifier: ActiveModifier = {
      id: crypto.randomUUID(),
      description,
      turns_left: turns,
      source: 'PLAYER_COMMAND',
      createdAt: Date.now(),
    };
    set((state) => ({
      activeModifiers: [...state.activeModifiers, modifier],
    }));
    console.log('[Modifier] Injected:', modifier);
  },

  /**
   * Tick all active modifiers - called at end of each turn
   * Decrements turns_left and removes expired modifiers
   */
  tickModifiers: () => {
    set((state) => ({
      activeModifiers: state.activeModifiers
        .map(m => ({
          ...m,
          turns_left: m.turns_left === -1 ? -1 : m.turns_left - 1,
        }))
        .filter(m => m.turns_left === -1 || m.turns_left > 0),
    }));
    console.log('[Modifier] Tick complete, remaining:', get().activeModifiers.length);
  },

  /**
   * Submit an answer for a clarification question
   */
  submitClarificationAnswer: (questionId, optionId) => {
    const { currentClarification } = get();
    if (!currentClarification || !currentClarification.questions) return;

    const question = currentClarification.questions.find(q => q.id === questionId);
    const option = question?.options.find(o => o.id === optionId);

    // Log the selection
    get().addLog({
      content: `选择了: ${option?.text || optionId}`,
      type: 'GOD_COMMAND',
    });

    set({
      currentClarification: {
        ...currentClarification,
        selectedAnswers: {
          ...currentClarification.selectedAnswers,
          [questionId]: optionId,
        },
      },
    });
  },

  /**
   * Move to the next clarification question
   */
  nextClarificationQuestion: () => {
    const { currentClarification } = get();
    if (!currentClarification || !currentClarification.questions) return;

    const { currentQuestionIndex, questions } = currentClarification;

    // Only advance if there are more questions
    if (currentQuestionIndex < questions.length - 1) {
      set({
        currentClarification: {
          ...currentClarification,
          currentQuestionIndex: currentQuestionIndex + 1,
        },
      });
    }
  },

  /**
   * Complete the clarification process and update the god command
   */
  completeClarification: () => {
    const { currentClarification, godCommandQueue, roundCount } = get();
    if (!currentClarification || !currentClarification.questions) return;

    const { commandId, selectedAnswers, questions } = currentClarification;

    // Build structured params from selected answers
    const structured_params: NonNullable<GodCommand['structured_params']> = {
      action_type: 'unknown',
    };
    questions.forEach(q => {
      const optionId = selectedAnswers[q.id];
      const option = q.options.find(o => o.id === optionId);
      if (option?.value && typeof option.value === 'object') {
        Object.assign(structured_params, option.value as Record<string, unknown>);
      }
    });

    // Update the god command in queue with structured params and trigger round
    const commandIndex = godCommandQueue.findIndex(c => c.id === commandId);
    if (commandIndex !== -1) {
      const updatedQueue = [...godCommandQueue];
      updatedQueue[commandIndex] = {
        ...updatedQueue[commandIndex],
        status: 'CONFIRMED',
        structured_params,
        trigger_round: roundCount,
      };

      // 确认上帝指令
      // 读取记忆体，恢复到之前的状态
      const prevStatus = get().previousBattleStatus;
      set({
        godCommandQueue: updatedQueue,
        isClarifying: false,
        currentClarification: null,
        previousBattleStatus: null,
      });

      // 根据之前的状态决定是否恢复游戏循环
      if (prevStatus === 'PAUSED') {
        // 如果之前是玩家手动暂停的，乖乖退回到暂停状态
        set({ battleStatus: 'PAUSED' });
        console.log('[Clarification] 恢复为手动暂停状态');
      } else {
        // 如果之前是正常运行的，或者没记录，才唤醒游戏
        set({ battleStatus: 'COMBAT_RUNNING' });
      }
    } else {
      // Command not found, just cancel clarification
      // 读取记忆体
      const prevStatus = get().previousBattleStatus;
      set({
        isClarifying: false,
        currentClarification: null,
        previousBattleStatus: null,
        isWaitingForClick: false,
      });

      // 根据之前的状态决定是否恢复游戏循环
      if (prevStatus === 'PAUSED') {
        set({ battleStatus: 'PAUSED' });
      } else {
        set({ battleStatus: 'COMBAT_RUNNING' });
      }
    }
  },

  /**
   * Cancel clarification
   * @param reason - 'timeout' to inject raw command, 'cancel' to delete command
   */
  cancelClarification: (reason: 'timeout' | 'cancel' = 'cancel') => {
    const { currentClarification, godCommandQueue, addLog } = get();
    if (!currentClarification) return;

    // 读取记忆体
    const prevStatus = get().previousBattleStatus;

    if (reason === 'timeout') {
      // 超时：注入原始指令，交给 Judge 处理
      const rawCommand = godCommandQueue.find(c => c.id === currentClarification.commandId);
      if (rawCommand) {
        // 更新指令状态为 CONFIRMED，但不带 structured_params
        const updatedQueue = godCommandQueue.map(c =>
          c.id === currentClarification.commandId
            ? { ...c, status: 'CONFIRMED' as const, structured_params: undefined }
            : c
        );
        set({
          godCommandQueue: updatedQueue,
          isClarifying: false,
          currentClarification: null,
          previousBattleStatus: null,
        });
        addLog({
          content: '⚠️ 意图澄清超时，指令已注入，等待裁判处理',
          type: 'SYSTEM',
        });
        // 根据之前的状态决定是否恢复游戏循环
        if (prevStatus === 'PAUSED') {
          set({ battleStatus: 'PAUSED' });
        } else {
          set({ battleStatus: 'COMBAT_RUNNING' });
        }
      } else {
        // 命令已不存在，直接恢复
        set({
          isClarifying: false,
          currentClarification: null,
          previousBattleStatus: null,
          isWaitingForClick: false,
        });
        // 根据之前的状态决定是否恢复游戏循环
        if (prevStatus === 'PAUSED') {
          set({ battleStatus: 'PAUSED' });
        } else {
          set({ battleStatus: 'COMBAT_RUNNING' });
        }
      }
    } else {
      // 取消：删除指令
      const updatedQueue = godCommandQueue.filter(
        c => c.id !== currentClarification.commandId
      );
      set({
        godCommandQueue: updatedQueue,
        isClarifying: false,
        currentClarification: null,
        previousBattleStatus: null,
        isWaitingForClick: false,
      });
      addLog({
        content: '🚫 上帝指令已取消',
        type: 'SYSTEM',
      });
      // 根据之前的状态决定是否恢复游戏循环
      if (prevStatus === 'PAUSED') {
        set({ battleStatus: 'PAUSED' });
      } else {
        set({ battleStatus: 'COMBAT_RUNNING' });
      }
    }
  },

  // ---------------------------------------------------------------------------
  // Turn Management
  // ---------------------------------------------------------------------------

  /**
   * Advance to next turn
   *
   * Algorithm:
   * 1. Check win conditions first (only 1 survivor? all dead?)
   * 2. Use while loop to find next alive speaker (no recursion)
   * 3. Use modulo arithmetic for circular indexing
   * 4. Detect new round by comparing nextIndex <= currentSpeakerIndex
   *
   * Why: Prevents infinite recursion and ensures clean turn transitions.
   * Why: nextIndex <= currentSpeakerIndex handles cases where turnOrder[0]
   * is dead. If the next index is less than or equal to current, we've
   * completed a circle and started a new round.
   */
  nextTurn: () => {
    const {
      entities,
      turnOrder,
      currentSpeakerIndex,
      roundCount,
      logs,
      addLog,
      startSettlement,
      incrementPeaceRound,
      resetPeaceRound,
      checkAndTriggerCrisis,
      tickBuffs,
      healEntity,
    } = get();

// Step 1: Check win conditions FIRST
    const aliveEntities = entities.filter((e) => e.hp > 0); // 确保用血量判定
    
    // Case A: Only 1 survivor → Victory
    if (entities.length > 1 && aliveEntities.length === 1) {
      addLog({
        content: `🏆 ${aliveEntities[0].name} 获胜！`,
        type: 'SYSTEM',
      });
      // 🛑 修改 1：只暂停挂机，不再调用 startSettlement() 强制切页！
      set({ battleStatus: 'PAUSED' }); 
      // 悄悄在后台生成战报，等玩家点按钮时直接看
      generateFinalReport(); 
      return;
    }

    // Case B: All dead → Draw
    if (entities.length > 1 && aliveEntities.length === 0) {
      addLog({
        content: '全员阵亡，平局！',
        type: 'SYSTEM',
      });
      // 🛑 同上：只暂停，后台出战报
      set({ battleStatus: 'PAUSED' });
      generateFinalReport();
      return;
    }

    // Step 2: Find next alive speaker using while loop (no recursion)
    // Why: Prevents stack overflow and makes logic explicit
    let nextIndex = (currentSpeakerIndex + 1) % turnOrder.length;
    let attempts = 0;

    while (attempts < turnOrder.length) {
      const nextSpeakerId = turnOrder[nextIndex];
      const nextSpeaker = entities.find((e) => e.id === nextSpeakerId);

      if (nextSpeaker?.isAlive) {
        break; // Found alive speaker
      }

      // Move to next index
      nextIndex = (nextIndex + 1) % turnOrder.length;
      attempts++;
    }

    // Step 3: Check if we wrapped around (new round)
    // Why: Using nextIndex <= currentSpeakerIndex handles the case where
    // turnOrder[0] is dead. If next index is less than or equal to current,
    // we've completed a circle and started a new round.
    if (nextIndex <= currentSpeakerIndex) {
      // New round starts
      const newRoundCount = roundCount + 1;

      // =============================================================================
      // 集火系统激活 + 实体姿态重置
      // =============================================================================
      const { pendingFocusTargetId, entities } = get();

      // 1. 清除所有实体的 stance（每回合重置）
      const entitiesWithResetStance = entities.map(e => ({
        ...e,
        stance: null
      }));

      // 2. 激活上一轮设置的集火目标
      // 重构：拆分为阶段 B - 状态生效时的广播
      let newFocusedTargetId: string | null = null;
      if (pendingFocusTargetId) {
        const target = entitiesWithResetStance.find(e => e.id === pendingFocusTargetId);
        if (target && target.isAlive) {
          newFocusedTargetId = pendingFocusTargetId;
          // 阶段 B：状态生效时的广播 - 重点剧情事件风格
          addLog({
            content: `🚨 [重点剧情事件] ${target.name} 的【超频护盾】已激活！全场角色因嫉妒陷入疯狂，强制集火开始！`,
            type: 'EVENT',
            speaker: 'SYSTEM'
          });
        }
      }

      // 应用更新
      set({
        entities: entitiesWithResetStance,
        focusedTargetId: newFocusedTargetId,
        pendingFocusTargetId: null  // 清除 pending
      });

      // =============================================================================
      // 原有逻辑继续
      // =============================================================================

      // Check round limit
      if (newRoundCount >= GAME_CONFIG.COMBAT_MAX_ROUNDS) {
        addLog({
          content: `--- 第 ${newRoundCount} 回合 (最终回合) ---`,
          type: 'SYSTEM',
        });
        startSettlement();
        return;
      }

      // Check peace round logic - only check at end of full round
      // 检查该轮是否有任何攻击发生
      // 注意：每个角色每回合产生约3条日志（对话、动作描述、裁判判决），需要检查更多日志
      const roundLogs = logs.slice(-turnOrder.length * 3);
      const hasAttack = roundLogs.some(log =>
        log.type === 'SYSTEM' && log.content.includes('造成')
      );

      if (!hasAttack) {
        // 该轮无攻击，和平计数+1
        incrementPeaceRound();
      } else {
        // 有攻击，重置计数
        resetPeaceRound();
      }

      // 检查环境危机（阈值改为2）
      const crisis = checkAndTriggerCrisis();
      if (crisis) {
        addLog({
          content: crisis.description,
          type: 'EVENT',
          speaker: 'SYSTEM',
        });
      }

      // Log new round
      addLog({
        content: `--- 第 ${newRoundCount} 回合 ---`,
        type: 'SYSTEM',
      });

      // Update round count
      set({ roundCount: newRoundCount });

      // 【步骤 3.6: HEAL_OVER_TIME 回合结算 + tickBuffs】
      // 遍历所有角色，处理持续回血和减少 Buff 持续时间
      // 注意：entities, tickBuffs, healEntity, addLog 已在上方 destructured
      const updatedEntities = entities.map(entity => {
        if (!entity.isAlive) return entity;

        // 处理 HEAL_OVER_TIME
        const hotBuff = entity.buffs?.find(b => b.type === 'HEAL_OVER_TIME');
        if (hotBuff) {
          const healAmount = Math.floor(entity.maxHp * (hotBuff.value || 0.1));
          healEntity(entity.id, healAmount);
          addLog({
            content: `💚 ${entity.name} 持续回血 +${healAmount} HP`,
            type: 'EVENT',
          });
        }
        return entity;
      });
      // 应用更新后的实体和减少 Buff 持续时间
      set({ entities: updatedEntities });
      tickBuffs();

      // 【v3.0: Active Modifiers 生命周期心跳】
      // 每个新回合开始时，减少所有 activeModifiers 的 turns_left
      get().tickModifiers();

      // Trigger periodic briefing every 5 rounds (fire-and-forget, non-blocking)
      if (newRoundCount > 0 && newRoundCount % 1 === 0) {
        console.log('[Battle] Triggering periodic briefing for round', newRoundCount);
        fireAndForgetReporter('PERIODIC');
      }
    }

    // Step 4: Update turn state
    const nextSpeakerId = turnOrder[nextIndex];
    set({
      currentSpeakerIndex: nextIndex,
      currentSpeakerId: nextSpeakerId,
    });
  },

  /**
   * Apply turn result to store (add dialogue, apply damage, update state)
   * This is called AFTER fetchTurnData completes and after pause check
   *
   * Key: damage now comes from judgeVerdict, not from character response
   */
  applyTurnResult: (response: BattleResponse) => {
    const state = get();
    const { currentSpeakerId, entities, addLog, damageEntity } = state;

    const speaker = entities.find(e => e.id === currentSpeakerId);
    if (!speaker) {
      console.warn('[applyTurnResult] Speaker not found');
      return;
    }

    // 0. 持久化发言者的 stance（如果有）
    const speakerStance = response.stance;
    if (speakerStance) {
      set((state) => ({
        entities: state.entities.map(e =>
          e.id === currentSpeakerId ? { ...e, stance: speakerStance } : e
        )
      }));
    }

    // 1. Process god command if any (消费第一个指令)
    // 使用更激进的清理策略：直接从 state 获取最新队列并清理
    const currentQueue = get().godCommandQueue;
    if (currentQueue.length > 0) {
      const cmd = currentQueue[0];
      // 记录上帝指令（显示在日志中）
      addLog({
        content: `✨ 上帝降临: ${cmd.content}`,
        type: 'EVENT',
      });
      console.log('[applyTurnResult] Consuming god command:', cmd.content);
    set({ godCommandQueue: [] });
      // 【步骤 3.5: 执行上帝指令时挂载 Buff】
      // 注意：为了保护游戏经济系统，只允许通过文本指令触发 TAUNT（嘲讽/集火）
      // 其他数值型 Buff（ATK_UP、DEF_UP、HEAL_OVER_TIME）必须通过前端 UI 按钮触发
      // 未来这些 Buff 将由 useBattleStore.getState().applyBuff() 直接调用，绕过 LLM 预审法官
      const actionType = cmd.structured_params?.action_type;
      const targetId = cmd.structured_params?.target_id;
      const duration = cmd.structured_params?.duration;

      if (actionType && targetId) {
        const { applyBuff } = get();

        // 只保留 TAUNT（嘲讽）- 可以通过叙事行为自然触发（如"辱骂全场"）
        if (actionType === 'taunt') {
          applyBuff(targetId, {
            id: Date.now().toString(),
            type: 'TAUNT',
            duration: duration || 2,
          });
          addLog({
            content: `💫 ${targetId} 触发了嘲讽状态！`,
            type: 'EVENT',
          });
        }
        // 注释掉其他数值型 Buff - 这些必须通过游戏内道具系统获取
        /*
        else if (actionType === 'buff') {
          // ATK_UP - 需要通过道具系统购买
        } else if (actionType === 'debuff') {
          // DEF_UP - 需要通过道具系统购买
        } else if (actionType === 'heal') {
          // HEAL_OVER_TIME - 需要通过道具系统购买
        }
        */
      }
    }

    // 立即清空所有上帝指令，确保只生效一次！
    // 这是为了彻底解决"幽灵指令"问题 - 任何残留的指令都会被清理
    set((state) => {
      if (state.godCommandQueue.length > 0) {
        console.log('[applyTurnResult] Clearing god command queue, remaining:', state.godCommandQueue.length);
        return { godCommandQueue: [] };
      }
      return {};
    });

    // 【重中之重：补回角色台词 - 第一条日志】
    // 修复：无论有没有上帝指令，都显示角色对话
    if (response.dialogue) {
      addLog({
        content: response.dialogue,
        speaker: speaker.name,
        speakerId: speaker.id,
        type: 'NORMAL',
        thought: response.thought, // 关键修复：把脑电波接上！
      });
    }

    // 2. Add DM narrator log (Character's description as battle narration)
    // 使用 Character 的 description 字段作为第三人称旁白
    const characterNarrative = response.description || '';
    // 修复：无论有没有上帝指令，都显示旁白
    if (characterNarrative) {
      addLog({
        content: characterNarrative,
        speaker: '动作描述',  // DM → 动作描述
        speakerId: speaker.id,
        type: 'NARRATIVE',
      });
    }

    // 3. Apply damage from JUDGE verdict (not from character response)
    // 重构1：集火目标强制减伤机制
    let damage = response.judgeVerdict?.damage ?? 0;
    // 强制使用 Character Agent 的 targetId，无视裁判幻觉
    const targetId = response.targetId;
    const { focusedTargetId } = get();

    // 【防幻觉强制锁死】如果角色选择的 stance 是 defend 或 hide，强制伤害归零
    const chosenStance = response.stance;
    if (chosenStance === 'defend' || chosenStance === 'hide') {
      damage = 0;
      console.log(`[防幻觉] ${speaker.name} 选择 ${chosenStance}，强制伤害归零`);
    }

    // 【残血乞讨状态锁定】
    // 如果角色当前是残血濒危（HP <= 30%），且选择了防御/躲避姿态，则视为进行了一次乞讨
    const currentHpPercent = speaker.hp / speaker.maxHp;
    const isBeggingStance = chosenStance === 'defend' || chosenStance === 'hide';
    if (currentHpPercent <= 0.3 && isBeggingStance && speaker.hasBegged !== true) {
      set((state) => ({
        entities: state.entities.map(e =>
          e.id === speaker.id ? { ...e, hasBegged: true } : e
        ),
      }));
      console.log(`[乞讨锁定] ${speaker.name} 已触发乞讨行为，hasBegged = true`);
    }

    // 检查目标是否是集火目标，如果是则强制减半伤害
    let shieldEffect = '';
    if (targetId && damage > 0 && targetId === focusedTargetId) {
      damage = Math.floor(damage / 2);
      shieldEffect = ' (🛡️超频护盾生效，减伤 50%！)';
    }

    if (targetId && damage > 0) {
      damageEntity(targetId, damage);
    }

    // 【重构1：死亡注销 Death Hook - 修复疯狂鞭尸】
    // 扣血后检查目标是否死亡，如果是集火目标则立刻清空所有集火标记
    // 重要：必须重新从 store 获取最新状态！
    if (targetId) {
      const latestEntities = get().entities;
      const target = latestEntities.find(e => e.id === targetId);
      if (target && target.hp <= 0) {
        const { focusedTargetId, pendingFocusTargetId, addLog } = get();
        // 检查是否是当前的集火目标
        if (targetId === focusedTargetId) {
          set({ focusedTargetId: null });
          addLog({
            type: 'SYSTEM',
            speaker: 'SYSTEM',
            content: `[系统宣告] ${target.name} 已被彻底摧毁，集火状态提前结束！`,
          });
        }
        // 如果 pendingFocusTargetId 也是同一个目标，也需要清空
        if (pendingFocusTargetId === targetId) {
          set({ pendingFocusTargetId: null });
        }
      }
    }

    // 4. Show Judge verdict (damage result only - no narrative from Judge)
    const isCritical = response.judgeVerdict?.effect === 'CRITICAL' && damage > 0;
    const isPeace = damage === 0;
    const effectText = isCritical ? ' ⚡暴击！' : isPeace ? ' ☮️' : '';

    // 只显示 Judge 日志，不再显示 JUDGE 对话框
    // 修复：无论有没有上帝指令，都显示伤害日志
    if (damage > 0) {
      const target = entities.find(e => e.id === targetId);
      const targetName = target?.name || '目标';
      addLog({
        content: `${speaker.name} 对 ${targetName} 造成了 ${damage} 点伤害！${effectText}${shieldEffect}`,
        speaker: '裁判',
        type: 'SYSTEM',
      });
    } else if (isPeace) {
      addLog({
        content: `☮️ 和平回合 - 无人受伤`,
        speaker: '裁判',
        type: 'SYSTEM',
      });
    }

    // 5. Handle state updates from LLM (scenario-specific events)
    if (response.stateUpdates) {
      const { customState } = get();
      set({ customState: { ...customState, ...response.stateUpdates } });

      // Log state change if significant
      const stateChangeLog = Object.entries(response.stateUpdates)
        .map(([key, value]) => `${key}: ${value}`)
        .join(', ');
      addLog({
        content: `📋 场景状态更新: ${stateChangeLog}`,
        speaker: 'SYSTEM',
        type: 'EVENT',
      });
    }

    // 6. Advance to next turn
    get().nextTurn();
  },

  setTurnOrder: (order) => set({ turnOrder: order }),

  setWorldContext: (context) => set({ worldContext: context }),

  // ---------------------------------------------------------------------------
  // Selection
  // ---------------------------------------------------------------------------

  selectScenario: (id) =>
    set((state) => {
      const scenario = state.availableScenarios.find((s) => s.id === id);
      return {
        selectedScenarioId: id,
        customState: scenario?.initial_state || {},
      };
    }),

  toggleMutation: (id) =>
    set((state) => ({
      activeMutationIds: state.activeMutationIds.includes(id)
        ? state.activeMutationIds.filter((m) => m !== id)
        : [...state.activeMutationIds, id],
    })),

  placeBet: (entityId, amount) =>
    set({ betTargetId: entityId, betAmount: amount }),

  // ---------------------------------------------------------------------------
  // Battle Control
  // ---------------------------------------------------------------------------

  setGenerating: (generating) => set({ isGenerating: generating }),

  // 暂停战斗 - 使用 battleStatus 统一状态
  pauseBattle: () => set(() => ({
    battleStatus: 'PAUSED',
  })),

  // 恢复战斗 - 使用 battleStatus 统一状态
  resumeBattle: () => set((state) => {
    if (state.phase === 'FIGHTING') {
      return { battleStatus: 'COMBAT_RUNNING' };
    }
    return {};
  }),

  // 切换暂停/恢复
  togglePause: () => set((state) => {
    if (state.battleStatus === 'PAUSED') {
      // 恢复
      if (state.phase === 'FIGHTING') {
        return { battleStatus: 'COMBAT_RUNNING' };
      }
      return {};
    } else {
      // 暂停
      return { battleStatus: 'PAUSED' };
    }
  }),

  // ---------------------------------------------------------------------------
  // Battle Status Management
  // ---------------------------------------------------------------------------

  setBattleStatus: (status) => set({ battleStatus: status }),

  // ---------------------------------------------------------------------------
  // Peace Round Management (for environmental crisis)
  // ---------------------------------------------------------------------------

  incrementPeaceRound: () => set((state) => ({
    peaceRoundCount: state.peaceRoundCount + 1,
  })),

  resetPeaceRound: () => set({ peaceRoundCount: 0 }),

  // ---------------------------------------------------------------------------
  // Judge Verdict
  // ---------------------------------------------------------------------------

  setCurrentJudgeVerdict: (verdict) => set({ currentJudgeVerdict: verdict }),

  // ---------------------------------------------------------------------------
  // Environmental Effects
  // ---------------------------------------------------------------------------

  addEnvironmentalEffect: (effect) => set((state) => ({
    environmentalEffects: [
      ...state.environmentalEffects,
      {
        ...effect,
        id: crypto.randomUUID(),
        createdAt: Date.now(),
      },
    ],
  })),

  updateEnvironmentalEffects: () => set((state) => ({
    environmentalEffects: state.environmentalEffects
      .map((e) => {
        if (e.remainingRounds === 'infinite') {
          return e;
        }
        return {
          ...e,
          remainingRounds: Math.max(0, e.remainingRounds - 1) as number | 'infinite',
        };
      })
      .filter((e) => e.remainingRounds === 'infinite' || e.remainingRounds > 0),
  })),

  /**
   * Check if environmental crisis should be triggered
   * Returns the crisis if triggered, null otherwise
   */
  checkAndTriggerCrisis: (): EnvironmentalCrisis | null => {
    const state = get();
    const { peaceRoundCount, addLog } = state;

    // 触发阈值: 1 回合和平（即当前回合无伤害就触发）
    if (peaceRoundCount >= 1) {
      // 随机灾难类型
      const disasters = [
        {
          type: 'thunderstorm' as const,
          description: '⚡ 天空突然降下密集的雷电！',
        },
        {
          type: 'earthquake' as const,
          description: '🌋 地面剧烈震动，裂缝正在蔓延！',
        },
        {
          type: 'acid_rain' as const,
          description: '🌧️ 酸雨开始降落，所有人受到腐蚀伤害！',
        },
        {
          type: 'gravity_anomaly' as const,
          description: '🌀 重力异常，所有行动变得不可预测！',
        },
        {
          type: 'void_portal' as const,
          description: '🕳️ 虚空调降裂缝，黑暗能量正在吞噬一切！',
        },
      ];

      const disaster = disasters[Math.floor(Math.random() * disasters.length)];

      const crisis: EnvironmentalCrisis = {
        id: crypto.randomUUID(),
        type: 'random_disaster',
        description: disaster.description,
        effects: {
          disasterType: disaster.type,
        },
      };

      // 记录危机事件
      addLog({
        content: `🚨 环境危机爆发！${disaster.description}`,
        type: 'EVENT',
        speaker: 'SYSTEM',
      });

      // 重置和平计数
      set({ peaceRoundCount: 0 });

      return crisis;
    }

    return null;
  },

  /**
   * Reset battle context completely for new game
   * Clears ALL battle state including logs, entities, effects, and commands
   * This prevents AI hallucination from previous round data
   */
  resetBattle: () => {
    const state = get();
    // 重置所有 entities：恢复满血、清除状态
    const resetEntities = state.entities.map(entity => ({
      ...entity,
      hp: entity.maxHp,
      isAlive: true,
      hasBegged: false,
      stance: undefined as 'attack' | 'defend' | 'hide' | undefined,
    }));

    set({
      // 核心战斗状态
      phase: 'SETUP',
      battleStatus: 'IDLE',
      roundCount: 1,
      peaceRoundCount: 0,

      // 清除战斗数据
      logs: [],
      godCommandQueue: [],
      actionQueue: [],

      // 清除特效
      environmentalEffects: [],
      globalEffects: [],
      activeModifiers: [],

      // 清除集火状态
      focusedTargetId: null,
      pendingFocusTargetId: null,

      // 清除裁判数据
      currentJudgeVerdict: null,

      // 重置实体状态
      entities: resetEntities,

      // 清除追问状态
      isClarifying: false,
      currentClarification: null,

      // 清除报告状态
      periodicBriefings: [],
      finalReport: null,
      isGeneratingBriefing: false,
      isGeneratingFinalReport: false,
      settlementReport: null,

      // 清除分析状态
      isAnalyzingGodCommand: false,
      tempAnalysisLogId: null,

    });
  },
}));
