/**
 * Arena Character Prompt - 荒岛角斗场角色 Prompt
 * @module core/scenes/arena
 */
import type { BattleContext } from '../../llm/types';

export function buildArenaCharacterPrompt(context: BattleContext): string {
  const {
    speaker,
    targets,
    pendingGodCommands,
    recentLogs,
    roundCount,
    scenario,
    customState,
    worldContext,
    globalEffects,
    systemScream,
    focusedTargetId,
  } = context;

  const promptBlocks: string[] = [];

  // =============================================================================
  // 第一步：顶层面包 - JSON 字段定义（硬编码，最前面）
  // =============================================================================
  const promptTop = `你是一个游戏引擎的剧情与动作生成 API。你的唯一输出格式是严格的 JSON。
你必须且只能输出以下 6 个字段（绝不允许自己发明字段，绝不允许遗漏 dialogue！）：

- dialogue (string): 角色的台词（必须输出，绝对不能省略！）。
- action (string): 简短的动作名称。
- thought (string): 角色的内心独白。
- description (string): 第三人称视角的生动动作描写，必须包含目标名字。
- targetId (string): 目标的实体ID（绝不允许为空）。
- stance (string): 必须从 "attack", "defend", "hide" 中选一。
`;

  // =============================================================================
  // 第二步：动态肉饼 - Block 1-5（原封不动）
  // =============================================================================

  // =============================================================================
  // Block 1: 基础环境（必填）
  // =============================================================================
  const scenarioName = scenario?.name || '竞技场';
  const scenarioRules = scenario?.rules_prompt || '战斗没有规则，只有胜负！';

  let block1 = `# 环境背景\n`;
  block1 += `## 场景：${scenarioName}\n`;
  block1 += `${scenarioRules}\n\n`;
  block1 += `## 世界观\n`;
  block1 += `${worldContext || '无'}\n`;

  if (globalEffects && globalEffects.length > 0) {
    block1 += `\n## 全局效果（必须遵守）\n`;
    block1 += globalEffects.map(e => `- ${e.description}`).join('\n');
  }

  block1 += `\n## 底层生存法则\n`;
  block1 += `1. 这里是残酷的星际斗兽场，只有一个实体能活着出去。\n`;
  block1 += `2. 你的发言和行动必须包含对目标的物理攻击或言语讥讽。\n`;
  block1 += `3. 最高优先权例外：如果你拥有【特殊变异/额外指令】，或者你当前 HP 极低准备向金主求饶，你必须无条件优先执行变异要求或求饶动作，甚至可以放弃攻击！`;

  promptBlocks.push(block1);

  // =============================================================================
  // Block 2: 角色 Persona（必填）
  // =============================================================================
  const personality = speaker.personality || '勇敢的战士';
  const speakingStyle = speaker.speakingStyle || '普通对话';
  const promptInjection = speaker.promptInjection || '';

  // 攻击性等级对应的行为逻辑
  const aggressionLevel = speaker.aggressionLevel || 'NEUTRAL';
  const aggressionDescriptions: Record<string, string> = {
    PEACEFUL: '倾向于防守和观察。面临濒死时求生欲极强，会毫不犹豫地放下尊严向 Zog 乞讨求饶。',
    NEUTRAL: '见机行事，冷静评估战局。面临濒死时，会根据场上局势权衡是乞讨保命还是反击。',
    AGGRESSIVE: '好斗，喜欢主动出击。即使濒死也大概率选择决死反击，极难屈服。',
    MANIAC: '纯粹的疯子，无差别狂暴攻击。濒危时越发狂热，绝不乞讨，只会选择同归于尽。',
  };
  const aggressionDesc = aggressionDescriptions[aggressionLevel] || aggressionDescriptions.NEUTRAL;

  let block2 = `# 角色信息\n`;
  block2 += `## 身份\n`;
  block2 += `You are ${speaker.name}.\n\n`;
  block2 += `## 性格特征\n`;
  block2 += `Personality: ${personality}\n`;
  block2 += `Speaking Style: ${speakingStyle}\n`;
  block2 += `Aggression Level: ${aggressionLevel} - ${aggressionDesc}`;

  if (promptInjection) {
    block2 += `\n\n## 强制变异与特殊状态（最高执行优先级）\n`;
    block2 += promptInjection;
  }

  promptBlocks.push(block2);

  // =============================================================================
  // Block 3: 动态环境与上帝指令（条件装载）
  // =============================================================================
  const hasCustomState = customState && Object.keys(customState).length > 0;
  const hasGodCommands = pendingGodCommands && pendingGodCommands.length > 0;

  if (hasCustomState || hasGodCommands) {
    let block3 = `# 动态环境与指令\n`;

    if (hasCustomState) {
      const stateInfo = Object.entries(customState).map(([k, v]) => `${k}: ${v}`).join(', ');
      block3 += `## 场景状态\n`;
      block3 += `${stateInfo}\n\n`;
    }

    if (hasGodCommands) {
      block3 += `## 上帝指令\n`;
      block3 += pendingGodCommands.map(c =>
        `- "${c.content}"（必须在台词中回应或受其影响）`
      ).join('\n');
    }

    promptBlocks.push(block3);
  }

  // =============================================================================
  // Block 4: 核心状态与干预（强条件排他装载）
  // =============================================================================
  // 计算当前血量百分比
  const currentHpPercent = speaker.hp / speaker.maxHp;
  const isFocused = focusedTargetId === speaker.id;
  const isLowHp = currentHpPercent <= 0.3;
  const hasSystemScream = !!systemScream;

  // 【新增】检查 Buff 状态
  const speakerBuffs = speaker.buffs || [];
  const hasAtkUp = speakerBuffs.some(b => b.type === 'ATK_UP');
  const hasTaunt = speakerBuffs.some(b => b.type === 'TAUNT');

  // 优先级0: Buff 状态（最高优先级）
  if (hasAtkUp || hasTaunt) {
    let buffPrompt = `# 核心状态\n`;
    if (hasAtkUp) {
      buffPrompt += `【系统提示】你现在感觉力量爆棚，请在发言中表现出极度的狂妄！\n`;
    }
    if (hasTaunt) {
      buffPrompt += `【系统提示】你是全场公敌，请在发言中疯狂嘲讽所有人！\n`;
    }
    promptBlocks.push(buffPrompt);
  }
  // 优先级A: 被集火状态
  else if (isFocused) {
    const block4a = `# 核心状态\n`;
    const content4a = `当前触发最高优先级生存规则：你正被全场集火，获得了超频护盾。\n`;
    const instruction4a = `你必须嘲讽所有人，并强烈建议在 stance 中选择 defend 或 hide 以减少伤害。`;
    promptBlocks.push(block4a + content4a + instruction4a);
  }
  // 优先级B: 濒死求生状态（仅当未被集火时）
  else if (isLowHp) {
    const block4b = `# 核心状态\n`;
    const content4b = `当前触发最高优先级生存规则：你当前处于濒死状态（HP不足30%）。\n`;
    const instruction4b = `你可以选择放下尊严，在 stance 中输出 hide 或 defend 向 Zog 乞讨求饶（此时物理伤害强制为0，只能描述躲闪或求饶动作）；或者选择输出 attack 进行决死反击！`;
    promptBlocks.push(block4b + content4b + instruction4b);
  }
  // 优先级C: 系统动态警告（仅当无上述状态时）
  else if (hasSystemScream) {
    const block4c = `# 核心状态\n`;
    const content4c = `当前触发最高优先级生存规则：${systemScream}\n`;
    const instruction4c = `你的 stance 必须作出相应调整。`;
    promptBlocks.push(block4c + content4c + instruction4c);
  }

  // =============================================================================
  // Block 5: 战场上下文（必填）
  // =============================================================================
  const targetsList = targets.length > 0
    ? targets.map((t) => `- ID: ${t.id} | ${t.name} (HP: ${t.hp}/${t.maxHp})`).join('\n')
    : '（无存活对手）';

  const recentLogsText = recentLogs.length > 0
    ? recentLogs.slice(-5).map((l) => {
        if (l.type === 'EVENT' || l.type === 'SYSTEM') {
          return `【系统广播】: ${l.content}`;
        }
        return `[${l.speaker}]: ${l.content}`;
      }).join('\n')
    : '（第一回合）';

  let block5 = `# 战场态势 (Day ${roundCount})\n`;
  block5 += `## 存活对手\n`;
  block5 += targetsList + `\n\n`;
  block5 += `## 最近对话\n`;
  block5 += recentLogsText;

  promptBlocks.push(block5);

  // =============================================================================
  // 第三步：底层面包 - 最终输出规则（硬编码，最后）
  // =============================================================================
  const promptBottom = `【⚠️ 最终输出绝对规则】

1. 只输出合法的 JSON 字符串，绝对不要输出 Markdown 代码块标记（如 \`\`\`json），直接输出大括号 {}！
2. 不要包含任何多余的解释文本！
3. 绝不允许输出 "damage"、"effect" 等数值计算字段，数值由引擎负责！

【合法输出格式示例】
{
  "dialogue": "这是我的台词！",
  "action": "挥舞大剑",
  "thought": "先砍最弱的！",
  "description": "T-Dog 猛地向后跃起，躲开了致命一击。",
  "targetId": "entity_2",
  "stance": "defend"
}`;

  // =============================================================================
  // 第四步：最终组装
  // =============================================================================
  const dynamicContext = promptBlocks.join('\n\n');
  const finalSystemPrompt = `${promptTop}\n\n${dynamicContext}\n\n${promptBottom}`;
  return finalSystemPrompt;
}
