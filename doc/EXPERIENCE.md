# 经验教训文档 - Alien TV (Zog)

本文档记录开发过程中遇到的关键问题及解决方案，供团队成员参考。

---

## 2026-02-28: Buff 系统硬编码实现

### 问题背景
LLM（大语言模型）无法精准处理"Buff 状态"、"持续回合数"等游戏机制数值，经常产生幻觉（如Buff持续时间错误、效果数值计算错误）。

### 解决方案
将所有 Buff 逻辑从 LLM Prompt 转移到 TypeScript 硬编码运算。

### 关键决策

1. **Buff 类型定义**
   - 定义 `BuffType = 'TAUNT' | 'ATK_UP' | 'DEF_UP' | 'HEAL_OVER_TIME'`
   - 使用强类型避免字符串幻觉

2. **Store 状态管理**
   - `applyBuff`: 存在同类Buff时刷新持续时间，否则新增
   - `tickBuffs`: 回合结束时减少所有Buff持续时间并清理过期Buff

3. **战斗引擎拦截**
   - TAUNT: 强制攻击嘲讽者
   - ATK_UP: 伤害 x1.5
   - DEF_UP: 伤害 x0.5
   - HEAL_OVER_TIME: 每回合回复10%最大HP

4. **AI Prompt 简化**
   - 将Buff翻译为"情绪标签"推给AI
   - ATK_UP → "系统提示：你现在感觉力量爆棚，请在发言中表现出极度的狂妄！"
   - TAUNT → "系统提示：你现在是全场公敌，请在发言中疯狂嘲讽所有人！"

### 经济系统保护
- 预审法官新增拦截规则：禁止通过文本指令修改角色基础属性
- 只有TAUNT可通过文本指令触发（可自然叙事）
- 其他Buff必须通过游戏内道具系统获取

---

## 2026-02-28: 预审法官 UI 解耦

### 问题背景
Pre-Trial Judge LLM 输出了包含 `questions` 和 `options` 的复杂结构，但前端渲染逻辑与LLM输出强耦合，导致：
1. LLM 容易"脑补"选项内容
2. 前端无法灵活控制选项样式

### 解决方案
- LLM 只输出 `missing_info: 'TARGET' | 'DURATION' | 'NONE'`
- 前端根据 `missing_info` 动态生成选项
- TARGET 模式：从 store 读取存活实体列表
- DURATION 模式：硬编码 [1回合, 2回合, 3回合, 永久]

### 关键修复
- **逻辑穿透Bug**: 代码在检查clarification之前就添加了god command到队列
- 修复：先检查 `needsClarification`，只有为false时才添加到队列

---

## 2026-02-19: 伤害计算 De-AI-fication

### 问题背景
LLM 输出的伤害数值经常不合理（如平底锅拍一下扣1000血）。

### 解决方案
- LLM 只输出 `action_multiplier` (0.0-2.0)
- TypeScript 硬编码公式：`baseAtk * multiplier * diceRoll(0.8-1.2)`
- 根据 stance（attack/defend/hide）再进行判定

---

## 开发原则总结

1. **数值逻辑硬编码**: 所有游戏机制数值计算必须用 TypeScript，避免 LLM 幻觉
2. **LLM 只负责叙事**: LLM 输出自然语言，数值由前端/后端计算
3. **经济系统保护**: 任何绕过游戏机制的路径必须被拦截
4. **类型安全**: 使用 TypeScript 严格类型定义，减少运行时错误
