/**
 * Battle Feature Types
 * Defines core data structures for the Arena battle system
 * @module features/battle
 */

/**
 * Battle phase enum
 * Represents the current phase of battle
 */
export type BattlePhase =
  | 'DRAFTING'   // 抽卡阶段 - 抽取和配置角色
  | 'SETUP'      // 定局阶段 - 选择场景和下注
  | 'FIGHTING'   // 战斗阶段 - 正在进行战斗
  | 'SETTLEMENT'; // 结算阶段 - 战斗结束显示结果

/**
 * Log entry type
 */
export type LogType =
  | 'NORMAL'       // 普通对话
  | 'SYSTEM'       // 系统动作
  | 'GOD_COMMAND'   // 上帝干预指令
  | 'EVENT';       // 战场事件

/**
 * Battle entity (Agent/Character) interface
 */
export interface BattleEntity {
  id: string;
  name: string;
  hp: number;          // 当前血量
  maxHp: number;        // 最大血量
  atk: number;         // 攻击力
  luck: number;        // 幸运值
  obedience: number;   // 听话度 (1-100)
  avatar?: string;     // 头像路径
  personality?: string; // 角色性格描述
  speakingStyle?: string; // 说话风格
  promptInjection?: string; // 用户注入的 Prompt
  isAlive: boolean;    // 是否存活
  buffs: Buff[];       // 增益效果
}

/**
 * Buff/Debuff effect
 */
export interface Buff {
  id: string;
  type: string;
  value: number;
  duration: number;    // 剩余回合数
}

/**
 * Battle log entry
 */
export interface BattleLog {
  id: string;
  content: string;
  speaker?: string;     // 发言者名字
  speakerId?: string;  // 发言者ID
  type: LogType;
  timestamp: number;
  action?: string;      // 动作描述 (description)
  thought?: string;    // 内心独白
  judgeComment?: string; // 裁判评价 (judge_comment)
}

/**
 * God command (user intervention) interface
 */
export interface GodCommand {
  id: string;
  content: string;
  timestamp: number;
  status: 'PENDING' | 'PROCESSED';
}

/**
 * Battle configuration
 */
export interface BattleConfig {
  maxRounds: number;       // 最大回合数
  maxDuration: number;      // 最大时长 (分钟)
  charactersPerBattle: number; // 每场角色数
}

/**
 * Scenario configuration
 */
export interface BattleScenario {
  id: string;
  name: string;
  description: string;
  winCondition: 'HP' | 'ATK' | 'LUCK';
  environmentPrompt?: string; // AI 环境描述
  rules_prompt: string; // 核心规则（覆盖默认规则）
  initial_state: Record<string, unknown>; // 场景初始状态
}

/**
 * Mutation (变异) configuration
 */
export interface BattleMutation {
  id: string;
  name: string;
  description: string;
  effect: string;
  systemPrompt: string;
}

/**
 * Battle state interface
 */
export interface BattleState {
  // Phase management
  phase: BattlePhase;
  roundCount: number;

  // Entities
  entities: BattleEntity[];

  // Logs and commands
  logs: BattleLog[];
  godCommandQueue: GodCommand[];

  // Selection state
  selectedScenarioId: string | null;
  activeMutations: string[];
  betTargetId: string | null;
  betAmount: number;

  // Turn management
  currentSpeakerId: string | null;
  turnOrder: string[]; // 发言顺序 (ID列表)

  // Scenario-specific state (for rules engine)
  customState: Record<string, unknown>;

  // Game config
  config: BattleConfig;
}
