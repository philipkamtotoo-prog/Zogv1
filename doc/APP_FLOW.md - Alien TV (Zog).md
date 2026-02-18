# APP_FLOW.md - Alien TV (Zog)

## 1. 原则 (Principles)

- **无死胡同原则**：任何错误状态（API 失败、网络断开）必须提供“重试”或“返回”按钮，严禁无限 Loading。

- **状态持久化**：用户刷新页面后，必须停留在上次的界面（Hub 或 Arena），且 Zog 的好感度和金币数不丢失。

## 2. 路由结构 (Route Structure)

- `/` (Root): 引导页 / 信号连接检查

- `/hub`: 客厅 (Zog 互动主场景)

- `/arena`: 星际斗兽场 (战斗核心流)

- `/overlay/settings`: 设置弹窗 (全局覆盖)

## 3. 详细流程 (Step-by-Step Flows)

### 3.1 启动流程 (Initialization)

- **Trigger**: 用户打开应用。

- **Screen**: `SplashSceen` (显示 "Connecting to Doda Planet...")

- **Logic**:
  
  1. 检查 `localStorage` 是否有 `save_data`。
  
  2. **IF** 无存档 -> 初始化默认数据 (Gold: 0, Affection: 0) -> 导航至 `/hub`。
  
  3. **IF** 有存档 -> 加载数据 -> 导航至 `/hub`。

- **Error**: 若数据损坏 -> 弹出 "Corrupted Signal" 弹窗 -> 按钮 "Reset Universe" (重置存档)。

### 3.2 客厅互动 (The Hub)

- **Screen**: `HubView`

- **Actions**:
  
  - **点击冰箱**:
    
    - 检查金币 >= 10?
    
    - **YES**: 扣除金币 -> 播放 Zog 进食动画 -> 增加好感度 -> Toast "Zog is happy".
    
    - **NO**: 播放 Zog 摇头动画 -> Toast "Not enough funds".
  
  - **点击电视**:
    
    - 触发 CRT 关机特效 (Fade out) -> 路由跳转 `/arena`。

### 3.3 斗兽场流程 (The Arena Loop) - *关键路径*

- **Screen**: `ArenaView`

- **State A: 备战 (Drafting)**
  
  - 系统自动随机 5 张卡牌。
  
  - 用户点击 "Start Broadcast"。
  
  - **API Call**: 发送初始化请求给 LLM。
  
  - **Loading**: 显示 "Tuning Radio..." (星际收音机播放填充文本)。
  
  - **Success**: 状态切换至 State B。
  
  - **Error**: Toast "Signal Lost" -> 允许用户点击 "Retry"。

- **State B: 战斗中 (Combat)**
  
  - **自动循环**: 前端渲染对话流。
  
  - **User Action**: 输入 "God Prompt" 并回车。
    
    - 前端立即扣除金币。
    
    - 将 Prompt 插入 `pending_events` 队列。
    
    - 下一次 API 请求时携带该 Event。
  
  - **Trigger**: 收到 `game_over: true` 信号。
    
    - 状态切换至 State C。

- **State C: 结算 (Result)**
  
  - 展示胜者立绘 + 收益结算板。
  
  - **Action**: 点击 "Back to Couch" -> 路由跳转 `/hub`。

### 3.4 错误处理 (Global Error Boundaries)

- **API 超时 (Timeout > 10s)**:
  
  - 触发 `RadioFallback` 机制（显示预设笑话）。
  
  - 后台静默重试 1 次。
  
  - 仍失败 -> 暂停战斗 -> 弹窗 "Signal Interrupted" -> 按钮 "Reconnect"。
