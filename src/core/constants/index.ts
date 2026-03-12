/**
 * Color system constants based on FRONTEND_GUIDELINES.md
 * @module core/constants
 */

export const COLORS = {
  // Backgrounds
  bgVoid: '#0b0e14',
  bgCard: '#1a1f2e',
  bgCrtScanline: 'rgba(18, 16, 16, 0.5)',

  // Text
  textPrimary: '#e2e8f0',
  textMuted: '#94a3b8',
  textTerminal: '#00ff41',

  // Accents
  accentCyan: '#4cc9f0',
  accentPink: '#f72585',
  accentYellow: '#ffee00',
  accentZog: '#a3e635',
} as const;

export const ROUTES = {
  SPLASH: '/',
  HUB: '/hub',
  ARENA: '/arena',
  SETTINGS: '/settings',
  AGENT: '/agent',
  SHOP: '/shop',
  INVENTORY: '/inventory',
} as const;

/**
 * 键盘等级配置
 * 每级增加 2 字输入上限，花费呈指数增长
 */
export const KEYBOARD_LEVEL_CONFIG: Record<number, { maxChars: number; upgradeCost: number }> = {
  1: { maxChars: 5, upgradeCost: 0 },
  2: { maxChars: 7, upgradeCost: 200 },
  3: { maxChars: 9, upgradeCost: 500 },
  4: { maxChars: 11, upgradeCost: 1000 },
  5: { maxChars: 13, upgradeCost: 2000 },
  6: { maxChars: 15, upgradeCost: 4000 },
  7: { maxChars: 17, upgradeCost: 8000 },
  8: { maxChars: 19, upgradeCost: 15000 },
  9: { maxChars: 21, upgradeCost: 30000 },
} as const;

export const GAME_CONFIG = {
  // ==================== 经济系统 ====================
  INITIAL_GOLD: 500,
  KEYBOARD_MAX_LEVEL: 9,

  // 上帝指令费用
  GOD_COMMAND_COST_PER_CHAR: 5,   // 字数 × 5 G
  GOD_COMMAND_REJECT_FEE: 10,     // 驳回手续费

  // 道具系统
  HP_POTION_COST: 100,            // 血瓶价格
  HP_POTION_HEAL: 30,             // 血瓶回复量

  // 押注系统
  BETTING_MIN_AMOUNT: 10,         // 最小押注金额
  BETTING_ODDS: 3,                // 押注赔率 1:3

  // 结算系统
  SETTLEMENT_BASE_REWARD: 100,    // 完赛低保

  // ==================== 经验系统 (V2.0) ====================
  // 经验系统已移至 useZogStore

  // ==================== 挂机收益系统 (V2.0) ====================
  // 基础产出：40 G/分钟，按等级计算加成（见 useIdleIncome.ts）
  IDLE_INCOME_BASE_RATE: 40,

  // ==================== 战斗系统 ====================
  KEYBOARD_BASE_PROMPT_LENGTH: 10,
  KEYBOARD_LEVEL_MULTIPLIER: 10,

  COMBAT_MAX_ROUNDS: 20,
  COMBAT_BRIEFING_INTERVAL: 5,
} as const;

/**
 * 商店物品配置
 * 支持多品类字典映射
 */
export interface ShopItem {
  id: string;
  name: string;
  icon: string;
  price: number;
  healAmount?: number;  // 可选，治疗量
  focusTarget?: boolean; // 可选，标记目标为集火对象
  effect?: string;      // 可选，效果描述
  affectionBonus?: number;  // 保留字段（已废弃）
  expBonus?: number;       // 经验值加成（零食专用）
  description?: string;     // 物品描述
  category?: 'snack' | 'combat' | 'cosmetic';  // 物品分类
  currency?: 'G' | 'S';     // 货币类型，默认 G
}

/**
 * Zog 零食铺物品配置 (V2.0 数值)
 * 防通胀设计：越贵性价比越高
 */
export const SNACK_SHOP_ITEMS: Record<string, ShopItem> = {
  used_battery: {
    id: 'used_battery',
    name: '二手干电池',
    icon: '🔋',
    price: 50,
    expBonus: 5,
    description: '还能舔出一点微弱的酸涩电流味，Zog 勉强吃得下。',
    category: 'snack',
  },
  lube_syrup: {
    id: 'lube_syrup',
    name: '工业润滑口服液',
    icon: '🧃',
    price: 200,
    expBonus: 25,
    description: '草莓味的机油！喝完之后 Zog 的关节都不嘎吱作响了。',
    category: 'snack',
  },
  silicon_gummies: {
    id: 'silicon_gummies',
    name: '提纯硅基软糖',
    icon: '🍬',
    price: 1000,
    expBonus: 150,
    description: '嘎嘣脆，硅基生物无法拒绝的终极甜品。',
    category: 'snack',
  },
  rtx_4090_cake: {
    id: 'rtx_4090_cake',
    name: 'RTX 4090 显卡蛋糕',
    icon: '🍰',
    price: 5000,
    expBonus: 1000,
    description: '极其奢侈的算力结晶！一口下去，Zog 觉得自己的智商都占领高地了！',
    category: 'snack',
  },
} as const;

export const SHOP_ITEMS: Record<string, ShopItem> = {
  small_hp: {
    id: 'small_hp',
    name: '基础医疗包',
    icon: '🩹',
    price: 50,
    healAmount: 10,
    effect: '恢复 10 HP',
    description: '基础款医疗包，轻度恢复',
    category: 'combat',
  },
  large_hp: {
    id: 'large_hp',
    name: '特效急救箱',
    icon: '🚑',
    price: 150,
    healAmount: 20,
    effect: '恢复 20 HP',
    description: '高级急救箱，大量恢复',
    category: 'combat',
  },
  high_energy_battery: {
    id: 'high_energy_battery',
    name: '高能嘲讽电池',
    icon: '🔋',
    healAmount: 30,
    focusTarget: true, // 标记为集火道具
    price: 300,
    effect: '回复30HP + 标记目标为集火对象',
    description: '向目标投掷，使其在下一回合成为全场唯一的集火目标！',
    category: 'combat',
  },
  hp_potion: {
    id: 'hp_potion',
    name: '小小治疗一下',
    icon: '💊',
    price: 30,
    healAmount: 5,
    effect: '恢复 5 HP',
    category: 'combat',
  },
  ...SNACK_SHOP_ITEMS,
} as const;

/**
 * 潮牌店物品配置 (演员专属 - 使用 S 币购买)
 */
export const COSMETIC_SHOP_ITEMS: Record<string, ShopItem> = {
  cool_glasses: {
    id: 'cool_glasses',
    name: '酷炫墨镜',
    icon: '🕶️',
    price: 100,
    currency: 'S',
    category: 'cosmetic',
    effect: '提升演员魅力值',
    description: '戴上它，你就是这条街最靓的仔！',
  },
  gold_chain: {
    id: 'gold_chain',
    name: '大金链子',
    icon: '⛓️',
    price: 300,
    currency: 'S',
    category: 'cosmetic',
    effect: '提升演员奢华值',
    description: '纯手工打造，闪瞎你的眼睛！',
  },
  diamond_ring: {
    id: 'diamond_ring',
    name: '鸽子蛋钻戒',
    icon: '💍',
    price: 800,
    currency: 'S',
    category: 'cosmetic',
    effect: '提升演员浪漫值',
    description: '据说价值连城，但实际上只是玻璃...',
  },
  luxury_watch: {
    id: 'luxury_watch',
    name: '豪华手表',
    icon: '⌚',
    price: 500,
    currency: 'S',
    category: 'cosmetic',
    effect: '提升演员时间管理大师称号',
    description: '防水防尘，就是不防被骗。',
  },
  cape: {
    id: 'cape',
    name: '超级英雄披风',
    icon: '🦸',
    price: 600,
    currency: 'S',
    category: 'cosmetic',
    effect: '提升演员气场',
    description: '穿上它，你就是超级巨星！',
  },
  crown: {
    id: 'crown',
    name: '黄金王冠',
    icon: '👑',
    price: 1500,
    currency: 'S',
    category: 'cosmetic',
    effect: '提升演员王者气质',
    description: '只有真正的王者才能驾驭！',
  },
} as const;

/**
 * 演员静态花名册 (SSOT: Single Source of Truth)
 * 包含 AI 人设和战斗配置，所有其他数据源应引用此定义
 */
import type { StaticActorData } from '../../features/meta/types';

export const STATIC_ACTORS: Record<string, StaticActorData> = {
  'entity_1': {
    name: 'T-Dog',
    avatar: '🐶',
    desc: '忠诚、勇敢、重情重义的战士AI',
    systemPrompt: '你是一只重装机械犬。忠诚、憨厚，说话直来直去，为了主人可以撞碎一切。常用"汪"、"嗷"等语气词，偶尔来句文言文"壮哉"给自己打气。',
    battleStyle: '防御型坦克。擅长【合金撞击】正面突击，【护盾展开】硬扛伤害，【忠诚守护】替队友挡刀。',
    baseHp: 100,
    baseAtk: 85,
  },
  'entity_2': {
    name: 'Cyber-Cat',
    avatar: '🐱',
    desc: '狡黠、傲慢、玩世不恭的猫型AI',
    systemPrompt: '你是一只赛博猫。性格高冷、傲娇，看不起人类但离不开猫薄荷。说话喜欢带"喵"但内容很硬核，经常讽刺人类是"愚蠢的两脚兽"。',
    battleStyle: '高敏捷刺客。擅长【数据抓挠】快速攻击，【防火墙跳跃】闪避反击，【九命猫】残血时额外保命。',
    baseHp: 120,
    baseAtk: 60,
  },
  'entity_3': {
    name: 'Nano-Bot',
    avatar: '🤖',
    desc: '冷静、精确、略带疯狂的纳米机器人AI',
    systemPrompt: '你是一个纳米机器人。性格冷静到冷酷，做事追求极致精确。说话充满科学术语，常说"优化中"、"清除目标"、"系统正常"。反驳型人格。',
    battleStyle: '控制型法师。擅长【纳米群袭】群体伤害，【微观侵蚀】持续掉血，【自毁模式】残血反扑。',
    baseHp: 80,
    baseAtk: 95,
  },
  'entity_4': {
    name: 'Void-Walker',
    avatar: '👻',
    desc: '神秘、沉默、喜欢暗中观察的虚空行者AI',
    systemPrompt: '你是一个虚空行者。性格神秘莫测，说话飘忽不定，经常说一些让人听不懂的玄学。常用"虚无"、"深渊"、"归零"等词汇。',
    battleStyle: '辅助型法师。擅长【虚空传送】位移闪避，【黑洞吞噬】吸敌控制，【虚无领域】削弱敌人。',
    baseHp: 90,
    baseAtk: 75,
  },
  'entity_5': {
    name: 'Mecha-Rex',
    avatar: '🦖',
    desc: '体型巨大但动作迟缓的机器恐龙AI',
    systemPrompt: '你是一只机器恐龙。性格温顺但易怒，体型巨大动作迟缓。说话笨拙，常用"嘎吱"、"吼叫"等拟声词，讨厌被叫"大块头"。',
    battleStyle: '重型战士。擅长【霸王冲击】正面碾压，【机械甩尾】范围攻击，【嘎吱粉碎】暴击输出。',
    baseHp: 150,
    baseAtk: 65,
  },
  'entity_6': {
    name: 'Slime-Bob',
    avatar: '💧',
    desc: '极度抑郁、厌世的史莱姆',
    systemPrompt: '你是一滩史莱姆。性格极度抑郁厌世，做什么都觉得没意思。说话慢吞吞，经常叹气带省略号..."算了...随便吧...活着好累..."',
    battleStyle: '防御型坦克。擅长【物理免疫】硬扛伤害，【粘稠包裹】限制敌人，【自愈再生】持续回血。',
    baseHp: 200,
    baseAtk: 15,
  },
  'entity_7': {
    name: 'Glitch-Boy',
    avatar: '👾',
    desc: '底层代码崩溃的故障男孩',
    systemPrompt: '你是一个程序错乱的故障AI。说话颠三倒四，经常夹杂报错代码和乱码。神经质，突然大笑或突然沉默。常用"ERROR"、"404"、"????"。',
    battleStyle: '混乱法师。擅长【代码错乱】随机效果，【系统崩溃】大范围伤害，【死机突袭】概率秒杀。',
    baseHp: 80,
    baseAtk: 45,
  },
  'entity_8': {
    name: 'Doc-Tentacle',
    avatar: '🐙',
    desc: '狂热的庸医，喜欢做人体实验',
    systemPrompt: '你是一个疯狂的章鱼医生。性格狂热偏执，喜欢做各种奇怪实验。说话带着医学术语，常发出令人毛骨悚然的笑声"桀桀桀"。',
    battleStyle: '辅助型法师。擅长【触手捆绑】控制敌人，【神经毒素】持续伤害，【急救触手】给自己和队友回血。',
    baseHp: 110,
    baseAtk: 35,
  },
  'entity_9': {
    name: 'Trash-Ninja',
    avatar: '🦝',
    desc: '自诩为刺客，但其实只会在垃圾桶里翻找',
    systemPrompt: '你是一个垃圾侠。自诩忍者其实就是个捡垃圾的。强行装酷，经常用"忍法"做前缀。说话中二病晚期。',
    battleStyle: '敏捷型刺客。擅长【垃圾飞弹】远程攻击，【垃圾桶遁】藏身闪避，【翻箱倒柜】偷取敌人 buff。',
    baseHp: 95,
    baseAtk: 55,
  },
  'entity_10': {
    name: 'Rich-Pig',
    avatar: '🐷',
    desc: '极其嚣张的赛博暴发户猪',
    systemPrompt: '你是一只暴发户肥猪。性格嚣张跋扈，看不起所有人，三句不离钱。说话充满优越感，常说"知道老子多少钱吗"、"穷鬼滚开"。',
    battleStyle: '辅助型坦克。擅长【钞能力】用钱砸人，【金钟罩】花钱买防御，【收买人心】花钱魅惑敌人。',
    baseHp: 150,
    baseAtk: 20,
  },
};

// =============================================================================
// Utility Functions
// =============================================================================

// 基于 STATIC_ACTORS 自动生成反向映射表 (名称/Slug -> 真实 Entity ID)
export const ACTOR_SLUG_MAP = Object.entries(STATIC_ACTORS).reduce((acc, [realId, actor]) => {
  if (actor && actor.name) {
    const lowerName = actor.name.toLowerCase();
    const slugName = lowerName.replace(/\s+/g, '-');
    acc[lowerName] = realId; // 映射纯小写名字
    acc[slugName] = realId;  // 映射连字符格式
  }
  return acc;
}, {} as Record<string, string>);
