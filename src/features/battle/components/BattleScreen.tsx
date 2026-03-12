import { useEffect, useRef, useState } from 'react';
import { useBattleStore } from '../battleSlice';
import { fetchTurnData } from '../../../core/game-loop/mockLoop'; // ✅ 修正了路径
import { StarRadio } from '../../../components/ui/StarRadio';
import type { BattleEntity, BattleLog } from '../types';

// =============================================================================
// 1. 纯净的 CSS 动画定义 (直接注入)
// =============================================================================
const AnimationStyles = () => (
  <style>{`
    @keyframes floatUp {
      0% { opacity: 0; transform: translateY(10px); }
      100% { opacity: 1; transform: translateY(0); }
    }
    
    .animate-entry {
      opacity: 0; /* 默认隐藏，等待动画执行 */
      animation: floatUp 0.4s cubic-bezier(0.2, 0.8, 0.2, 1) forwards;
    }
  `}</style>
);

// =============================================================================
// 2. 实体卡片 (保持不变，加了一点点光效)
// =============================================================================
function EntityCard({ entity, isCurrentSpeaker }: { entity: BattleEntity; isCurrentSpeaker: boolean; }) {
  const hpPercent = Math.max(0, (entity.hp / entity.maxHp) * 100);
  return (
    <div className={`relative p-3 rounded-md border transition-all duration-300 ${isCurrentSpeaker ? 'border-cyan bg-cyan/10 shadow-[0_0_15px_rgba(6,182,212,0.2)] scale-[1.02]' : 'border-slate-800 bg-slate-900/50 opacity-70'}`}>
      {isCurrentSpeaker && <div className="absolute -top-1 -right-1 w-2 h-2 bg-cyan rounded-full animate-pulse shadow-[0_0_5px_#06b6d4]" />}
      <div className="flex items-center gap-2 mb-2">
        <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold border ${isCurrentSpeaker ? 'bg-cyan text-black border-cyan' : 'bg-slate-800 text-slate-400 border-slate-700'}`}>
          {entity.name.charAt(0)}
        </div>
        <span className={`font-mono text-sm font-bold ${isCurrentSpeaker ? 'text-cyan' : 'text-slate-400'}`}>{entity.name}</span>
      </div>
      <div className="space-y-1">
        <div className="flex justify-between text-xs text-muted"><span>HP</span><span>{entity.hp}/{entity.maxHp}</span></div>
        <div className="h-1.5 bg-slate-900 rounded-full overflow-hidden border border-slate-800">
          <div className={`h-full transition-all duration-500 ${hpPercent > 50 ? 'bg-green-500' : hpPercent > 25 ? 'bg-yellow-500' : 'bg-red-500'}`} style={{ width: `${hpPercent}%` }} />
        </div>
      </div>
    </div>
  );
}

// =============================================================================
// 3. 日志组件 - 视觉分层核心 (Visual Hierarchy)
// =============================================================================
function LogEntry({ log, isLast }: { log: BattleLog; isLast: boolean }) {
  // 只有最后一条才有动画；历史记录直接显示 (opacity-100)
  const animClass = isLast ? "animate-entry" : "opacity-100";
  
  // 延迟策略：让阅读有节奏感
  // 思考(0s) -> 说话(0.2s) -> 动作(0.5s) -> 裁判(0.8s)
  const d1 = { animationDelay: '0ms' };
  const d2 = { animationDelay: '200ms' };
  const d3 = { animationDelay: '500ms' };
  const d4 = { animationDelay: '800ms' };

  // --- 样式区分 ---
  
  // A. 系统/上帝指令 (特殊样式)
  if (log.type === 'GOD_COMMAND' || log.type === 'EVENT') {
    return (
      <div className={`mb-6 text-center border-y border-cyan/30 bg-cyan/5 py-2 ${animClass}`}>
        <span className="text-cyan font-bold tracking-widest text-xs uppercase">--- {log.content} ---</span>
      </div>
    );
  }

  // B. 标准战斗日志
  return (
    <div className="mb-8 relative group">
      {/* 1. 连接线 (Timeline) - 增加连贯感 */}
      <div className="absolute left-[-20px] top-0 bottom-0 w-px bg-slate-800 group-hover:bg-slate-700 transition-colors" />
      <div className="absolute left-[-24px] top-2 w-2 h-2 rounded-full bg-slate-800 border border-slate-600 group-hover:border-cyan transition-colors" />

      {/* 2. 角色发言区 (蓝色系) */}
      <div className={`pl-2 border-l-2 border-cyan/50 bg-gradient-to-r from-cyan/5 to-transparent rounded-r-lg p-3 ${animClass}`} style={d1}>
        
        {/* 💭 Thought (内心戏 - 灰色小字) */}
        {log.thought && (
          <div className={`text-xs text-slate-500 italic mb-2 flex gap-2 ${animClass}`} style={d1}>
             <span className="opacity-50">💭</span> 
             <span>{log.thought}</span>
          </div>
        )}

        {/* 🗣️ Speaker Name */}
        {log.speaker && (
          <div className="text-xs font-bold text-cyan mb-1 tracking-wider uppercase opacity-80">
            &lt; {log.speaker} &gt;
          </div>
        )}

        {/* 💬 Dialogue (核心台词 - 亮白大字) */}
        <div className={`text-base text-white font-medium leading-relaxed drop-shadow-md ${animClass}`} style={d2}>
          “{log.content}”
        </div>

        {/* ⚔️ Action (动作 - 绿色) */}
        {log.action && (
          <div className={`mt-2 text-xs text-green-400/80 font-mono border-t border-white/5 pt-2 ${animClass}`} style={d3}>
            * {log.action} *
          </div>
        )}
      </div>

      {/* 3. 裁判判决区 (醒目的黄色警告框 - 视觉独立) */}
      {log.judgeComment && (
        <div 
          className={`mt-3 ml-4 p-3 border border-yellow-600/30 bg-yellow-900/10 rounded-md relative overflow-hidden ${animClass}`} 
          style={d4}
        >
          {/* 装饰性背景条纹 */}
          <div className="absolute inset-0 opacity-10 bg-[length:4px_4px]" style={{ backgroundImage: 'linear-gradient(45deg, #ca8a04 25%, transparent 25%, transparent 50%, #ca8a04 50%, #ca8a04 75%, transparent 75%, transparent)' }} />
          
          <div className="relative flex items-start gap-3">
            <div className="text-xl">⚖️</div>
            <div>
               <div className="text-xs text-yellow-500 font-bold uppercase tracking-widest mb-0.5">System Verdict</div>
               <div className="text-sm text-yellow-100/90 font-mono">
                 {log.judgeComment}
               </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// =============================================================================
// 4. 主界面 (逻辑保持最简，只负责推数据)
// =============================================================================
export function BattleScreen() {
  const { 
    phase, entities, logs, currentSpeakerId, roundCount, 
    startFighting, addGodCommand, isGenerating, isPaused, togglePause, applyTurnResult 
  } = useBattleStore();
  
  const logsEndRef = useRef<HTMLDivElement>(null);
  const processingRef = useRef(false);
  const lastLogRef = useRef<BattleLog | null>(null);
  const [godPrompt, setGodPrompt] = useState('');

  // 自动滚动
  useEffect(() => {
    logsEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [logs]);

  // 记录上一条日志引用
  useEffect(() => {
    if (logs.length > 0) lastLogRef.current = logs[logs.length - 1];
  }, [logs]);

  // 核心循环
  useEffect(() => {
    if (phase !== 'FIGHTING' || !currentSpeakerId || isPaused || isGenerating || processingRef.current) return;

    const runCycle = async () => {
      processingRef.current = true;
      useBattleStore.getState().setGenerating(true);

      try {
        console.log(`🎬 Turn Start: ${currentSpeakerId}`);

        // 1. 请求数据
        const aiData = await fetchTurnData();

        // 2. 动态等待 (配合 CSS 动画时长)
        // 动画总时长大约是 0.8s (裁判出现) + 阅读时间
        // 我们给足 2.5秒 ~ 5秒 的阅读时间
        const lastLog = lastLogRef.current;
        let waitTime = 2000;
        if (lastLog) {
            const len = (lastLog.content?.length || 0) + (lastLog.thought?.length || 0);
            waitTime = Math.max(3000, 1500 + len * 80); 
        }
        
        console.log(`⏳ Reading: ${waitTime}ms`);
        await new Promise(r => setTimeout(r, waitTime));

        // 3. 提交
        if (!useBattleStore.getState().isPaused) {
           applyTurnResult(aiData); 
        }
      } catch (error) {
        console.error("Turn Error:", error);
        useBattleStore.getState().nextTurn();
      } finally {
        useBattleStore.getState().setGenerating(false);
        processingRef.current = false;
      }
    };

    runCycle();
  }, [phase, isPaused, currentSpeakerId]);

  // Handlers
  const handleStartBattle = () => startFighting();
  const handleGodPromptSubmit = (e: React.FormEvent) => { e.preventDefault(); if(godPrompt.trim()) { addGodCommand(godPrompt.trim()); setGodPrompt(''); }};

  if (phase !== 'FIGHTING') {
    return <div className="flex items-center justify-center h-full bg-black text-cyan"><button onClick={handleStartBattle} className="px-8 py-4 border border-cyan text-xl hover:bg-cyan hover:text-black transition-colors">INITIALIZE_BATTLE_SEQUENCE</button></div>;
  }

  return (
    <div className="flex flex-col h-full bg-[#0a0a0a] text-slate-300 font-sans relative overflow-hidden">
       <AnimationStyles />
       
       {/* 背景网格线 */}
       <div className="absolute inset-0 pointer-events-none opacity-5" style={{ backgroundImage: 'linear-gradient(#333 1px, transparent 1px), linear-gradient(90deg, #333 1px, transparent 1px)', backgroundSize: '40px 40px' }} />

       {/* Header */}
       <header className="flex justify-between items-center px-6 py-3 border-b border-slate-800 bg-black/80 backdrop-blur z-10">
          <div className="flex items-center gap-4">
            <h1 className="text-xl font-bold text-white tracking-tight">ALIVE <span className="text-cyan">ARENA</span></h1>
            <div className="px-2 py-0.5 text-xs bg-slate-800 rounded text-slate-400">ROUND {roundCount}</div>
            {isPaused && <span className="text-yellow-500 text-xs font-bold animate-pulse">⏸ PAUSED</span>}
            {isGenerating && !isPaused && <span className="text-cyan text-xs font-bold animate-pulse">📡 RECEIVING DATA...</span>}
          </div>
          <button 
            onClick={togglePause} 
            className={`px-4 py-1 text-xs font-bold border transition-colors ${isPaused ? 'border-green-600 text-green-500 hover:bg-green-900/20' : 'border-slate-600 text-slate-400 hover:bg-slate-800'}`}
          >
            {isPaused ? 'RESUME' : 'PAUSE'}
          </button>
       </header>

       <div className="flex-1 flex overflow-hidden relative z-0">
          {/* Entity List */}
          <aside className="w-64 p-4 border-r border-slate-800 bg-black/40 overflow-y-auto space-y-3">
             {entities.map(e => <EntityCard key={e.id} entity={e} isCurrentSpeaker={e.id === currentSpeakerId} />)}
          </aside>

          {/* Main Logs Area */}
          <main className="flex-1 p-0 overflow-y-auto relative scroll-smooth">
             <div className="max-w-3xl mx-auto py-8 px-6">
                 {logs.map((log, i) => (
                   <LogEntry key={log.id} log={log} isLast={i === logs.length - 1} /> 
                 ))}
                 <div ref={logsEndRef} className="h-24" />
             </div>
          </main>
          
          <StarRadio visible={isGenerating} />
       </div>

       {/* Footer */}
       <footer className="p-4 border-t border-slate-800 bg-black/80 z-10">
          <form onSubmit={handleGodPromptSubmit} className="max-w-3xl mx-auto flex gap-3">
             <input type="text" value={godPrompt} onChange={e => setGodPrompt(e.target.value)} className="flex-1 bg-slate-900 border border-slate-700 rounded px-4 py-2 text-white focus:border-cyan focus:outline-none placeholder:text-slate-600" placeholder="Type a God Command..." />
             <button type="submit" disabled={!godPrompt.trim()} className="px-6 py-2 bg-cyan text-black font-bold rounded hover:bg-cyan-400 disabled:opacity-50">SEND</button>
          </form>
       </footer>
    </div>
  );
}