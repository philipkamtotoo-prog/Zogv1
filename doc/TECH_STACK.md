# 技术栈文档 (TECH_STACK)

---

## 1. 前端技术

| 技术 | 版本 | 用途 |
|------|------|------|
| React | 19.x | UI 框架 |
| TypeScript | 5.x | 类型安全 |
| Vite | 6.x | 构建工具 |
| Tailwind CSS | 4.x | 样式方案 |
| Zustand | 5.x | 状态管理 |
| React Router | 7.x | 路由管理 |
| Framer Motion | 11.x | 动画库 |
| Spine Runtime | - | 骨骼动画 |

---

## 2. AI 服务

### 2.1 硅基流动 API (SiliconFlow)

**接入方式**：OpenAI 兼容格式

```typescript
import OpenAI from 'openai';

const client = new OpenAI({
  apiKey: btoaDecrypt(userApiKey), // Base64 解密
  base_url: 'https://api.siliconflow.cn/v1'
});

// 请求示例
const response = await client.chat.completions.create({
  model: 'deepseek-chat',
  messages: [...],
  response_format: { type: 'json_object' }
});
```

### 2.2 导演模式 (Gemini Flash)

```typescript
// 使用 Google Generative AI SDK
import { GoogleGenerativeAI } from '@google/generative-ai';

const genAI = new GoogleGenerativeAI(geminiApiKey);
const model = genAI.getGenerativeModel({ model: 'gemini-2.0-flash' });
```

### 2.3 AI 服务接口抽象

```typescript
// src/core/ai/AIService.ts
interface AIProvider {
  name: 'siliconflow' | 'gemini' | 'openai' | 'claude';
  chat(messages: Message[]): Promise<ChatResponse>;
}

interface ChatResponse {
  content: string;
  action?: string;
  damage?: number;
  deltaHp?: Record<string, number>;
}
```

---

## 3. 数据存储

### 3.1 存储层级

| 层级 | 技术 | 数据类型 |
|------|------|----------|
| 运行时状态 | Zustand Store | 游戏进行中的临时状态 |
| 用户设置 | Zustand + Persist | API Key、音量、语言 |
| 持久数据 | LowDB (JSON) | 金币、道具、解锁进度 |
| 静态资源 | JSON 文件 | 角色卡库、收音机段子 |

### 3.2 API Key 安全

```typescript
// 加密
const encryptKey = (key: string): string => {
  return btoa(key); // Base64 编码
};

// 解密
const decryptKey = (encoded: string): string => {
  return atob(encoded); // Base64 解码
};

// 存储
localStorage.setItem('api_key', encryptKey(userKey));

// 使用
const apiKey = decryptKey(localStorage.getItem('api_key'));
```

### 3.3 LowDB 结构

```typescript
// src/core/db/db.ts
import { Low } from 'lowdb';
import { JSONFile } from 'lowdb/node';
import { fileURLToPath } from 'url';

interface GameData {
  player: {
    gold: number;
    keyboardLevel: number;
    crtLevel: number;
    inventory: string[];
    statistics: {
      watchTime: number;
      interventions: number;
    };
  };
  zog: {
    affection: number;
    unlockedExpressions: string[];
  };
  settings: {
    volume: number;
    language: string;
    apiKeys: Record<string, string>;
  };
}

// 预留 SQL Schema（后续迁移）
// CREATE TABLE players (id TEXT PRIMARY KEY, gold INTEGER, ...);
// CREATE TABLE agents (id TEXT, player_id TEXT, config TEXT, ...);
```

---

## 4. 目录结构

```
src/
├── assets/                    # 静态资源
│   ├── fonts/               # 字体文件
│   ├── images/              # 图片资源
│   └── spine/               # Spine 动画文件
│       ├── zog/             # Zog 动画
│       │   ├── zog.json
│       │   ├── zog.atlas
│       │   └── zog.png
│       └── effects/          # 特效动画
│
├── components/               # 组件
│   ├── common/              # 通用组件
│   │   ├── Button.tsx
│   │   ├── Input.tsx
│   │   ├── Modal.tsx
│   │   └── CRTOverlay.tsx
│   │
│   ├── arena/               # 斗兽场组件
│   │   ├── AgentCard.tsx
│   │   ├── BattleLog.tsx
│   │   ├── DraftScreen.tsx
│   │   ├── CombatScreen.tsx
│   │   ├── SettlementScreen.tsx
│   │   ├── InterventionDock.tsx
│   │   └── ScenarioSelector.tsx
│   │
│   ├── hub/                 # 客厅组件
│   │   ├── ZogCharacter.tsx
│   │   ├── TVFrame.tsx
│   │   ├── ApplianceTrigger.tsx
│   │   └── ResourceBar.tsx
│   │
│   └── companion/            # 陪伴组件
│       ├── ChatSidebar.tsx
│       ├── ChatInput.tsx
│       └── AffectionMeter.tsx
│
├── core/                    # 核心逻辑
│   ├── constants/           # 常量
│   │   └── index.ts         # 颜色、路由、游戏配置
│   │
│   ├── types/               # 类型定义
│   │   └── index.ts         # 所有 TypeScript 接口
│   │
│   ├── ai/                  # AI 服务
│   │   ├── AIService.ts     # 通用接口
│   │   ├── SiliconFlow.ts   # 硅基流动实现
│   │   ├── Gemini.ts        # Gemini 实现
│   │   └── Director.ts       # 导演模式
│   │
│   ├── db/                  # 数据库
│   │   ├── db.ts            # LowDB 连接
│   │   ├── schema.ts        # 数据结构
│   │   └── repositories/    # 数据访问层
│   │       ├── PlayerRepository.ts
│   │       └── ZogRepository.ts
│   │
│   ├── battle/              # 战斗逻辑
│   │   ├── CombatEngine.ts  # 战斗引擎
│   │   ├── DamageCalculator.ts
│   │   └── EventQueue.ts    # 干预事件队列
│   │
│   └── utils/               # 工具函数
│       ├── crypto.ts         # 加解密
│       └── formatter.ts      # 格式化
│
├── features/                # 功能模块
│   ├── arena/              # 斗兽场特性
│   │   ├── hooks/
│   │   │   └── useCombat.ts
│   │   └── slices/
│   │       └── arenaSlice.ts
│   │
│   ├── hub/                 # 客厅特性
│   │   └── ...
│   │
│   └── companion/            # 陪伴特性
│       └── ...
│
├── hooks/                   # 自定义 Hooks
│   ├── useGameStore.ts
│   ├── useAudio.ts
│   └── useSpine.ts
│
├── stores/                  # Zustand Store
│   └── index.ts             # 主 Store（Slices 模式）
│
├── pages/                   # 页面
│   ├── SplashScreen.tsx
│   ├── HubView.tsx
│   ├── ArenaView.tsx
│   └── SettingsView.tsx
│
├── styles/                  # 样式
│   └── globals.css          # 全局样式 + Tailwind
│
├── App.tsx
└── main.tsx
```

---

## 5. 状态管理 (Zustand Slices)

```typescript
// stores/index.ts

// Player Slice
interface PlayerSlice {
  gold: number;
  keyboardLevel: number;
  crtLevel: number;
  addGold(amount: number): void;
  spendGold(amount: number): boolean;
  upgradeEquipment(type: 'keyboard' | 'crt'): void;
}

// Zog Slice
interface ZogSlice {
  affection: number;
  currentActivity: ZogActivity;
  focusMode: boolean;
  interact(type: 'feed' | 'pet'): void;
  toggleFocusMode(): void;
}

// Arena Draft Slice
interface ArenaDraftSlice {
  availableAgents: Agent[];
  selectedScenario: string | null;
  activeMutations: string[];
  rerollAgents(): void;
  selectScenario(id: string): void;
}

// Combat Slice
interface CombatSlice {
  combatStatus: CombatStatus;
  roundCount: number;
  agentsRuntime: AgentRuntime[];
  battleLogs: BattleLog[];
  submitGodPrompt(prompt: string): void;
}

// Settings Slice
interface SettingsSlice {
  volume: number;
  apiConfig: ApiConfig;
  setVolume(vol: number): void;
  setApiConfig(config: Partial<ApiConfig>): void;
}

// 主 Store
type GameStore = PlayerSlice &
                 ZogSlice &
                 ArenaDraftSlice &
                 CombatSlice &
                 SettingsSlice;
```

---

## 6. 构建配置

### 6.1 Vite 配置

```typescript
// vite.config.ts
export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': '/src'
    }
  },
  build: {
    outDir: 'dist',
    sourcemap: true
  }
});
```

### 6.2 Tailwind CSS v4

```css
/* src/styles/globals.css */
@import "tailwindcss";

@theme {
  --color-void: #0b0e14;
  --color-card: #1a1f2e;
  --color-primary: #e2e8f0;
  --color-muted: #94a3b8;
  --color-terminal: #00ff41;
  --color-cyan: #4cc9f0;
  --color-pink: #f72585;
  --color-yellow: #ffee00;
  --color-zog: #a3e635;
}
```

---

## 7. 开发环境

| 工具 | 版本 |
|------|------|
| Node.js | v24.13.0 |
| @tailwindcss/node | 4.1.18 |
| pnpm / npm | 最新 |
| VS Code | 最新（推荐） |
