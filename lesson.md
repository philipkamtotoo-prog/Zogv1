# Zog 项目开发规则与教训记录

## 项目基本信息

- **项目名称**: Alien TV (Zog AI Battle Game)
- **技术栈**: React 19 + TypeScript + Vite + Tailwind CSS v4 + Zustand 5
- **Node.js 版本**: v24.13.0
- **@tailwindcss/node 版本**: v4.1.18

---

## 开发规则

### 代码规范
1. 使用 Tailwind CSS v4 语法
2. Zustand 采用 Slices 模式组织 Store
3. 组件采用 Feature-based 目录结构
4. 常量统一放在 `src/core/constants/index.ts`

### 交流规则
1. 每次交流以"大葱你好"开头
2. 编写代码前先描述方案并等待批准
3. 需求不明确时先提问澄清

### 文件修改规则
1. 修改超过3个文件时，需分解成更小任务
2. 每次纠正后更新本文件
3. 项目关键信息变更时更新 claude.md

---

## 1. 核心渲染原则 (The "White Screen" Law)

- **严禁混用：** Pixi.js 的 `<Stage>` 内部 **严禁** 出现任何 HTML 标签（如 `<div>`, `<span>`, `<button>`）。这会导致严重的 Invariant Violation 白屏错误。
- **正确架构：** 采用"三明治架构"：
  - 底层：`<Stage>` (Pixi Canvas) 只负责渲染粒子、特效、Shader。
  - 上层：绝对定位的 `<div>` (HTML Overlay) 负责渲染 UI、文本、按钮和 Zog 角色本身。
- **Zog 的实现：** Zog 目前是一个 HTML 组件 (`<ZogCharacter />`)，必须放在 DOM 层，**不能** 放进 Canvas 层。

---

## 2. 状态管理 (Zustand Best Practices)

- **循环依赖防御：** 在 Slice 内部需要调用其他 Store 时，**必须** 在 Action 函数内部使用 `useSomeStore.getState().action()` 动态调用。**严禁** 在模块顶层直接解构 Store。
- **持久化策略：** 只有 `resourceSlice` (金币) 和 `zogSlice` (好感度) 需要 Persist。`battleSlice` (战斗) 不需要存盘，刷新即重置。

---

## 3. 技术栈版本 (Strict Versions)

- **React:** 必须使用 React 18+ (Functional Components + Hooks)。严禁使用 Class Component。
- **Pixi:** 使用 `@pixi/react` v7+ 语法。
- **Tailwind:** 样式优先使用 Tailwind Utility Classes。

---

## 4. 代码洁癖与注释规范

### 4.1 文件头注释 (File Header)

每个 `.js/.jsx/.ts/.tsx` 文件开头必须说明该文件的作用、所属模块。

```javascript
/**
 * BattleAdapter.js - 新旧架构桥接适配器
 * @module core/adapters
 */
```

### 4.2 JSDoc 标准

所有的 Interface, Function, Component 必须有 JSDoc 注释。

- **函数注释：** 解释 `@param` 和 `@return`。
- **关键逻辑注释：** 如果逻辑复杂（比如伤害计算、状态机流转），必须在代码内部写 `// Why: ...` 注释，解释**为什么要这么写**，而不仅仅是写了什么。

```javascript
/**
 * 计算伤害值
 * @param {number} baseAtk - 基础攻击力
 * @param {number} targetDef - 目标防御力
 * @param {boolean} isCritical - 是否暴击
 * @returns {number} 最终伤害值
 */
function calculateDamage(baseAtk, targetDef, isCritical) {
  const damage = (baseAtk * (1 - targetDef / 100));
  // Why: 暴击伤害设为 1.5 倍，保持战斗平衡性
  return isCritical ? damage * 1.5 : damage;
}
```

### 4.3 TODO 标记

暂时未实现的功能，必须标记 `// TODO: [Feature] - Pending implementation`

```javascript
// TODO: Agent Memory - 后续实现长期记忆持久化
```

---

## 5. 防呆机制 (Safety Nets)

### 5.1 渲染隔离

**再次强调，绝不允许把 DOM 元素写进 Pixi `<Stage>` 里。** 每次写 `GameCanvas` 相关代码时，请先自查这一点。

### 5.2 React 规范

- ❌ 严禁使用 `componentWillMount` 等过时生命周期。
- ✅ 必须使用 `useEffect`, `useCallback` 等 Hooks。
- ✅ 严格检查 `useEffect` 的依赖数组，防止死循环。

### 5.3 类型安全

- 严禁使用 `any`。
- 如果类型推断困难，请定义一个临时的 Interface 或使用 `unknown` 类型。

---

## 教训记录 (Lessons Learned)

### 2026-02-18

#### Bug 1: 上帝指令被 Slice 内部吞掉

**问题**：`processNextGodCommand` 在 `nextTurn()` 内部被调用，直接清空了队列，导致外部 Game Loop 读取时队列为空。

**修正**：
- 删除 `processNextGodCommand`
- 新增 `consumeGodCommand(id: string)` - 只有当外部 Game Loop 明确表示"已发送给 AI"后才移除
- `addGodCommand` 仍然立即在日志显示"指令已发送"，但保留指令在队列中

#### Bug 2: nextTurn 递归死循环风险

**问题**：使用 `get().nextTurn()` 递归跳过死者，可能导致栈溢出。

**修正**：
- 在 `nextTurn()` 开头先检查胜负条件（只剩1人存活？全员阵亡？）
- 使用 `while` 循环寻找下一个存活者
- 检测绕一圈后进入新回合

#### Bug 3: 回合索引逻辑脆弱

**修正**：使用模运算
```typescript
const nextIndex = (currentSpeakerIndex + 1) % turnOrder.length;
if (nextIndex <= currentSpeakerIndex) {
  roundCount++; // 新回合
}
```

**Why**: `nextIndex === 0` 的判断有漏洞。当 `turnOrder[0]` 的角色死亡时，while 循环会跳过它，导致 `nextIndex` 永远不等于 0，无法触发新回合。

正确做法是比较索引关系：`nextIndex <= currentSpeakerIndex` 表示绕了一圈。

#### Feature: Mock Battle Loop 实现

**实现要点**：
- `mockGenerateTurn()` 异步函数，模拟 AI 响应
- 检查 `godCommandQueue`，如果有指令生成特殊 Log 并调用 `consumeGodCommand`
- 随机攻击造成 10-30 伤害
- 生成随机战斗台词
- 最后调用 `nextTurn()` 推进回合

**UI 集成要点**：
- `useEffect` 监听 `currentSpeakerId` 变化
- 设置 `setTimeout(1500ms)` 模拟 AI 思考时间
- 自动模式：可选开关，持续调用 `mockGenerateTurn()`

#### Bug 4: generateTurn 无异常处理导致游戏卡死

**问题**：`generateTurn()` 没有 try-catch 保护，LLM 返回非 JSON 格式时函数崩溃，`nextTurn()` 永远不执行，游戏卡死。

**修正**：添加 try-catch，并使用"保底演出"策略：
- catch 块生成默认响应，而非打印错误
- 台词：`(...似乎被干扰了...) 呃... 刚刚信号不好`
- 动作：`* 尴尬地挠了挠头 *`
- 伤害：10 点保底伤害
- 日志类型：使用 `NORMAL` 而非 `SYSTEM`

**Why**: 这样玩家只会觉得角色"发呆了一下"，而不是游戏崩溃。

**经验教训**：

| 问题 | 原因 | 教训 |
|------|------|------|
| 异常导致函数中断 | 无 try-catch | 必须保护所有异步调用 |
| nextTurn() 不执行 | 异常跳过了代码路径 | 无论成功失败都要推进回合 |
| 错误提示体验差 | 用 SYSTEM 类型红色日志 | 玩家以为是游戏坏了 |

### 2026-02-17
- **问题**: 无（项目初始化阶段）
- **规则**: 遵守上述开发规则