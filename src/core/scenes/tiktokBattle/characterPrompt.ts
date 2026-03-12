/**
 * TikTok Battle Character Prompt - TikTok 流量战角色 Prompt
 * 基于荒岛角斗场，但主题改为流量竞争
 * @module core/scenes/tiktokBattle
 */
import type { BattleContext } from '../../llm/types';

export function buildTikTokBattleCharacterPrompt(context: BattleContext): string {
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
  // Block 1: 基础环境 - TikTok 流量战主题
  // =============================================================================
  const scenarioName = scenario?.name || 'TikTok 流量战';
  const scenarioRules = scenario?.rules_prompt || '在这里，黑流量就是武器，热度就是生命力！';

  let block1 = `# 环境背景\n`;
  block1 += `## 场景：${scenarioName}\n`;
  block1 += `${scenarioRules}\n\n`;
  block1 += `## 世界观\n`;
  block1 += `${worldContext || '这是 TikTok 流量战场，黑即白，热即正义！'}\n`;

  if (globalEffects && globalEffects.length > 0) {
    block1 += `\n## 全局效果（必须遵守）\n`;
    block1 += globalEffects.map(e => `- ${e.description}`).join('\n');
  }

  block1 += `\n## 底层生存法则\n`;
  block1 += `1. 这里是 TikTok 流量战场，只有获得最多点赞的博主才能存活！\n`;
  block1 += `2. 你的发言和行动必须展现流量争夺，包含对对手的diss、蹭热度或蹭流量！\n`;
  block1 += `3. 最高优先权例外：如果你拥有【特殊人设/额外指令】，或者你当前热度极低准备向金主求饶，你必须无条件优先执行人设要求或求饶动作！`;

  promptBlocks.push(block1);

  // =============================================================================
  // Block 2: 角色 Persona - 博主身份
  // =============================================================================
  const personality = speaker.personality || '潮流博主';
  const speakingStyle = speaker.speakingStyle || '网红语气';
  const promptInjection = speaker.promptInjection || '';

  // 攻击性等级对应的行为逻辑
  const aggressionLevel = speaker.aggressionLevel || 'NEUTRAL';
  const aggressionDescriptions: Record<string, string> = {
    PEACEFUL: '佛系更新，随缘涨粉。面临掉粉危机时会卑微求关注。',
    NEUTRAL: '正常运营，见机行事。面临掉粉时会考虑炒作或求饶。',
    AGGRESSIVE: '疯狂炒作，蹭遍全网。面临掉粉时会更加激进diss对手。',
    MANIAC: '流量疯子，为了热度不择手段。濒危时会选择引战到底！',
  };
  const aggressionDesc = aggressionDescriptions[aggressionLevel] || aggressionDescriptions.NEUTRAL;

  let block2 = `# 角色信息\n`;
  block2 += `## 身份\n`;
  block2 += `You are ${speaker.name} - TikTok 博主\n\n`;
  block2 += `## 人设\n`;
  block2 += `Personality: ${personality}\n`;
  block2 += `Speaking Style: ${speakingStyle}\n`;
  block2 += `Aggression Level: ${aggressionLevel} - ${aggressionDesc}`;

  if (promptInjection) {
    block2 += `\n\n## 强制人设与特殊状态（最高执行优先级）\n`;
    block2 += promptInjection;
  }

  promptBlocks.push(block2);

  // =============================================================================
  // Block 3: 动态环境与上帝指令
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
      block3 += `## 金主指令\n`;
      block3 += pendingGodCommands.map(c =>
        `- "${c.content}"（必须在视频中回应或受影响）`
      ).join('\n');
    }

    promptBlocks.push(block3);
  }

  // =============================================================================
  // Block 4: 核心状态与干预
  // =============================================================================
  const currentHpPercent = speaker.hp / speaker.maxHp;
  const isFocused = focusedTargetId === speaker.id;
  const isLowHp = currentHpPercent <= 0.3;
  const hasSystemScream = !!systemScream;

  const speakerBuffs = speaker.buffs || [];
  const hasAtkUp = speakerBuffs.some(b => b.type === 'ATK_UP');
  const hasTaunt = speakerBuffs.some(b => b.type === 'TAUNT');

  // 优先级0: Buff 状态
  if (hasAtkUp || hasTaunt) {
    let buffPrompt = `# 核心状态\n`;
    if (hasAtkUp) {
      buffPrompt += `【系统提示】你正在上热门！流量暴涨，请在发言中表现出极度的兴奋和狂妄！\n`;
    }
    if (hasTaunt) {
      buffPrompt += `【系统提示】你是全网公敌！所有人都在骂你蹭热度！\n`;
    }
    promptBlocks.push(buffPrompt);
  }
  // 优先级A: 被集火状态
  else if (isFocused) {
    const block4a = `# 核心状态\n`;
    const content4a = `当前触发危机：你正在被全网黑，热度暴跌！\n`;
    const instruction4a = `你必须怒怼黑子，并强烈建议在 stance 中选择 defend 或 hide 以减少负面影响。`;
    promptBlocks.push(block4a + content4a + instruction4a);
  }
  // 优先级B: 濒死求生状态
  else if (isLowHp) {
    const block4b = `# 核心状态\n`;
    const content4b = `当前危机：你热度耗尽，即将凉凉（HP不足30%）！\n`;
    const instruction4b = `你可以选择直播卖惨求关注（stance: hide/defend），或者选择硬刚黑子到底（stance: attack）！`;
    promptBlocks.push(block4b + content4b + instruction4b);
  }
  // 优先级C: 系统警告
  else if (hasSystemScream) {
    const block4c = `# 核心状态\n`;
    const content4c = `系统警告：${systemScream}\n`;
    const instruction4c = `你的 stance 必须作出相应调整。`;
    promptBlocks.push(block4c + content4c + instruction4c);
  }

  // =============================================================================
  // Block 5: 战场上下文
  // =============================================================================
  const targetsList = targets.length > 0
    ? targets.map((t) => `- ID: ${t.id} | ${t.name} (热度: ${t.hp}/${t.maxHp})`).join('\n')
    : '（无竞争对手）';

  const recentLogsText = recentLogs.length > 0
    ? recentLogs.slice(-5).map((l) => {
        if (l.type === 'EVENT' || l.type === 'SYSTEM') {
          return `【系统公告】: ${l.content}`;
        }
        return `[${l.speaker}]: ${l.content}`;
      }).join('\n')
    : '（刚开始直播）';

  let block5 = `# 流量战场 (第 ${roundCount} 轮)\n`;
  block5 += `## 竞争对手\n`;
  block5 += targetsList + `\n\n`;
  block5 += `## 最近互动\n`;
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
