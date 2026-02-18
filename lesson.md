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

### 2026-02-17
- **问题**: 无（项目初始化阶段）
- **规则**: 遵守上述开发规则