/**
 * FinalReportCard.tsx
 * 修复版：增加 STATIC_ACTORS 反向查找，解决战报无法归档的问题
 */
import { useState, useMemo } from 'react';
import { useMetaStore } from '../../meta/metaSlice';
import { useBattleStore } from '../battleSlice';
import { STATIC_ACTORS } from '../../../core/constants'; // 👈 1. 引入户口本
import type { FinalReport } from '../types';

interface FinalReportCardProps {
  report: FinalReport;
  onClose: () => void;
  isArchived?: boolean;
}

// ... (这里保留之前的解析逻辑 regexScrape, universalParse, normalizeReport) ...
// 为节省篇幅，我把中间的解析函数省略了，请保留你原来的解析逻辑代码，
// 或者直接复制下面整合好的完整代码

// 🔥 第三级火箭：正则暴力抓取
const regexScrape = (text: string): any => {
  try {
    const headlineMatch = text.match(/['"]headline['"]\s*:\s*['"](.*?)['"]/s) || 
                          text.match(/headline\s*:\s*['"](.*?)['"]/s);
    const summaryMatch = text.match(/['"]summary['"]\s*:\s*['"](.*?)['"]/s) || 
                         text.match(/summary\s*:\s*['"](.*?)['"]/s);
    if (headlineMatch || summaryMatch) {
      return {
        headline: headlineMatch ? headlineMatch[1] : '战报信号恢复中...',
        summary: summaryMatch ? summaryMatch[1] : text,
        highlightQuote: ''
      };
    }
  } catch (e) { console.error(e); }
  return null;
};

// 🔥 核心解析器
const universalParse = (input: any): any => {
  if (!input) return null;
  if (typeof input === 'object') return input;
  const text = String(input).trim().replace(/^```json\s*/, '').replace(/^```js\s*/, '').replace(/^```\s*/, '').replace(/\s*```$/, '');
  try { return JSON.parse(text); } catch (e) {}
  try { if (text.startsWith('{') || text.startsWith('[')) { return new Function('return ' + text)(); } } catch (e) {}
  const scraped = regexScrape(text);
  if (scraped) return scraped;
  return null;
};

// 归一化
const normalizeReport = (data: any): { headline: string; summary: string; highlightQuote?: string } => {
  let parsed = universalParse(data);
  if (!parsed || typeof parsed !== 'object') {
    return { headline: '战报数据解析异常', summary: String(data), highlightQuote: '' };
  }
  if (parsed.headline && typeof parsed.headline === 'string' && parsed.headline.trim().startsWith('{')) {
     const nested = universalParse(parsed.headline);
     if (nested) parsed = { ...parsed, ...nested };
  }
  return {
    headline: parsed.headline || '最新战报',
    summary: typeof parsed.summary === 'object' ? JSON.stringify(parsed.summary) : (parsed.summary || ''),
    highlightQuote: parsed.highlight_quote || parsed.highlightQuote || parsed.highlights?.[0]?.quote || ''
  };
};

export function FinalReportCard({ report, onClose, isArchived = false }: FinalReportCardProps) {
  const saveReport = useMetaStore((state) => state.saveReport);
  const entities = useBattleStore((state) => state.entities); // 这是一个备选方案

  // 🔒 锁定解析结果
  const reportData = useMemo(() => normalizeReport(report), [report]);
  const [isSaved, setIsSaved] = useState(false);

  const handleSave = () => {
    // 1. 获取 MVP 名字
    let mvpName = report.mvp;
    if (!mvpName) {
        // 容错：没人？找个活人
        const winner = entities.find(e => e.isAlive);
        mvpName = winner ? winner.name : entities[0]?.name;
    }

    if (!mvpName) {
        alert('战报数据异常：没有 MVP 名字，无法归档。');
        return;
    }

    // 🔥 2. 核心修复：查户口本 (反向查找 ID)
    // 我们拿着名字去 STATIC_ACTORS 里找对应的 key (entity_x)
    const staticEntry = Object.entries(STATIC_ACTORS).find(([_, data]) => data.name === mvpName);
    
    let targetActorId = '';

    if (staticEntry) {
        // 找到了！这是最稳的 ID
        targetActorId = staticEntry[0]; 
        console.log(`🔍 [战报归档] 通过户口本找到: ${mvpName} -> ${targetActorId}`);
    } else {
        // 没找到？尝试去 Battle Store 的实体里找找看 (备选)
        console.warn(`⚠️ [战报归档] 户口本里没找到 ${mvpName}，尝试从战场实体查找...`);
        const entity = entities.find(e => e.name === mvpName);
        if (entity) targetActorId = entity.id;
    }
    
    // 3. 最终检查
    if (!targetActorId) {
      alert(`归档失败：无法在档案库中找到角色 "${mvpName}"。\n请检查 constants/index.ts 中是否注册了该角色。`);
      return;
    }

    // 4. 执行保存
    const result = saveReport(targetActorId, report, false);

    if (result === false) {
      alert('该高光时刻已收藏过了！');
    } else if (result === 'FULL') {
      // 这里的 getActor 也要确保能拿到数据
      const actor = useMetaStore.getState().getActor(targetActorId); 
      const currentCount = actor?.savedReports?.length || 0;
      if (confirm(`收藏夹已满 (${currentCount}/5)！是否覆盖最早的一条高光时刻？`)) {
        saveReport(targetActorId, report, true);
        setIsSaved(true);
        alert(`已覆盖旧存档！(归档至: ${targetActorId})`);
      }
    } else {
      setIsSaved(true);
      alert(`收藏成功！(归档至: ${targetActorId})`);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/90 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="max-w-2xl w-full bg-gradient-to-br from-slate-900 to-slate-800 border border-cyan-500/50 rounded-xl p-6 shadow-[0_0_40px_rgba(6,182,212,0.2)] animate-in fade-in zoom-in duration-300">
        
        {/* Header */}
        <div className="text-center mb-6">
          <div className="text-4xl mb-2 animate-bounce">🏆</div>
          <h2 className="text-2xl font-bold text-white tracking-wider bg-clip-text text-transparent bg-gradient-to-r from-yellow-400 to-orange-500">
            {reportData.headline}
          </h2>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-2 gap-4 mb-6">
          <div className="bg-slate-900/50 p-3 rounded-lg text-center border border-slate-700/50">
            <div className="text-xs text-slate-400 uppercase tracking-widest mb-1">Winner</div>
            <div className="text-xl font-bold text-yellow-400 truncate">{report.winner || '未知'}</div>
          </div>
          <div className="bg-slate-900/50 p-3 rounded-lg text-center border border-slate-700/50">
            <div className="text-xs text-slate-400 uppercase tracking-widest mb-1">MVP</div>
            <div className="text-xl font-bold text-cyan-400 truncate">{report.mvp || '未知'}</div>
          </div>
        </div>

        {/* Summary Content */}
        <div className="bg-black/40 p-5 rounded-lg mb-4 border-l-4 border-cyan-500 overflow-y-auto max-h-64">
          <p className="text-base text-slate-300 leading-relaxed font-mono whitespace-pre-wrap">
            {reportData.summary}
          </p>
        </div>

        {/* Highlight Quote */}
        {reportData.highlightQuote && (
          <div className="mt-4 pl-4 mb-6 relative">
            <div className="absolute left-0 top-0 bottom-0 w-1 bg-purple-500 rounded-full"></div>
            <div className="text-xs text-purple-400 uppercase mb-2 tracking-widest flex items-center gap-2">
              <span>🎙️</span> 赛后采访高光
            </div>
            <p className="text-lg text-purple-200 italic font-serif">"{reportData.highlightQuote}"</p>
          </div>
        )}

        {/* Buttons */}
        <div className="space-y-3">
          {!isArchived && !isSaved && (
            <button
              onClick={handleSave}
              className="w-full py-3 bg-indigo-600/20 border border-indigo-500/50 text-indigo-300 font-bold rounded hover:bg-indigo-600/40 hover:scale-[1.02] transition-all duration-200 flex items-center justify-center gap-2"
            >
              <span>💾</span> 收藏至 {report.mvp || 'MVP'} 的档案
            </button>
          )}

          <button
            onClick={onClose}
            className="w-full py-4 bg-cyan-950/30 border border-cyan-500/50 text-cyan-400 font-bold tracking-widest rounded hover:bg-cyan-900/50 hover:text-cyan-200 transition-all duration-200"
          >
            关闭新闻稿 ➡️ 查看最终战损排名
          </button>
        </div>

      </div>
    </div>
  );
}