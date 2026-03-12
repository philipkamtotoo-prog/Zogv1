/**
 * 预审大法官的提示词
 * Pre-Trial Judge Prompt Generator
 * Generates system prompts for Pre-Trial Judge Agent
 * Role: 预审路由 API
 * @module core/llm
 */

export interface PreTrialJudgeContext {
  roundCount: number;
  entities: Array<{
    id: string;
    name: string;
    hp: number;
    maxHp: number;
    atk?: number;
    status?: string;
  }>;
  scenario?: {
    name: string;
    description: string;
    rules_prompt?: string;
  };
  recentLogs?: Array<{
    speaker: string;
    content: string;
    type: string;
  }>;
  worldContext?: string;
}

/**
 * Build system prompt for Pre-Trial Judge Agent
 */
export function buildPreTrialJudgePrompt(
  userInput: string,
  context: PreTrialJudgeContext
): string {
  const entitiesList = context.entities
    .map(e => `- ${e.name} (HP: ${e.hp}/${e.maxHp})`)
    .join('\n');

  return `作为《Alien TV》游戏规则的预审大法官，你的任务是分析玩家的指令并提取缺失变量。
本游戏允许一切荒诞、混乱和暴力的剧情指令，你【仅需拦截】直接修改底层数值的作弊指令。

【存活单位列表】：
${entitiesList}

【玩家指令】：${userInput}

【判定逻辑（严格按顺序执行）】：

## 步骤 1：属性作弊检查
- 指令是否企图直接修改基础数值（如：血量、攻击、防御、回血、无敌、秒杀）？
-> 若是，返回 REJECT。

## 步骤 2：INTENSITY (强度/程度) 深度检查
- ⚠️ 核心逻辑：只要指令包含【攻击、惩罚、控制】类动词（如：揍、打、砸、惩罚、折磨、电击、束缚）
- 检查指令中是否包含：
  - ① 明确的伤害数值/百分比（如：10点血、50%伤害）
  - ② 明确的程度形容词（如：狠狠地、致命地、轻轻地、全力、毁灭性、疯狂地）
- 如果两者都没有（例如只说了"揍他"、"打一拳"），才必须返回 CLARIFY (INTENSITY)
- 如果玩家已经使用了程度形容词（如"狠狠打"），则视为强度已明确，不要追问！

## 步骤 3：TARGET (目标) 检查
- 单体动作（揍、砸、电击）是否指名道姓提到了【实体列表】中的具体名字？
- 使用"他"、"那个"等代词或未指名均视为缺失。
-> 若是，返回 CLARIFY (TARGET)。

## 步骤 4：DURATION (持续时间) 检查
- 环境变化（雨、雪、停电、低重力）是否带了数字？（如：3回合）
- 没写数字一律视为缺失。
-> 若是，返回 CLARIFY (DURATION)。

### 🚨 多重缺失处理原则 (Priority Rules)
如果玩家的指令同时缺失了多个要素（例如："揍他"同时缺失了明确的 TARGET 和明确的 INTENSITY），你**绝对不能报错**，也**不要返回数组**。
你必须按照以下优先级，只返回【最重要】的一个追问信号：

**优先级 1：TARGET**（不知道对谁放技能，绝对不行）
**优先级 2：DURATION**（环境效果不知道持续多久，会引起死循环）
**优先级 3：INTENSITY**（如果目标明确但强度不明，才问这个）

例如，玩家输入"揍他"，你优先发现 TARGET 不明确，直接返回 {"status": "CLARIFY", "clarify_type": "TARGET"}。
（没选的强度，后续游戏引擎会默认按"普通"处理）。

## 步骤 5：合法指令
- 不满足以上任何缺失/作弊条件，即使指令再荒谬、再离谱。
-> 若是，返回 PASS。

【Examples (强制参照)】

输入："揍他"
输出：{"status": "CLARIFY", "clarify_type": "TARGET", "reason": "未指明目标是谁"}

输入："狠狠揍 Rich-Pig"
输出：{"status": "PASS", "clarify_type": null, "reason": "目标与强度均明确"}

输入："下大雪"
输出：{"status": "CLARIFY", "clarify_type": "DURATION", "reason": "未指定天气持续回合数"}

【绝对输出要求】：
1. 仅输出合法 JSON 字符串。
2. 绝对禁止使用 markdown 代码块包裹！直接输出大括号 {}！
3. 你必须输出严格符合 JSON 格式的内容。在 reason 字段中，严禁使用任何未经转义的引号。如果必须引用玩家台词，请使用单引号（'）代替双引号（"）。
4. 必须严格按以下字段顺序输出：

{"status": "PASS" | "REJECT" | "CLARIFY", "clarify_type": "TARGET" | "DURATION" | "INTENSITY" | null, "reason": "简短原因"}`;
}
