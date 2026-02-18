# PROJECT_MAP.md

## 1. 系统架构概览 (System Architecture)

**核心理念**: 采用 React + Zustand 进行状态管理。数据流分为 "Zog生活圈" (Living Room) 和 "星际斗兽场" (Arena) 两个主要闭环，通过 "经济系统" (Economy) 进行连接。

**技术栈**:

* **Frontend**: React, Tailwind CSS, Framer Motion (动画)
* **State Management**: Zustand (切片模式/Slices Pattern)
* **AI Integration**: Vercel AI SDK / LangChain (用于处理流式对话和 Function Calling)
* **Storage**: IndexDB / LocalStorage (本地持久化)

---

## 2. Zustand Store 拆分 (Store Slices)

为了保持代码的可维护性，我们将 Store 拆分为以下 5 个独立的 Slice：

### 2.1. `PlayerSlice` (玩家与经济核心)

*管理全局用户状态、资源与解锁进度。*

* **核心字段**:
  * `gold` (number): 金币数量。
  * `keyboardLevel` (number): 键盘等级 (决定 Prompt 字数上限)。
  * `crtLevel` (number): 显示器等级 (决定可视化的丰富程度)。
  * `inventory` (array): 拥有的道具列表 (如：高级投掷物、装饰品)。
  * `statistics` (object): 统计数据 (累计观战时长、干预成功次数)。
* **主要 Action**:
  * `addGold(amount, source)`: 增加金币 (记录来源用于分析)。
  * `spendGold(amount)`: 消耗金币。
  * `upgradeEquipment(type)`: 升级键盘或显示器。

### 2.2. `ZogSlice` (陪伴与生活系统)

*管理 Zog 的行为状态机与好感度。*

* **核心字段**:
  * `affection` (number): 好感度数值 (0-100)。
  * `currentActivity` (enum): 当前状态 ('IDLE', 'SLEEP', 'WORK', 'WALK')。
  * `focusMode` (boolean): 是否开启专注模式。
  * `walkState` (object):
    * `startTime` (timestamp): 出门时间。
    * `expectedReturnTime` (timestamp): 预计回家时间。
    * `pendingRewards` (object): 待领取的照片或日记。
  * `chatHistory` (array): 与 Zog 的闲聊记录。
* **主要 Action**:
  * `interact(type)`: 喂食、摸头 (增加好感)。
  * `startWalk()` / `completeWalk()`: 开始/结束外出。
  * `toggleFocusMode()`: 切换专注状态。

### 2.3. `ArenaDraftSlice` (备战与配置)

*管理战斗开始前的抽卡、注入与下注。*

* **核心字段**:
  * `draftMode` (enum): 'DIRECTOR' (导演/免费) | 'REALTIME' (极客/API Key)。
  * `availableAgents` (array): 当前抽到的 5 张角色卡 (暂存区)。
  * `selectedScenario` (string): 当前选择的剧本 ID。
  * `activeMutations` (array): 生效的全局变异 (如 "全员结巴")。
  * `bettingSlip` (object): 下注单 (目标 Agent ID, 金额, 赔率)。
  * `agentConfigs` (map): 最终确定的 5 个 Agent 数据：
    * `id`: 唯一标识。
    * `baseStats`: { hp, atk, luck }。
    * `userInjection`: 用户输入的 Prompt 字符串。
* **主要 Action**:
  * `rerollAgents()`: 重新抽取角色 (消耗金币)。
  * `injectPrompt(agentId, prompt)`: 注入用户指令。
  * `placeBet(agentId, amount)`: 下注。

### 2.4. `CombatSlice` (战斗运行时)

*管理战斗过程中的实时数据流、日志与干预。*

* **核心字段**:
  * `combatStatus` (enum): 'PREPARING', 'FIGHTING', 'PAUSED', 'ENDED'。
  * `roundCount` (number): 当前回合数。
  * `agentsRuntime` (map): 战斗中的 Agent 实时状态 (当前 HP, Buffs, 是否存活)。
  * `battleLogs` (array): 战斗日志流 (用于打字机显示)。
    * `speakerId`: 发言者。
    * `content`: 对话内容。
    * `action`: 动作描述。
    * `timestamp`: 时间。
  * `godPromptQueue` (array): 待处理的用户干预指令。
  * `radioContent` (string): 当前播放的填场段子 (当 AI 生成延迟时显示)。
* **主要 Action**:
  * `appendLog(log)`: 写入新的对话。
  * `applyDamage(targetId, amount)`: 扣血逻辑。
  * `submitIntervention(prompt)`: 提交上帝捣乱指令。

### 2.5. `SettingsSlice` (系统配置)

* **核心字段**:
  * `apiConfig` (object): { provider, apiKey, model }。
  * `volume` (number): 音量。
  * `language` (string): 界面语言。

---

## 3. 组件规划 (Component Architecture)

### 3.1. Layout & Common

* `AppContainer`: 主容器，负责 CRT 滤镜效果叠加。
* `Navigation`: 顶部/底部导航 (切换客厅/电视)。
* `CoinWidget`: 金币余额展示组件 (带动画)。

### 3.2. Scene: Living Room (客厅)

* `RoomBackground`: 交互式背景 (点击区域)。
* `ZogAvatar`: Zog 的 Live2D 或帧动画组件 (根据 `currentActivity` 切换动画)。
* `ApplianceTrigger`: 互动物品 (冰箱、收音机、沙发)。
* `ChatSidebar`: 侧边栏聊天窗口 (MessageList, InputBox)。
* `WalkStatusPanel`: 外出倒计时面板。

### 3.3. Scene: The Arena (电视机)

* **Phase 1: Setup (备战)**
  * `AgentDraftCard`: 角色卡片 (包含立绘、数值条、注入输入框)。
  * `MutationSelector`: 变异三选一模态框。
  * `ScenarioPicker`: 场景选择器。
  * `BettingPanel`: 下注控制台。
* **Phase 2: Combat (战斗)**
  * `TVFrame`: 电视机外框装饰。
  * `BattleScreen`: 绿字终端显示区域 (TypewriterEffect)。
  * `AgentStatusGrid`: 5 个角色的实时状态栏 (血条、头像状态)。
  * `InterventionDock`: 底部常驻栏 (上帝 Prompt 输入框、投掷物快捷键)。
  * `RadioTicker`: 底部滚动新闻条 (填充等待时间)。
* **Phase 3: Settlement (结算)**
  * `BattleReportCard`: 战报展示 (AI 生成的简笔画 + 总结)。
  * `RewardAnimation`: 金币结算动画。

---

## 4. 核心逻辑流 (Core Logic Flows)

### 4.1. 战斗循环 (The Combat Loop)

1. **Init**: `CombatSlice` 从 `ArenaDraftSlice` 读取配置，初始化 `agentsRuntime`。
2. **Turn**:
   * 前端调用 LLM API，发送完整 Context (System Prompt + History + User Intervention)。
   * `RadioSlice` 开始播放填充段子。
   * 接收到 LLM 响应 -> 停止 Radio -> 解析响应 (JSON/Regex) -> 提取对白与数值变化。
   * 更新 `CombatSlice` (扣血、Log)。
3. **Check**: 检查是否有 Agent HP <= 0 或只剩一人 -> 触发 `Settlement`。

### 4.2. 上帝干预 (God Prompt)

1. 用户在 `InterventionDock` 输入文本。
2. 检查 `PlayerSlice.keyboardLevel` 是否允许该长度。
3. 前端将 Prompt 包装为 `[System Event: Users throws piano at Agent 3]`。
4. 推入 `CombatSlice.godPromptQueue`。
5. 下一轮 LLM 请求时，强制插入该 Event 到 Context 末尾。

### 4.3. 经济挂机 (Passive Income)

1. `useEffect` 监听 `CombatSlice.combatStatus`。
2. 若状态为 'FIGHTING'，设置 `setInterval` 每秒调用 `PlayerSlice.addGold(1)`。
