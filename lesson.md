# Zog 项目开发规则与教训记录

## 项目基本信息

- **项目名称**: Alien TV (Zog AI Battle Game)
- **技术栈**: React 19 + TypeScript + Vite + Tailwind CSS v4 + Zustand 5

---

## 1. 核心状态机（最重要！）

### 1.1 战斗阶段 (phase)

| 值 | 说明 |
|---|---|
| DRAFTING | 选人/选秀阶段 |
| SETUP | 场景/变异选择阶段 |
| FIGHTING | 战斗进行中 |
| SETTLEMENT | 结算阶段 |

### 1.2 战斗状态 (battleStatus)

| 值 | 说明 |
|---|---|
| IDLE | 空闲 |
| COMBAT_RUNNING | 战斗运行中 |
| AWAITING_LLM | 等待 LLM 响应 |
| GOD_INTERVENTION_PENDING | 上帝干预待处理中 |
| PAUSED | 暂停 |

### 1.3 时间线版本 (timelineVersion)

- 每次上帝指令输入时递增
- 用于检测世界线变化，防止旧响应被应用
- 核心文件：`BattleScreen.tsx` runCycle 函数

---

## 2. 上帝指令处理流程（关键！）

### 2.1 完整流程

```
用户输入指令
    ↓
handleGodPromptSubmit (BattleScreen.tsx)
    ↓
预扣款 + 递增 timelineVersion ← 关键：时间线阻断
    ↓
调用 llmClient.clarifyIntent() 验证指令
    ↓
┌─ 拒绝 → 退款，显示拒绝日志
└─ 有效 → addGodCommand() 入队
    ↓
resumeBattle() 恢复战斗
    ↓
触发 battle:resume 事件
    ↓
runCycle 开始新循环
```

### 2.2 时间线阻断机制 (Double-Check)

在 `runCycle` 中实现三重检查（任何一处版本变化都抛弃旧响应）：

```typescript
// 检查 A：await fetchTurnData() 后立即检查
const versionAfterFetch = useBattleStore.getState().timelineVersion;
if (timelineSnapshot !== versionAfterFetch) {
  useBattleStore.setState({ battleStatus: 'COMBAT_RUNNING' });
  return;
}

// 检查 B：applyTurnResult() 前再次检查
const versionBeforeApply = useBattleStore.getState().timelineVersion;
if (timelineSnapshot !== versionBeforeApply) {
  useBattleStore.setState({ battleStatus: 'COMBAT_RUNNING' });
  return;
}

// 检查 C：阅读时间后检查
const versionAfterReading = useBattleStore.getState().timelineVersion;
if (timelineSnapshot !== versionAfterReading) {
  useBattleStore.setState({ battleStatus: 'COMBAT_RUNNING' });
  return;
}
```

### 2.3 日志过滤逻辑

当 `godCommandQueue.length > 0` 时（存在未处理的上帝指令），**跳过以下所有日志**：

| 日志类型 | 代码位置 | 条件 |
|----------|----------|------|
| 角色对话 | battleSlice.ts:1110 | `currentQueue.length === 0` |
| 旁白描述 | battleSlice.ts:1124 | `currentQueue.length === 0` |
| 伤害日志 | battleSlice.ts:1200 | `currentQueue.length === 0` |
| 和平日志 | battleSlice.ts:1208 | `currentQueue.length === 0` |

**只保留显示**：`✨ 上帝降临: xxx` - 指令生效日志

---

## 3. runCycle 串行循环

### 3.1 核心逻辑

```
runCycle() {
  1. 检查终局条件（只剩1人/全灭）→ 暂停
  2. 检查 phase === 'FIGHTING'
  3. 检查 battleStatus === 'PAUSED' → 返回等待
  4. 检查当前发言者是否存活 → 不存活则 nextTurn()
  5. 检查 LLM 就绪
  6. 检查暂存数据 → 有则应用后等待
  7. 检查暂停 → 跳过
  8. 设置 AWAITING_LLM 状态
  9. 拍 timelineSnapshot 快照
  10. await fetchTurnData()
  11. 【检查 A】版本校验 → 不通过则抛弃
  12. 【检查】暂停状态 → 暂存数据返回
  13. 【检查 B】版本校验 → 不通过则抛弃
  14. applyTurnResult()
  15. 等待 UI 渲染 (500ms)
  16. 等待阅读时间 (动态计算)
  17. 【检查 C】版本校验 + 暂停检查
  18. runCycle() 继续下一轮
}
```

### 3.2 状态转换图

```
开始战斗 → startFighting() → phase='FIGHTING', battleStatus='COMBAT_RUNNING'
    ↓
触发 battle:start 事件
    ↓
runCycle() 开始循环
    ↓
LLM 请求中 → battleStatus='AWAITING_LLM'
    ↓
LLM 响应 → 应用结果 → battleStatus='COMBAT_RUNNING'
    ↓
用户暂停 → pauseBattle() → battleStatus='PAUSED'
    ↓
用户恢复 → resumeBattle() → battleStatus='COMBAT_RUNNING' → 触发 battle:resume
```

---

## 4. applyTurnResult 核心逻辑

### 4.1 执行顺序

```typescript
applyTurnResult(response) {
  1. 获取当前 speaker
  2. 保存 stance（战斗姿态）
  3. 处理上帝指令 → 添加 "✨ 上帝降临" 日志
  4. 清空 godCommandQueue
  5. 【条件】添加角色对话（无上帝指令时）
  6. 【条件】添加旁白描述（无上帝指令时）
  7. 应用伤害计算
  8. 【条件】添加伤害日志（无上帝指令时）
  9. 【条件】添加和平日志（无上帝指令时）
  10. 处理状态更新
  11. nextTurn() 推进回合
}
```

### 4.2 上帝指令存在时的行为

当 `currentQueue.length > 0` 时：
- ✅ 显示 "✨ 上帝降临" 日志
- ❌ 跳过角色对话
- ❌ 跳过旁白
- ❌ 跳过伤害日志
- ❌ 跳过和平日志
- ✅ 继续执行 nextTurn()

---

## 5. 暂停机制要点

### 5.1 暂停时允许的操作

- ✅ 输入上帝指令（已修复）
- ✅ 查看战斗状态
- ❌ 自动循环

### 5.2 暂停恢复后的流程

```
用户点击 RESUME
    ↓
battleStatus = 'COMBAT_RUNNING'
    ↓
触发 battle:resume 事件
    ↓
runCycle() 被调用
    ↓
检查 timelineVersion 是否变化
    ↓
如果变化 → 抛弃旧响应，重新生成
```

---

## 6. 核心文件索引

| 文件 | 职责 |
|------|------|
| battleSlice.ts | 状态管理、applyTurnResult、nextTurn |
| BattleScreen.tsx | runCycle 循环、UI 渲染、事件处理 |
| battleEngine.ts | fetchTurnData、LLM 调用、上下文构建 |
| client.ts | LLM 客户端、响应解析 |

---

## 7. 交流规则

1. 每次交流以"大葱你好"开头
2. 编写代码前先描述方案并等待批准
3. 需求不明确时先提问澄清

---

## 8. Bug 修复记录

### 8.1 上帝指令后对话重复打印 (2026-02-25)

**问题**：有上帝指令时，LLM 生成的对话仍被打印

**修复**：在 applyTurnResult 中添加 `currentQueue.length === 0` 条件

### 8.2 timelineVersion 拦截失效 (2026-02-25)

**问题**：暂停/恢复后，旧响应绕过版本校验

**修复**：实现三重检查（A/B/C）+ 状态重置

### 8.3 暂停时无法输入上帝指令 (2026-02-25)

**问题**：输入框被 isPaused 禁用

**修复**：移除 BattleScreen.tsx 中的 isPaused 禁用条件
