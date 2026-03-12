# 实现计划 (IMPLEMENTATION_PLAN)

---

## 1. 开发阶段概览

| 阶段 | 名称 | 优先级 | 预计工作量 | 状态 |
|------|------|--------|------------|------|
| Phase 1 | 基础设施搭建 | P0 | 1-2 天 | **[Completed]** |
| Phase 2 | 核心状态管理 | P0 | 1-2 天 | **[Completed]** |
| Phase 3 | 客厅模块 (Hub) | P0 | 2-3 天 | [In Progress] |
| Phase 4 | 斗兽场 - 备战阶段 | P0 | 2-3 天 | [In Progress] |
| Phase 5 | 斗兽场 - 战斗阶段 | P0 | 3-4 天 | **[Completed]** |
| Phase 6 | 斗兽场 - 结算阶段 | P1 | 1-2 天 | Pending |
| Phase 7 | AI 服务集成 | P0 | 2-3 天 | **[Completed]** |
| Phase 8 | 数据持久化 | P1 | 1-2 天 | Pending |
| Phase 9 | 打磨与优化 | P2 | 持续 | Pending |

---

## 2. Phase 1: 基础设施搭建

### 任务清单

| 任务 | 描述 | 文件 |
|------|------|------|
| 项目初始化 | Vite + React + TS 项目 | `vite.config.ts`, `tsconfig.json` |
| Tailwind 配置 | 安装并配置 Tailwind CSS v4 | `vite.config.ts`, `globals.css` |
| 目录结构 | 创建完整目录结构 | - |
| 路由配置 | React Router 设置 | `App.tsx`, `main.tsx` |
| 常量定义 | 颜色、路由、游戏配置 | `core/constants/index.ts` |
| 类型定义 | 基础类型接口 | `core/types/index.ts` |

### 验收标准

- [ ] `npm install` 成功
- [ ] `npm run dev` 正常启动
- [ ] 访问 `/` 显示 SplashScreen
- [ ] 无 TypeScript 编译错误

---

## 3. Phase 2: 核心状态管理

### 任务清单

| 任务 | 描述 | 文件 |
|------|------|------|
| Zustand Store | 创建主 Store 和 Slices | `stores/index.ts` |
| Player Slice | 金币、等级、升级 | `stores/slices/player.ts` |
| Zog Slice | 好感度、活动状态 | `stores/slices/zog.ts` |
| ArenaDraft Slice | 抽卡、场景、变异 | `stores/slices/arenaDraft.ts` |
| Combat Slice | 战斗状态、日志 | `stores/slices/combat.ts` |
| Settings Slice | 音量、API配置 | `stores/slices/settings.ts` |

### 验收标准

- [ ] 所有 Slice 可独立工作
- [ ] Store 组合无循环依赖
- [ ] Zustand DevTools 可用

---

## 4. Phase 3: 客厅模块 (Hub)

### 任务清单

| 任务 | 描述 | 组件 |
|------|------|------|
| 页面框架 | HubView 基础布局 | `pages/HubView.tsx` |
| 资源栏 | 金币、好感度显示 | `components/hub/ResourceBar.tsx` |
| Zog 容器 | Spine 动画占位 | `components/hub/ZogCharacter.tsx` |
| 电视组件 | 电视待机画面 | `components/hub/TVFrame.tsx` |
| 底部导航 | 冰箱、收音机、门 | `components/hub/Navigation.tsx` |
| CRT 效果 | 仅电视区域生效 | `components/common/CRTOverlay.tsx` |

### 验收标准

- [ ] 电视占位 4/3 画面
- [ ] Zog 区域占位 1/3 画面
- [ ] CRT 效果仅电视内生效
- [ ] 点击电视切换至 Arena

---

## 5. Phase 4: 斗兽场 - 备战阶段

### 任务清单

| 任务 | 描述 | 组件 |
|------|------|------|
| 抽卡界面 | 5 张角色卡展示 | `components/arena/DraftScreen.tsx` |
| 角色卡组件 | AgentCard 卡片 | `components/arena/AgentCard.tsx` |
| 注入输入框 | Prompt 输入 | `components/arena/InjectionInput.tsx` |
| 变异选择 | 三选一弹窗 | `components/arena/MutationSelector.tsx` |
| 场景选择 | 场景列表 | `components/arena/ScenarioSelector.tsx` |
| 下注面板 | 押注 UI | `components/arena/BettingPanel.tsx` |

### 验收标准

- [ ] 显示 5 张随机角色卡
- [ ] 可输入 Prompt（限制 20 字）
- [ ] 可选择 3 个变异中的 1 个
- [ ] 可选择场景并下注
- [ ] 点击"开始战斗"进入 Phase 5

---

## 6. Phase 5: 斗兽场 - 战斗阶段

### 任务清单

| 任务 | 描述 | 组件 |
|------|------|------|
| 抽签动画 | 数字滚动确定顺序 | `components/arena/DrawAnimation.tsx` |
| 战斗日志 | 终端风格滚动 | `components/arena/BattleLog.tsx` |
| 打字机效果 | 逐字显示 | `components/common/Typewriter.tsx` |
| Agent 状态栏 | HP 条、头像 | `components/arena/AgentStatus.tsx` |
| 干预码头 | 上帝 Prompt 输入 | `components/arena/InterventionDock.tsx` |
| 点赞/踩 | 交互按钮 | `components/arena/LikeButtons.tsx` |
| 阶段简报 | 每 5 轮弹窗 | `components/arena/PhaseBriefing.tsx` |

### 验收标准

- [ ] 抽签动画展示发言顺序
- [ ] 对话以打字机效果显示
- [ ] 底部常驻干预输入框
- [ ] 可对对话点赞/踩
- [ ] 每 5 轮显示阶段简报
- [ ] 达到 20 轮或 10 分钟结束战斗

---

## 7. Phase 6: 斗兽场 - 结算阶段

### 任务清单

| 任务 | 描述 | 组件 |
|------|------|------|
| 战报卡片 | 获胜 Agent 展示 | `components/arena/BattleReport.tsx` |
| 金币动画 | 结算动画 | `components/arena/RewardAnimation.tsx` |
| 返回按钮 | 返回客厅 | - |

### 验收标准

- [ ] 显示获胜 Agent 立绘 + 文案
- [ ] 显示伤害排名
- [ ] 正确计算金币收益
- [ ] 点击返回客厅

---

## 8. Phase 7: AI 服务集成

### 任务清单

| 任务 | 描述 | 文件 |
|------|------|------|
| AI 接口抽象 | 统一调用接口 | `core/ai/AIService.ts` |
| 硅基流动实现 | SiliconFlow Provider | `core/ai/SiliconFlow.ts` |
| Gemini 实现 | 导演模式 Provider | `core/ai/Gemini.ts` |
| 上下文管理 | 多轮对话记忆 | `core/ai/ContextManager.ts` |
| 响应解析 | JSON 解析器 | `core/ai/ResponseParser.ts` |

### 验收标准

- [ ] 可配置 API Key
- [ ] 导演模式正常工作
- [ ] 实时模式正常工作
- [ ] 响应可解析为对话 + 动作

---

## 9. Phase 8: 数据持久化

### 任务清单

| 任务 | 描述 | 文件 |
|------|------|------|
| LowDB 集成 | 数据库连接 | `core/db/db.ts` |
| 数据访问层 | Repository 模式 | `core/db/repositories/*.ts` |
| API Key 加密 | Base64 编码 | `core/utils/crypto.ts` |
| 存档加载 | 启动时读取 | - |
| 存档保存 | 数据变更时写入 | - |

### 验收标准

- [ ] 金币、等级正确保存
- [ ] 刷新页面数据不丢失
- [ ] API Key 安全存储

---

## 10. 后续优化 (P2)

| 功能 | 描述 |
|------|------|
| Zog 聊天 | 轻量级 AI 聊天 |
| Zog 溜达 | 离线挂机产出 |
| 更多场景 | 新增场景配置 |
| 商店系统 | 购买道具、皮肤 |
| Electron 打包 | 桌面应用 |
| 音效系统 | 背景音、交互音效 |

---

## 11. 代码质量检查清单

每个 PR 提交前必须通过：

- [ ] `npm run build` 无错误
- [ ] `npm run type-check` 无警告
- [ ] 无 `console.log` 调试代码
- [ ] 组件有文件头注释
- [ ] 复杂逻辑有 `// Why:` 注释
- [ ] TODO 标记格式正确

---

## 12. 里程碑

| 里程碑 | 目标 | 验收 |
|--------|------|------|
| M1 | 可运行的基础框架 | 能看到 Hub 和电视 |
| M2 | 完整的备战流程 | 能抽卡、注入、选场景 |
| M3 | 战斗核心循环 | 能进行 AI 对话战斗 |
| M4 | 完整可玩版本 | 能完成一场完整战斗 |
