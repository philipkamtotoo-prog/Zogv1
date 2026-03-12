/**
 * Mock Data for Battle System
 * IMPORTANT: MOCK_ENTITIES has been deprecated.
 * All actor data now comes from STATIC_ACTORS in src/core/constants/index.ts
 * @module features/battle
 */
import type { BattleScenario, BattleMutation } from './types';

export const MOCK_SCENARIOS: BattleScenario[] = [
  {
    id: 'tiktok_battle',
    name: 'TikTok 流量战',
    description: '5 个 AI 抢占流量',
    requiredActors: 5,
    winCondition: 'HP',
    rules_prompt: '',
    initial_state: {},
  },
  {
    id: 'island_survival',
    name: '荒岛大逃杀',
    description: '只有木头和渡渡鸟的小岛',
    requiredActors: 5,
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
    requiredActors: 3,
    winCondition: 'LUCK',
    rules_prompt: '',
    initial_state: {},
  },
];

export const MOCK_MUTATIONS: BattleMutation[] = [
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
