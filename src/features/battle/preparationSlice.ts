/**
 * Preparation Slice - 备战流状态管理
 * 与 battleSlice 完全隔离，仅在开播时合并到战斗状态机
 * @module features/battle
 */
import { create } from 'zustand';
import { MOCK_SCENARIOS, MOCK_MUTATIONS } from './mockData';
import { STATIC_ACTORS } from '../../core/constants';
import type { BattleEntity, BattleScenario, BattleMutation } from './types';

export type PreparationPhase = 'SELECT_CHANNEL' | 'DRAW_ACTORS' | 'PROGRAM_SETUP' | 'READY';

// 费用常量
export const REROLL_COST = 200;
export const INJECTION_COST = 500;
export const MUTATION_COST = 1000;

// 固定卡池：从 STATIC_ACTORS 生成
// 必须使用 Object.entries 获取原始 key 作为 ID
const ACTOR_POOL: BattleEntity[] = Object.entries(STATIC_ACTORS).map(([key, staticActor]) => ({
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

interface PreparationState {
  // 当前 Phase
  currentPhase: PreparationPhase;

  // Phase 1: 选台
  selectedScenario: BattleScenario | null;

  // Phase 2: 抽通告
  selectedActors: BattleEntity[];
  drawnPool: BattleEntity[];  // 剩余卡池

  // Phase 3: 资本干预
  actorInjections: Record<string, string>;  // entityId -> injection text
  paidInjections: Record<string, boolean>;    // entityId -> 是否已付款
  selectedMutation: BattleMutation | null;
  isMutationPaid: boolean;

  // Actions
  setPhase: (phase: PreparationPhase) => void;
  selectScenario: (scenarioId: string) => void;
  drawActors: () => void;
  // 注意：扣费逻辑在 UI 层处理
  rerollActors: () => boolean;
  setActorInjection: (entityId: string, text: string) => void;
  payForInjection: (entityId: string) => boolean;  // 扣费，返回是否成功
  selectMutation: (mutationId: string | null) => void;
  payForMutation: () => boolean;  // 扣费，返回是否成功
  reset: () => void;
}

const INITIAL_STATE = {
  currentPhase: 'SELECT_CHANNEL' as PreparationPhase,
  selectedScenario: null,
  selectedActors: [],
  drawnPool: [...ACTOR_POOL],
  actorInjections: {},
  paidInjections: {},
  selectedMutation: null,
  isMutationPaid: false,
};

export const usePreparationStore = create<PreparationState>((set, get) => ({
  ...INITIAL_STATE,

  setPhase: (phase) => set({ currentPhase: phase }),

  selectScenario: (scenarioId) => {
    const scenario = MOCK_SCENARIOS.find(s => s.id === scenarioId);
    if (!scenario) return;

    set({
      selectedScenario: scenario,
      selectedActors: [],
      drawnPool: [...ACTOR_POOL],
      actorInjections: {},
      paidInjections: {},
      selectedMutation: null,
      isMutationPaid: false,
    });
  },

  drawActors: () => {
    const { selectedScenario } = get();
    if (!selectedScenario) return;

    // 重置卡池并抽卡
    const pool = [...ACTOR_POOL];
    const drawn: BattleEntity[] = [];

    for (let i = 0; i < selectedScenario.requiredActors && pool.length > 0; i++) {
      const randomIndex = Math.floor(Math.random() * pool.length);
      drawn.push(pool.splice(randomIndex, 1)[0]);
    }

    set({
      selectedActors: drawn,
      drawnPool: pool,
      // 重抽时清空之前的加戏和变异状态
      actorInjections: {},
      paidInjections: {},
      selectedMutation: null,
      isMutationPaid: false,
    });
  },

  // 注意：扣费逻辑在 UI 层处理，这里只负责重抽
  rerollActors: () => {
    const { selectedScenario } = get();
    if (!selectedScenario) return false;

    // 重抽逻辑（与 drawActors 相同）
    const pool = [...ACTOR_POOL];
    const drawn: BattleEntity[] = [];

    for (let i = 0; i < selectedScenario.requiredActors && pool.length > 0; i++) {
      const randomIndex = Math.floor(Math.random() * pool.length);
      drawn.push(pool.splice(randomIndex, 1)[0]);
    }

    set({
      selectedActors: drawn,
      drawnPool: pool,
      // 重抽时清空之前的加戏和变异状态
      actorInjections: {},
      paidInjections: {},
      selectedMutation: null,
      isMutationPaid: false,
    });

    return true;
  },

  setActorInjection: (entityId, text) => {
    // 限制 20 字符
    const limitedText = text.slice(0, 20);
    set(state => ({
      actorInjections: { ...state.actorInjections, [entityId]: limitedText }
    }));
  },

  payForInjection: (entityId) => {
    const { paidInjections } = get();

    // 已经付过的不用再付
    if (paidInjections[entityId]) return true;

    // 尝试扣费
    // 注意：需要在组件层调用，这里只更新状态
    set(state => ({
      paidInjections: { ...state.paidInjections, [entityId]: true }
    }));
    return true;
  },

  selectMutation: (mutationId) => {
    const mutation = mutationId ? MOCK_MUTATIONS.find(m => m.id === mutationId) || null : null;
    set({ selectedMutation: mutation, isMutationPaid: false });
  },

  payForMutation: () => {
    const { selectedMutation, isMutationPaid } = get();
    if (!selectedMutation) return false;
    if (isMutationPaid) return true;

    set({ isMutationPaid: true });
    return true;
  },

  reset: () => set(INITIAL_STATE),
}));

// 导出卡池供外部使用（如验证）
export { ACTOR_POOL };
