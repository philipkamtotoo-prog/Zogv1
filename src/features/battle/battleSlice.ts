/**
 * Battle State Management (Slice)
 * Zustand slice for managing battle state and actions
 * @module features/battle
 */
import { create } from 'zustand';
import type {
  BattlePhase,
  BattleEntity,
  BattleLog,
  GodCommand,
  BattleScenario,
  BattleMutation,
} from './types';
import type { BattleResponse } from '../../core/llm/types';
import { GAME_CONFIG } from '../../core/constants';

// =============================================================================
// Mock Data
// =============================================================================

const MOCK_ENTITIES: BattleEntity[] = [
  {
    id: 'entity_1',
    name: 'T-Dog',
    hp: 100,
    maxHp: 100,
    atk: 85,
    luck: 30,
    obedience: 45,
    personality: '忠诚、勇敢、重情重义的战士',
    speakingStyle: '使用古风文言腔，常说"壮哉"、"岂有此理"等词汇',
    avatar: '/assets/agents/t-dog.png',
    isAlive: true,
    buffs: [],
  },
  {
    id: 'entity_2',
    name: 'Cyber-Cat',
    hp: 120,
    maxHp: 120,
    atk: 60,
    luck: 70,
    obedience: 60,
    personality: '狡黠、傲慢、玩世不恭的猫型AI',
    speakingStyle: '充满讽刺和双关语，常用"愚蠢的人类"、"喵"等',
    avatar: '/assets/agents/cyber-cat.png',
    isAlive: true,
    buffs: [],
  },
  {
    id: 'entity_3',
    name: 'Nano-Bot',
    hp: 80,
    maxHp: 80,
    atk: 95,
    luck: 25,
    obedience: 30,
    personality: '冷静、精确、略带疯狂的纳米机器人',
    speakingStyle: '用科学术语和数据说话，常说"优化"、"清除"等',
    avatar: '/assets/agents/nano-bot.png',
    isAlive: true,
    buffs: [],
  },
];

const MOCK_SCENARIOS: BattleScenario[] = [
  {
    id: 'tiktok_battle',
    name: 'TikTok 流量战',
    description: '5 个 AI 抢占流量',
    winCondition: 'HP',
    rules_prompt: '',
    initial_state: {},
  },
  {
    id: 'island_survival',
    name: '荒岛大逃杀',
    description: '只有木头和渡渡鸟的小岛',
    winCondition: 'HP',
    rules_prompt: `【核心规则：生存竞赛】
1. 当前不再是擂台战，而是生存游戏。
2. 岛上剩余资源：{{custom_state.dodo_count}} 只渡渡鸟。
3. 回合 = 天数。每过一天，所有 Agent 都会变得更饿。
4. 你的行动必须围绕"争夺食物"或"保存体力"展开。
5. 攻击对手不再是为了"打架"，而是为了"抢夺他的鸟"或者"把他做成食物"。`,
    initial_state: { dodo_count: 100 },
  },
  {
    id: 'casino_night',
    name: '星际赌场',
    description: '勾搭酒保，赢得一切',
    winCondition: 'LUCK',
    rules_prompt: '',
    initial_state: {},
  },
];

const MOCK_MUTATIONS: BattleMutation[] = [
  {
    id: 'stutter',
    name: '全员结巴',
    description: '所有 AI 说话必须带"阿巴阿巴"',
    effect: 'ATK * 0.7',
    systemPrompt: 'All characters must speak with stutters.',
  },
  {
    id: 'truth_mode',
    name: '真心话模式',
    description: '无法撒谎，攻击力翻倍',
    effect: 'ATK * 2.0',
    systemPrompt: 'All characters cannot lie.',
  },
  {
    id: 'cyber_psychosis',
    name: '赛博精神病',
    description: '每隔一轮发疯大笑',
    effect: 'UNSTABLE',
    systemPrompt: 'Every other round, all characters must laugh maniacally.',
  },
];

// =============================================================================
// Types
// =============================================================================

interface BattleSliceState {
  // Phase management
  phase: BattlePhase;
  roundCount: number;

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
  autoMode: boolean; // Auto battle mode
  isPaused: boolean; // Pause state

  // Scenario-specific state (for rules engine)
  customState: Record<string, unknown>;

  // World context for LLM (scenario rules and environment)
  worldContext: string;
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

  // Log management
  addLog: (log: Omit<BattleLog, 'id' | 'timestamp'>) => void;
  clearLogs: () => void;

  // God command (user intervention)
  addGodCommand: (content: string) => void;
  consumeGodCommand: (id: string) => void;
  clearGodCommands: () => void;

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
  setAutoMode: (enabled: boolean) => void;
  toggleAutoMode: () => void;
  pauseBattle: () => void;
  resumeBattle: () => void;
  togglePause: () => void;
  resetBattle: () => void;
}

// =============================================================================
// Initial State
// =============================================================================

const initialState: BattleSliceState = {
  phase: 'DRAFTING',
  roundCount: 0,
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
  autoMode: false,
  isPaused: false,
  customState: {},
  worldContext: 'Doda星球斗兽场正在进行激烈的战斗...',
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
    const entities = MOCK_ENTITIES.map((e) => ({ ...e, hp: e.maxHp, buffs: [] }));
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

    set({
      phase: 'FIGHTING',
      roundCount: 1,
      turnOrder,
      currentSpeakerIndex: 0,
      currentSpeakerId: turnOrder[0] || null,
      customState: initialCustomState,
      isPaused: false,
      worldContext: selectedScenario?.rules_prompt || 'Doda星球斗兽场正在进行激烈的战斗...',
      logs: [
        {
          ...initialLog,
          id: crypto.randomUUID(),
          timestamp: Date.now(),
        },
      ],
    });
  },

  startSettlement: () => set({ phase: 'SETTLEMENT' }),

  // ---------------------------------------------------------------------------
  // Entity Management
  // ---------------------------------------------------------------------------

  setEntities: (entities) => set({ entities }),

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
  damageEntity: (id, amount) =>
    set((state) => ({
      entities: state.entities.map((e) => {
        if (e.id !== id) return e;
        const newHp = Math.max(0, e.hp - amount);
        return {
          ...e,
          hp: newHp,
          isAlive: newHp > 0,
        };
      }),
    })),

  applyBuff: (entityId, buff) =>
    set((state) => ({
      entities: state.entities.map((e) =>
        e.id === entityId ? { ...e, buffs: [...e.buffs, buff] } : e
      ),
    })),

  // ---------------------------------------------------------------------------
  // Log Management
  // ---------------------------------------------------------------------------

  /**
   * Add a new log entry
   * @param log - Log data without id and timestamp
   */
  addLog: (log) =>
    set((state) => ({
      logs: [
        ...state.logs,
        { ...log, id: crypto.randomUUID(), timestamp: Date.now() },
      ],
    })),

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

    // Update worldContext (append current round's command) and add to queue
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
      addLog,
      startSettlement,
    } = get();

    // Step 1: Check win conditions FIRST
    const aliveEntities = entities.filter((e) => e.isAlive);

    // Case A: Only 1 survivor → Victory
    if (aliveEntities.length === 1) {
      addLog({
        content: `🏆 ${aliveEntities[0].name} 获胜！`,
        type: 'SYSTEM',
      });
      startSettlement();
      return;
    }

    // Case B: All dead → Draw
    if (aliveEntities.length === 0) {
      addLog({
        content: '全员阵亡，平局！',
        type: 'SYSTEM',
      });
      startSettlement();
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

      // Check round limit
      if (newRoundCount >= GAME_CONFIG.COMBAT_MAX_ROUNDS) {
        addLog({
          content: `--- 第 ${newRoundCount} 回合 (最终回合) ---`,
          type: 'SYSTEM',
        });
        startSettlement();
        return;
      }

      // Log new round
      addLog({
        content: `--- 第 ${newRoundCount} 回合 ---`,
        type: 'SYSTEM',
      });

      // Update round count
      set({ roundCount: newRoundCount });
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
   */
  applyTurnResult: (response: BattleResponse) => {
    const state = get();
    const { currentSpeakerId, entities, addLog, damageEntity, consumeGodCommand, godCommandQueue } = state;

    const speaker = entities.find(e => e.id === currentSpeakerId);
    if (!speaker) {
      console.warn('[applyTurnResult] Speaker not found');
      return;
    }

    // 1. Process god command if any
    if (godCommandQueue.length > 0) {
      consumeGodCommand(godCommandQueue[0].id);
    }

    // 2. Add dialogue log (NORMAL type, with thought and description)
    addLog({
      content: response.dialogue,
      speaker: speaker.name,
      speakerId: speaker.id,
      type: 'NORMAL',
      action: response.description,
      thought: response.thought,
    });

    // 3. Apply damage (only if target exists)
    if (response.targetId && response.damage > 0) {
      damageEntity(response.targetId, response.damage);

      // 4. Add judge comment log
      const effectText = response.effect === 'CRITICAL' ? ' ⚡暴击！' : '';
      addLog({
        content: `${response.judge_comment} -> 造成 ${response.damage} 点伤害！${effectText}`,
        speaker: 'JUDGE',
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

  setAutoMode: (enabled) => set({ autoMode: enabled }),

  toggleAutoMode: () => set((state) => ({ autoMode: !state.autoMode })),

  pauseBattle: () => set({ isPaused: true }),

  resumeBattle: () => set({ isPaused: false }),

  togglePause: () => set((state) => ({ isPaused: !state.isPaused })),

  /**
   * Reset battle to initial state
   * Completely clears all battle data including logs and commands
   */
  resetBattle: () => {
    set({
      ...initialState,
      entities: [],
      logs: [],
      godCommandQueue: [],
      roundCount: 0,
      phase: 'DRAFTING',
      customState: {},
    });
  },
}));
