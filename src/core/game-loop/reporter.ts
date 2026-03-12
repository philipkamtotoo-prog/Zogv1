/**
 * Reporter - Battle Reporting System
 * Handles periodic briefings and final reports
 * @module core/game-loop
 */
import type { BattleLog, BattleEntity, PeriodicBriefing as PeriodicBriefingType, FinalReport as FinalReportType } from '../../features/battle/types';
import { llmClient } from '../llm/client';
import { buildPeriodicBriefingPrompt, buildFinalReportPrompt } from '../llm/reporterPrompt';
import { useBattleStore } from '../../features/battle/battleSlice';

// =============================================================================
// Nuclear Parser (源头核弹解析器)
// =============================================================================

const aggressiveParse = (input: any): any => {
  if (!input) return null;
  if (typeof input === 'object') return input;

  const text = String(input).trim();
  
  // 1. 移除 Markdown 标记
  const cleanText = text
    .replace(/^```json\s*/, '')
    .replace(/^```js\s*/, '')
    .replace(/^```\s*/, '')
    .replace(/\s*```$/, '');

  // 2. 尝试标准 JSON 解析
  try {
    return JSON.parse(cleanText);
  } catch (e) {
    // ignore
  }

  // 3. 尝试 JS 对象执行 (处理单引号)
  try {
    if (cleanText.startsWith('{') || cleanText.startsWith('[')) {
      // eslint-disable-next-line no-new-func
      return new Function('return ' + cleanText)();
    }
  } catch (e) {
    console.warn("[Reporter] Nuclear parse object evaluation failed:", e);
  }

  // 4. Final Fallback: Return the cleaned string itself
  // The caller can then decide how to use it (e.g. as a summary)
  return { summary: cleanText };
};

// =============================================================================
// Utility Functions
// =============================================================================

function calculateDamageStats(logs: BattleLog[]): Map<string, number> {
  const stats = new Map<string, number>();
  logs.forEach(log => {
    if (log.type === 'SYSTEM' && log.content.includes('造成了')) {
      const match = log.content.match(/(\S+) 对 (\S+) 造成了 (\d+) 点伤害/);
      if (match) {
        const attacker = match[1];
        const damage = parseInt(match[3], 10);
        stats.set(attacker, (stats.get(attacker) || 0) + damage);
      }
    }
  });
  return stats;
}

function findMVP(damageStats: Map<string, number>, entities: BattleEntity[]): BattleEntity | null {
  let maxDamage = 0;
  let mvp: BattleEntity | null = null;
  entities.forEach(entity => {
    const damage = damageStats.get(entity.name) || 0;
    if (damage > maxDamage) {
      maxDamage = damage;
      mvp = entity;
    }
  });
  return mvp;
}

function findWinner(entities: BattleEntity[]): BattleEntity | null {
  const alive = entities.filter(e => e.isAlive);
  return alive.length === 1 ? alive[0] : null;
}

// =============================================================================
// Main Functions
// =============================================================================

/**
 * 检测本回合的伤亡名单
 */
function detectCasualties(logs: BattleLog[], entities: BattleEntity[]): string[] {
  const casualties: string[] = [];

  // 从日志中检测死亡
  logs.forEach(log => {
    if (log.type === 'SYSTEM' && log.content.includes('阵亡')) {
      // 尝试提取角色名
      const match = log.content.match(/(.+?)阵亡/);
      if (match) {
        casualties.push(match[1]);
      }
    }
  });

  // 也可以从实体状态检测（hp 为 0 的）
  entities.forEach(e => {
    if (e.hp === 0 && !e.isAlive) {
      // 如果日志中没有提到，但状态已死亡，也加入
      if (!casualties.includes(e.name)) {
        casualties.push(e.name);
      }
    }
  });

  return casualties;
}

export async function generatePeriodicBriefing(): Promise<void> {
  const store = useBattleStore.getState();
  const { logs, roundCount, entities } = store;

  if (roundCount <= 1) return;
  const targetRound = roundCount - 1;

  useBattleStore.setState({ isGeneratingBriefing: true });

  try {
    // 【修改】传入全体角色 + 伤亡名单
    const allEntities = entities; // 不过滤，包含已死亡的
    const casualties = detectCasualties(logs, entities);

    const prompt = buildPeriodicBriefingPrompt(logs, targetRound, allEntities, casualties);
    const result = await llmClient.generateSimple(prompt, {
      model: 'Qwen/Qwen2.5-72B-Instruct',
      maxTokens: 300,
      temperature: 0.9,
    });

    const parsedData = aggressiveParse(result); // 🔥 使用核弹解析

    if (parsedData) {
      const briefing: PeriodicBriefingType = {
        id: crypto.randomUUID(),
        roundCount: targetRound,
        timestamp: Date.now(),
        headline: parsedData.headline || '战况速报',
        summary: parsedData.summary || result,
        style: parsedData.style || 'amused',
      };

      useBattleStore.setState(state => ({
        periodicBriefings: [...state.periodicBriefings, briefing],
        isGeneratingBriefing: false,
      }));
    } else {
      useBattleStore.setState({ isGeneratingBriefing: false });
    }
  } catch (error) {
    console.error('[Reporter] Error generating briefing:', error);
    useBattleStore.setState({ isGeneratingBriefing: false });
  }
}

export async function generateFinalReport(): Promise<any | null> {
  const store = useBattleStore.getState();
  const { logs, entities } = store;

  useBattleStore.setState({ isGeneratingFinalReport: true });

  try {
    console.log('[Reporter] Generating final report...');
    
    // Stats calculation
    const damageStats = calculateDamageStats(logs);
    const winner = findWinner(entities);
    const mvp = findMVP(damageStats, entities);

    // Logs slicing
    const simplifiedLogs = logs.length > 45
      ? [
          ...logs.slice(0, 5),
          { type: 'SYSTEM' as const, content: '... (中间省略) ...', id: 'mid', timestamp: Date.now(), speaker: 'SYSTEM' },
          ...logs.slice(-40)
        ]
      : logs;

    const prompt = buildFinalReportPrompt(simplifiedLogs, winner, mvp, damageStats);

    const result = await llmClient.generateSimple(prompt, {
      model: 'Qwen/Qwen2.5-72B-Instruct',
      maxTokens: 600,
      temperature: 0.9,
    });

    // 🔥 核心修改：使用 aggressiveParse 解析任意格式的 JS/JSON
    const parsedData = aggressiveParse(result);

    if (parsedData) {
      const finalReport: FinalReportType = {
        id: crypto.randomUUID(),
        timestamp: Date.now(),
        headline: parsedData.headline || '最终战报',
        // 确保 summary 是字符串
        summary: typeof parsedData.summary === 'object' ? JSON.stringify(parsedData.summary) : (parsedData.summary || result),
        winner: parsedData.winner || winner?.name || 'Unknown',
        mvp: parsedData.mvp || mvp?.name || 'Unknown',
        // 兼容各种字段名
        highlightQuote: parsedData.highlight_quote || parsedData.highlightQuote || parsedData.highlights?.[0]?.quote || '',
        style: parsedData.style || 'celebratory',
      };

      useBattleStore.setState({
        finalReport,
        isGeneratingFinalReport: false,
      });

      console.log('[Reporter] Final report generated successfully:', finalReport.headline);
      return parsedData;
    } else {
      console.warn('[Reporter] Failed to parse final report raw text:', result);
      
      // 兜底逻辑：虽然解析失败，但至少把原始文本展示出来
      const fallbackReport: FinalReportType = {
        id: crypto.randomUUID(),
        timestamp: Date.now(),
        headline: "战报信号干扰 (解析失败)",
        summary: result, // 直接显示 LLM 输出的全文，不再截断
        winner: winner?.name || "Unknown",
        mvp: mvp?.name || "Unknown",
        highlightQuote: "",
        style: "disappointed",
      };

      useBattleStore.setState({
        finalReport: fallbackReport,
        isGeneratingFinalReport: false,
      });
      return null;
    }

  } catch (error) {
    console.error('[Reporter] Error generating final report:', error);
    
    const fallbackReport: FinalReportType = {
      id: crypto.randomUUID(),
      timestamp: Date.now(),
      headline: "信号连接中断",
      summary: "无法连接到星际记者服务器。",
      winner: findWinner(entities)?.name || "Unknown",
      mvp: findMVP(calculateDamageStats(logs), entities)?.name || "Unknown",
      highlightQuote: "",
      style: "disappointed",
    };

    useBattleStore.setState({
      finalReport: fallbackReport,
      isGeneratingFinalReport: false,
    });
    return null;
  }
}

export function fireAndForgetReporter(type: 'PERIODIC'): void {
  if (type === 'PERIODIC') {
    generatePeriodicBriefing();
  }
}

export function getReporterState() {
  const store = useBattleStore.getState();
  return {
    periodicBriefings: store.periodicBriefings,
    finalReport: store.finalReport,
    isGeneratingBriefing: store.isGeneratingBriefing,
    isGeneratingFinalReport: store.isGeneratingFinalReport,
  };
}