/**
 * Battle feature types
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
 * Battle runtime status (精细化状态机)
 * Controls the flow of battle loop (separate from Phase)
 *
 * 6种情况映射:
 * 1. 生成一句→显示一句→生成第二句→第二句话前端显示完毕 (COMBAT_RUNNING)
 * 2. 生成一句→显示一句→暂停→点击开始→继续生成 (PAUSED -> COMBAT_RUNNING)
 * 3. 生成一句→显示一句→生成第二句→暂停→玩家再开→前端显示第二句→生成一句→前端显示 (PAUSED -> COMBAT_RUNNING)
 * 4. 生成一句→显示一句→输入上帝指令→前端显示上帝指令同时后端停止生成对话→预审法官介入→...→生成下一句 (GOD_INTERVENTION_PENDING)
 * 5. 生成一句→显示一句→生成第二句→暂停输入上帝指令→...→玩家再开→第二句生成的对话被清空... (PAUSED -> GOD_INTERVENTION_PENDING)
 * 6. 生成一句→显示一句→暂停输入上帝指令→...→玩家再开→生成下句话 (PAUSED -> GOD_INTERVENTION_PENDING)
 */
export type BattleStatus =
  | 'IDLE'                        // 空闲状态 - 等待开始
  | 'COMBAT_RUNNING'              // 战斗循环运行中 - NPC 按回合制自动发言
  | 'PAUSED'                     // 手动暂停 - 等待用户点击继续
  | 'AWAITING_LLM'                // 正在等待 LLM 生成内容
  | 'GOD_INTERVENTION_PENDING'    // 上帝指令待处理 - 显示指令，停止生成
  | 'PRE_TRIAL_PENDING'          // 预审法官审核中 - 玩家在回答选择题
  | 'AWAITING_USER_READ';         // 等待用户阅读 - 用于暂停后的阅读时间

/**
 * Aggression level - determines battle style
 */
export type AggressionLevel =
  | 'PEACEFUL'   // 爱和平，只有被打了才还手
  | 'NEUTRAL'    // 见机行事，正常逻辑
  | 'AGGRESSIVE' // 好战，喜欢主动攻击
  | 'MANIAC';    // 疯狗模式，无差别攻击，用词极度挑衅

/**
 * Battle stance - determines action in current turn
 * Set by Character Agent each turn, reset at end of round
 */
export type BattleStance = 'attack' | 'defend' | 'hide' | null;

/**
 * 预审法官的唯一输出标准（极简版）
 * v3.0: 替代 ClarificationResult，用于预审法官判定
 */
export interface PreTrialVerdict {
  status: 'PASS' | 'REJECT' | 'CLARIFY';
  clarify_type: 'TARGET' | 'DURATION' | 'INTENSITY' | null;
  reason?: string;
}

/**
 * 全局环境修饰器（生命周期版）
 * 替代现有的 GlobalEffect，支持回合递减
 */
export interface ActiveModifier {
  id: string;
  description: string;   // 如："天上下着大暴雨"
  turns_left: number;    // 剩余回合数，-1 为永久
  source: string;         // 来源指令，如："PLAYER_COMMAND"
  createdAt: number;
}

/**
 * Global effect from god commands
 * @deprecated 使用 ActiveModifier 替代
 */
export interface GlobalEffect {
  id: string;
  description: string;  // e.g., "说话带'痒死了'"
  remainingRounds: number | 'infinite';
  createdAt: number;
}

/**
 * Environmental effect
 */
export interface EnvironmentalEffect {
  id: string;
  type: string;       // e.g., "weather", "rule"
  description: string; // e.g., "天空正在下大雨"
  remainingRounds: number | 'infinite';
  createdAt: number;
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
 * Log entry type
 */
export type LogType =
  | 'NORMAL'       // 普通对话
  | 'SYSTEM'       // 系统动作
  | 'NARRATIVE'    // DM 旁白（第三人称动作描写）
  | 'GOD_COMMAND'   // 上帝干预指令
  | 'EVENT'       // 战场事件
  | 'TIMELINE_DIVIDER'; // 时间线分隔（上帝指令干预时）

/**
 * Action Queue Item (v4.0 纯正消费者模式)
 */
export interface ActionItem {
  id: string;
  type: 'CHAR_SPEECH' | 'JUDGE_RESULT' | 'TURN_END' | 'ENVIRONMENT_EVENT';
  data: any;    // 依 type 决定: BattleResponse, JudgeVerdict 等
}

/**
 * Battle entity statistics (战斗统计数据)
 * 用于 MVP 评选和结算显示
 */
export interface BattleEntityStats {
  damageDealt: number;      // 造成的总伤害
  damageTaken: number;     // 承受的总伤害
  healingReceived: number; // 接受的总治疗量
}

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
  aggressionLevel?: AggressionLevel; // 好战程度
  stance?: BattleStance; // 本回合的战斗姿态（attack/defend/hide），每回合重置
  hasBegged?: boolean;    // 是否已在本场战斗中乞讨过（残血角色选择 defend/hide 后锁定）
  isAlive: boolean;    // 是否存活
  buffs: Buff[];       // 增益效果
  stats: BattleEntityStats; // 战斗统计数据
}

/**
 * Buff/Debuff effect types
 */
export type BuffType = 'TAUNT' | 'ATK_UP' | 'DEF_UP' | 'HEAL_OVER_TIME';

/**
 * Buff/Debuff effect
 */
export interface Buff {
  id: string;
  type: BuffType;
  value?: number;  // 效果数值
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
  status: 'PENDING' | 'PROCESSED' | 'CLARIFYING' | 'CONFIRMED';
  // 结构化参数（由意图澄清系统生成）
  structured_params?: {
    action_type: string;
    target_id?: string;
    value_tier?: string;
    duration?: number;
    flavor_text?: string;
    [key: string]: unknown;
  };
  // 触发回合（自动注入）
  trigger_round?: number;
  // 意图澄清问题列表
  clarification_questions?: ClarificationQuestion[];
}

/**
 * 意图澄清问题选项
 */
export interface ClarificationOption {
  id: string;
  text: string;
  description?: string;
  value?: unknown;
}

/**
 * 意图澄清问题
 */
export interface ClarificationQuestion {
  id: string;
  question: string;
  options: ClarificationOption[];
  required?: boolean;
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
  requiredActors: number;  // 出场人数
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
  periodicBriefings: PeriodicBriefing[];
  finalReport: FinalReport | null;
  isGeneratingBriefing: boolean;
  isGeneratingFinalReport: boolean;
}

// =============================================================================
// Reporter Types (战中/战后简报)
// =============================================================================

/**
 * Reporter result style
 */
export type ReporterStyle =
  | 'amused'       // 乐呵呵
  | 'shocked'      // 震惊
  | 'concerned'    // 担忧
  | 'gleeful'      // 幸灾乐祸
  | 'celebratory'  // 庆祝
  | 'disappointed'; // 失望

/**
 * Periodic briefing entry
 */
export interface PeriodicBriefing {
  id: string;
  roundCount: number;
  timestamp: number;
  headline: string;
  summary: string;
  style: ReporterStyle;
}

/**
 * Final report entry
 */
export interface FinalReport {
  id: string;
  timestamp: number;
  headline: string;
  summary: string;
  winner: string;
  mvp: string;
  highlightQuote: string;
  style: ReporterStyle;
}
