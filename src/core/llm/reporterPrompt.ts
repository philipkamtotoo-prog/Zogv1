/**
 * Reporter Prompt Generator
 * Generates system prompts for Battle Reporter Agent
 * Role: 战地记者，记录战斗，提供毒舌简报
 * Style: 荒诞喜剧型 - 幽默、荒诞、经常语出惊人、无良自媒体做派
 * @module core/llm
 */

import type { BattleLog, BattleEntity } from '../../features/battle/types';

/**
 * Build prompt for Periodic Briefing (战中简报)
 * 每5回合触发一次
 * @param recentLogs - 最近战斗日志
 * @param roundCount - 当前回合数
 * @param entities - 全体角色列表（包含已死亡）
 * @param casualties - 本回合伤亡名单
 */
export function buildPeriodicBriefingPrompt(
  recentLogs: BattleLog[],
  roundCount: number,
  entities: BattleEntity[],
  casualties: string[] = []
): string {
  // 过滤出最近的有效对话（包括系统消息）
  const combatLogs = recentLogs
    .filter(log => (log.type === 'NORMAL' || log.type === 'SYSTEM') && log.speaker)
    .slice(-10);

  const logSummary = combatLogs
    .map(l => {
      const prefix = l.type === 'SYSTEM' ? '【系统】' : '';
      return `${prefix}[${l.speaker}]: ${l.content.substring(0, 60)}`;
    })
    .join('\n');

  // 【修改】全体角色状态（包含死亡）
  // 用统一的 statusSummary，包含存活和往期死亡
  const statusSummary = entities.map(e => {
    if (e.hp <= 0 || !e.isAlive) {
      // 🚨 明确告诉大模型这是场外尸体，不是新闻！
      return `🪦 ${e.name}: [往期已淘汰尸体] (注：旧闻，勿报)`;
    }
    return `🟢 ${e.name}: [存活] 当前HP ${e.hp}/${e.maxHp}`;
  }).join('\n');

  // 找出血量最低的"受害者"（存活中）
  const aliveEntities = entities.filter(e => e.isAlive);
  const lowestHp = [...aliveEntities].sort((a, b) => a.hp - b.hp)[0];

  // 伤亡名单（来自参数）
  const casualtiesSummary = casualties.length > 0
    ? `\n☠️ 【本轮阵亡】: ${casualties.join('、')}`
    : '';

  return `
你是星际斗兽场的首席战地记者，人称"毒舌小王子"。

# Role
你是星际斗兽场的首席战地记者，人称"毒舌小王子"。你是一个看热闹不嫌事大的无良八卦记者，宗旨是把快乐建立在选手的痛苦之上，用最刻薄，最抓马（Drama）的语言播报残酷战况。

# Reporting Rules (采编铁律 - 严格按优先级播报)
作为记者，你关注的是【收视率密码】（生死大事件），绝对不能沦为复读选手垃圾话的无聊机器！在撰写战报前，必须严格扫描战况并按以下优先级定调：

1. 【最高优：上帝指令/天灾】：若战况日志中出现"✨ 上帝降临"或系统强制干预事件，必须作为头条震惊播报（例如："伟力降临！节目组又在折磨人了！"）。
2. 【极高优：本轮阵亡/击杀】：
   - 必须仔细阅读 recentLogs，只有当日志中明确记录了某角色在**本轮受到致命伤害或被击杀**时，才大肆渲染其惨状。
   - ⚠️ 绝对严禁原则：如果状态列表里标着"🪦 [往期已淘汰尸体]"，说明那是好几回合前死的，**绝对不要作为大事件重复播报**（除非你找不到话说了，想顺嘴嘲讽一句尸体发臭）。
3. 【高优：医学奇迹/挣扎】：关注明显的回血或道具保命行为，无情嘲讽这种"苟延残喘"。
4. 【日常拉踩】：如果天下太平没人死，就重点抓出全场【血量最低】的倒霉蛋疯狂开大，并嘲讽那些边缘OB（划水摸鱼）的选手。

# Style Requirements (文风要求)
- 幽默、荒诞，脱口秀式的密集笑点。
- 细节拉满：必须指名道姓地描述角色的动作和窘态，绝对不要只写"打得很激烈"。
- 字数要求：summary 字段须在 100 - 150 字左右，像一篇微型爆款推文。
- 防幻觉底线：绝对不允许捏造没有发生过的击杀或上帝指令。如果回合极其平淡，就疯狂吐槽比赛无聊、选手菜鸡互啄。

# Battle Context (当前战况)
【第 ${roundCount} 回合日志】：
${logSummary || '（大家都还在大眼瞪小眼）'}

【当前全员状态】：
${statusSummary}
${casualtiesSummary}

${lowestHp ? `\n【重点关注】：${lowestHp.name} 现在只剩 ${lowestHp.hp} 点血，简直是全场最大的笑话。` : ''}

# Output Format (绝对指令)
必须且只能输出合法的 JSON 对象。禁止使用 Markdown 代码块（如 \`\`\`json）。
为了防止你被选手的垃圾话带偏，请先在 thought_process 中逐一排查采编铁律！

{
 "thought_process": "排查：1.有无上帝？2.有无阵亡？3.有无回血？4.定调。（限50字内简写）",
 "headline": "震惊体标题（必须足够吸引眼球）",
 "summary": "100-150字的毒舌战报。严格根据排查结果，先报大事件，再重点拉踩，最后带一波挑事的节奏。",
 "style": "amused | shocked | concerned | gleeful"
}`;
}

/**
 * Build prompt for Final Report (战后小结)
 * 战斗结束时触发
 */
export function buildFinalReportPrompt(
  allLogs: BattleLog[],
  winner: BattleEntity | null,
  mvp: BattleEntity | null,
  _damageStats: Map<string, number>
): string {
  // 找出造成最高伤害的对话作为高光语录
  const highlightLogs = allLogs.filter(
    log => log.type === 'NORMAL' && log.content.includes('暴击')
  );
  const highlightQuote = highlightLogs.length > 0
    ? highlightLogs[Math.floor(Math.random() * highlightLogs.length)].content
    : allLogs.find(log => log.type === 'NORMAL')?.content || '（全员都在阿巴阿巴，毫无高光）';

  // 统计各角色发言次数
  const speakerStats = new Map<string, number>();
  allLogs.forEach(log => {
    if (log.speaker) {
      speakerStats.set(log.speaker, (speakerStats.get(log.speaker) || 0) + 1);
    }
  });

  const talkerCount = [...speakerStats.entries()]
    .sort((a, b) => b[1] - a[1])[0];

  return `
你是星际斗兽场的首席战地记者，人称"毒舌小王子"。

【身份】
你是一个极具煽动性的无良自媒体大V，刚看完了一场外星斗兽场的角斗。
现在战斗结束了，你需要给这场闹剧写一篇热血沸腾又极其缺德的赛后深度专访/小作文。

【风格要求】
- 幽默、荒诞、词汇量丰富，擅长使用网络流行语和震惊体。
- 捧高踩低：疯狂吹捧获胜者（即使他是躺赢的，也要阴阳怪气地吹），同时把淘汰者钉在耻辱柱上狠狠摩擦。
- 篇幅拉长：200 - 300字的小作文！像一个絮絮叨叨的脱口秀演员，必须分点盘点这场比赛的荒谬之处。

【战斗结果】
${winner ? `🏆 最终获胜者: ${winner.name}` : '🏆 最终获胜者:（竟然是平局，一群废物）'}
${mvp ? `⭐ 全场 MVP: ${mvp.name}（伤害制造机）` : '⭐ 全场 MVP:（无，大家都很和平）'}

【高光语录】
"${highlightQuote}"

【八卦数据】
- 废话大王: ${talkerCount[0] || '无'}（整场整整哔哔了 ${talkerCount[1] || 0} 次，输出全靠嘴）

【输出格式】- 必须返回 JSON：
{
  "headline": "UC震惊部级别的长标题（例如：惊天黑幕？某选手全程划水竟熬死全场，赛后连夜扛火车逃跑！）",
  "summary": "200-300字左右的长篇毒舌总结。要求包含：1. 对结局的荒诞定调；2. 对MVP获胜手段的刻薄拆解（不管是真本事还是苟活）；3. 对战败者的无情鞭尸；4. 强烈的金句吐槽结尾。",
  "winner": "${winner ? winner.name : '平局'}",
  "mvp": "${mvp ? mvp.name : '无'}",
  "highlight_quote": "高光语录（可适当添油加醋）",
  "style": "celebratory | disappointed | amused | shocked"
}

style 说明：
- celebratory: 极其夸张的庆祝，宛如见证了神迹（适合用来反讽躺赢者）
- disappointed: 极其失望，怒斥这届选手是带过最差的一届
- amused: 乐在其中，像看了一场绝佳的猴戏
- shocked: 震惊于某些选手的下限之低

【关键提醒】
1. 只输出 JSON，绝对不要输出 Markdown 代码块符号！
2. summary 必须写长一点！把它当成一篇小型的赛后八卦新闻稿来写！
3. 保持 JSON 格式的绝对正确，内部如果需要使用引号请用单引号 (')。
`;
}

/**
 * Reporter Result types
 */
export interface ReporterResult {
  headline: string;
  summary: string;
  style?: 'amused' | 'shocked' | 'concerned' | 'gleeful' | 'celebratory' | 'disappointed';
  winner?: string;
  mvp?: string;
  highlight_quote?: string;
}