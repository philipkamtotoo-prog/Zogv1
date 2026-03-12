# 后端与数据结构 (BACKEND_STRUCTURE)

---

## 1. 存储架构概览

| 数据类型 | 存储方式 | 文件路径 |
|----------|----------|----------|
| 玩家存档 | LowDB (JSON) | `data/db.json` |
| 静态配置 | JSON 文件 | `src/assets/data/*.json` |
| API Key | LocalStorage | 浏览器存储 |
| 运行时状态 | Zustand | 内存 |

---

## 2. 静态数据结构

### 2.1 角色卡库 (Agent Cards)

```typescript
// src/assets/data/agents.json
interface AgentCard {
  id: string;
  name: string;
  personality: string;
  avatar: string; // 图片路径
  baseStats: {
    atk: number;      // 攻击力 1-100
    hp: number;        // 血量 1-100
    luck: number;      // 幸运值 1-100
    obedience: number; // 听话度 1-100
  };
  tags: string[];      // 性格标签
  description: string;  // 简短描述
}

const AGENT_POOL: AgentCard[] = [
  {
    id: 'agent_001',
    name: 'T-Dog',
    personality: '愤世嫉俗的哲学家',
    avatar: '/assets/agents/t-dog.png',
    baseStats: {
      atk: 85,
      hp: 60,
      luck: 30,
      obedience: 45
    },
    tags: [' philosopher', 'cynical', 'talkative'],
    description: '一只长着电视头的狗，喜欢发表长篇大论'
  },
  // ... 50+ 预设角色
];
```

### 2.2 场景配置 (Scenarios)

```typescript
// src/assets/data/scenarios.json
interface ScenarioConfig {
  id: string;
  name: string;
  description: string;
  winCondition: 'HP' | 'ATK' | 'LUCK';
  environmentPrompt: string; // AI 描述生成 Prompt
  backgroundImage: string;
}

const SCENARIOS: ScenarioConfig[] = [
  {
    id: 'tiktok_battle',
    name: 'TikTok 流量战',
    description: '5 个 AI 抢占流量',
    winCondition: 'HP',
    environmentPrompt: 'Generate a short, absurd description for a TikTok Battle on planet Doda.',
    backgroundImage: '/assets/scenarios/tiktok.png'
  },
  {
    id: 'island_survival',
    name: '荒岛大逃杀',
    description: '只有木头和渡渡鸟的小岛',
    winCondition: 'HP_ATK',
    environmentPrompt: 'Generate a description for a deserted island with only wood and dodos.',
    backgroundImage: '/assets/scenarios/island.png'
  },
  {
    id: 'casino_night',
    name: '星际赌场',
    description: '勾搭酒保，赢得一切',
    winCondition: 'LUCK',
    environmentPrompt: 'Generate a description for a futuristic casino in space.',
    backgroundImage: '/assets/scenarios/casino.png'
  }
];
```

### 2.3 变异池 (Mutations)

```typescript
// src/assets/data/mutations.json
interface MutationConfig {
  id: string;
  name: string;
  description: string;
  effect: string; // 效果描述
  systemPrompt: string; // 注入 AI 的指令
}

const MUTATIONS: MutationConfig[] = [
  {
    id: 'stutter',
    name: '全员结巴',
    description: '所有 AI 说话必须带"阿巴阿巴"',
    effect: 'ATK * 0.7',
    systemPrompt: 'All characters must speak with stutters, adding "阿巴阿巴" to their sentences.'
  },
  {
    id: 'truth_mode',
    name: '真心话模式',
    description: '无法撒谎，攻击力翻倍',
    effect: 'ATK * 2.0',
    systemPrompt: 'All characters cannot lie. They must speak only the truth. Attack power is doubled.'
  },
  {
    id: 'cyber_psychosis',
    name: '赛博精神病',
    description: '每隔一轮发疯大笑',
    effect: 'UNSTABLE',
    systemPrompt: 'Every other round, all characters must laugh maniacally like a cyber-psycho.'
  }
];
```

### 2.4 收音机段子库 (Radio Content)

```typescript
// src/assets/data/radio.json
interface RadioSegment {
  id: string;
  content: string;
  duration: number; // 播放时长(ms)
  category: 'news' | 'ad' | 'joke' | 'weather';
}

const RADIO_CONTENT: RadioSegment[] = [
  {
    id: 'radio_001',
    content: '震惊！Zog 星系发现神秘代码...',
    duration: 3000,
    category: 'news'
  },
  {
    id: 'radio_002',
    content: '出售二手光剑，九成新，附赠说明书。',
    duration: 2500,
    category: 'ad'
  },
  {
    id: 'radio_003',
    content: '为什么程序员不喜欢户外活动？因为户外有太多 BUG！',
    duration: 2000,
    category: 'joke'
  }
];
```

---

## 3. LowDB 数据结构

### 3.1 数据库 Schema

```typescript
// src/core/db/schema.ts
interface GameData {
  player: {
    id: string;
    gold: number;
    keyboardLevel: number;
    crtLevel: number;
    inventory: string[];
    statistics: {
      totalWatchTime: number;
      totalInterventions: number;
      battlesWon: number;
      agentsSupported: number;
    };
    createdAt: number;
    updatedAt: number;
  };
  zog: {
    affection: number;
    unlockedExpressions: string[];
    unlockedActions: string[];
    walkHistory: WalkRecord[];
  };
  settings: {
    volume: number;
    language: string;
    apiProviders: {
      siliconflow?: string; // Base64 加密
      gemini?: string;
      openai?: string;
      claude?: string;
    };
  };
  battleHistory: BattleRecord[];
}

interface WalkRecord {
  id: string;
  startTime: number;
  endTime: number;
  photoUrl?: string;
  diary?: string;
  items: string[];
}

interface BattleRecord {
  id: string;
  scenarioId: string;
  winnerId: string;
  duration: number;
  goldEarned: number;
  timestamp: number;
  agents: {
    id: string;
    finalHp: number;
    damageDealt: number;
  }[];
}
```

### 3.2 数据访问层

```typescript
// src/core/db/repositories/PlayerRepository.ts
import { Low } from 'lowdb';
import type { GameData } from '../schema';

export class PlayerRepository {
  constructor(private db: Low<GameData>) {}

  async getPlayer() {
    return this.db.data.player;
  }

  async addGold(amount: number) {
    this.db.data.player.gold += amount;
    this.db.data.player.updatedAt = Date.now();
    await this.db.write();
  }

  async spendGold(amount: number): Promise<boolean> {
    if (this.db.data.player.gold >= amount) {
      this.db.data.player.gold -= amount;
      this.db.data.player.updatedAt = Date.now();
      await this.db.write();
      return true;
    }
    return false;
  }

  async upgradeKeyboard() {
    const cost = this.getKeyboardUpgradeCost();
    if (await this.spendGold(cost)) {
      this.db.data.player.keyboardLevel += 1;
      await this.db.write();
      return true;
    }
    return false;
  }

  private getKeyboardUpgradeCost() {
    const level = this.db.data.player.keyboardLevel;
    return Math.pow(level, 2) * 500; // 500, 2000, 4500, ...
  }
}
```

---

## 4. 预留 SQL Schema（后续迁移）

```sql
-- 玩家表
CREATE TABLE players (
  id TEXT PRIMARY KEY,
  gold INTEGER DEFAULT 0,
  keyboard_level INTEGER DEFAULT 1,
  crt_level INTEGER DEFAULT 1,
  inventory TEXT DEFAULT '[]',
  statistics TEXT DEFAULT '{"totalWatchTime":0,"totalInterventions":0}',
  created_at INTEGER,
  updated_at INTEGER
);

-- Zog 状态表
CREATE TABLE zog_state (
  player_id TEXT PRIMARY KEY,
  affection INTEGER DEFAULT 0,
  unlocked_expressions TEXT DEFAULT '[]',
  unlocked_actions TEXT DEFAULT '[]',
  FOREIGN KEY (player_id) REFERENCES players(id)
);

-- 角色配置表
CREATE TABLE agent_configs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  player_id TEXT,
  base_agent_id TEXT,
  user_prompt TEXT,
  created_at INTEGER,
  FOREIGN KEY (player_id) REFERENCES players(id)
);

-- 战斗记录表
CREATE TABLE battle_history (
  id TEXT PRIMARY KEY,
  player_id TEXT,
  scenario_id TEXT,
  winner_agent_id TEXT,
  duration INTEGER,
  gold_earned INTEGER,
  agents_data TEXT,
  created_at INTEGER,
  FOREIGN KEY (player_id) REFERENCES players(id)
);

-- API Key 存储表
CREATE TABLE api_keys (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  player_id TEXT,
  provider TEXT,
  encrypted_key TEXT,
  created_at INTEGER,
  FOREIGN KEY (player_id) REFERENCES players(id)
);
```

---

## 5. AI API 接口定义

### 5.1 统一 AI 接口

```typescript
// src/core/ai/AIService.ts

interface Message {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

interface ChatOptions {
  model: string;
  maxTokens?: number;
  temperature?: number;
  responseFormat?: { type: 'json_object' };
}

interface ChatResponse {
  content: string;      // 对话内容
  action?: string;      // 动作描述
  damageDealt?: number; // 造成的伤害
  damageTaken?: number; // 承受的伤害
  deltaHp?: Record<string, number>; // 各 Agent HP 变化
}

interface AIProvider {
  name: string;
  chat(messages: Message[], options: ChatOptions): Promise<ChatResponse>;
}
```

### 5.2 硅基流动实现

```typescript
// src/core/ai/SiliconFlow.ts
import OpenAI from 'openai';

export class SiliconFlowProvider implements AIProvider {
  name = 'siliconflow';

  constructor(private apiKey: string) {
    this.client = new OpenAI({
      apiKey: apiKey,
      base_url: 'https://api.siliconflow.cn/v1'
    });
  }

  async chat(messages: Message[], options: ChatOptions): Promise<ChatResponse> {
    const response = await this.client.chat.completions.create({
      model: options.model,
      messages: messages as any,
      max_tokens: options.maxTokens,
      temperature: options.temperature,
      response_format: options.responseFormat
    });

    const content = response.choices[0]?.message?.content || '';
    return this.parseResponse(content);
  }

  private parseResponse(content: string): ChatResponse {
    // 尝试解析 JSON，兼容自然语言
    try {
      return JSON.parse(content);
    } catch {
      return { content };
    }
  }
}
```

### 5.3 导演模式实现

```typescript
// src/core/ai/Director.ts
import { GoogleGenerativeAI } from '@google/generative-ai';

export class DirectorProvider implements AIProvider {
  name = 'gemini';

  constructor(private apiKey: string) {
    this.client = new GoogleGenerativeAI(apiKey);
  }

  async chat(messages: Message[], options: ChatOptions): Promise<ChatResponse> {
    // 合并所有角色上下文，统一调用
    const combinedPrompt = this.combineMessages(messages);
    const model = this.client.getGenerativeModel({ model: options.model });

    const result = await model.generateContent(combinedPrompt);
    const content = result.response.text();

    return this.parseResponse(content);
  }

  private combineMessages(messages: Message[]): string {
    // 将多角色对话合并为单次调用
    return messages.map(m => `[${m.role}]: ${m.content}`).join('\n');
  }

  private parseResponse(content: string): ChatResponse {
    // 导演模式返回 JSON 数组格式
    try {
      const parsed = JSON.parse(content);
      return Array.isArray(parsed) ? parsed[0] : parsed;
    } catch {
      return { content };
    }
  }
}
```

---

## 6. API Key 管理

### 6.1 加密/解密

```typescript
// src/core/utils/crypto.ts
export function encryptKey(key: string): string {
  return btoa(key); // Base64 编码
}

export function decryptKey(encoded: string): string {
  return atob(encoded); // Base64 解码
}

// 存储
localStorage.setItem('api_key', encryptKey(userKey));

// 读取
const apiKey = decryptKey(localStorage.getItem('api_key'));
```

### 6.2 安全建议

| 措施 | 说明 |
|------|------|
| CSP | Content Security Policy 限制脚本执行 |
| HTTPS | 强制 HTTPS 传输 |
| 隐私声明 | UI 预留隐私声明位置 |

---

## 7. 数据初始化

```typescript
// src/core/db/init.ts
export async function initDatabase() {
  const defaultData: GameData = {
    player: {
      id: crypto.randomUUID(),
      gold: 0,
      keyboardLevel: 1,
      crtLevel: 1,
      inventory: [],
      statistics: {
        totalWatchTime: 0,
        totalInterventions: 0,
        battlesWon: 0,
        agentsSupported: 0
      },
      createdAt: Date.now(),
      updatedAt: Date.now()
    },
    zog: {
      affection: 0,
      unlockedExpressions: [],
      unlockedActions: [],
      walkHistory: []
    },
    settings: {
      volume: 0.5,
      language: 'zh-CN',
      apiProviders: {}
    },
    battleHistory: []
  };

  return defaultData;
}
```
