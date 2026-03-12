/**
 * Log Entry Component
 * 战斗日志条目组件 - 视觉分层核心
 * @module features/battle/components
 */

import type { BattleLog } from '../types';

// =============================================================================
// 正则高亮渲染函数 - 智能分离角色名和伤害数字
// =============================================================================
const renderSystemLog = (text: string): React.ReactNode => {
  // 正则表达式：匹配英文角色名(支持中间带横线，如 T-Dog, Zog)或者是纯数字
  const parts = text.split(/([A-Za-z]+(?:-[A-Za-z]+)?|\d+)/);

  return parts.map((part, index) => {
    // 如果是角色名字，渲染为青色发光
    if (/^[A-Za-z]+(?:-[A-Za-z]+)?$/.test(part)) {
      return (
        <span key={index} className="text-cyan-400 font-bold drop-shadow-[0_0_5px_rgba(34,211,238,0.8)]">
          {part}
        </span>
      );
    }
    // 如果是伤害数字，渲染为红色醒目大字
    if (/^\d+$/.test(part)) {
      return (
        <span key={index} className="text-red-400 font-bold text-lg drop-shadow-[0_0_5px_rgba(248,113,113,0.8)] px-1">
          {part}
        </span>
      );
    }
    // 普通中文字符
    return <span key={index} className="text-slate-300">{part}</span>;
  });
};

// =============================================================================
// CSS 动画定义 (直接注入)
// =============================================================================
export const AnimationStyles = () => (
  <style>{`
    @keyframes floatUp {
      0% { opacity: 0; transform: translateY(10px); }
      100% { opacity: 1; transform: translateY(0); }
    }

    .animate-entry {
      opacity: 0;
      animation: floatUp 0.4s cubic-bezier(0.2, 0.8, 0.2, 1) forwards;
    }
  `}</style>
);

interface LogEntryProps {
  log: BattleLog;
  isLast: boolean;
}

/**
 * Log Entry - 战斗日志条目组件
 * 负责渲染各类战斗日志（时间线分隔、系统消息、角色发言、裁判判决）
 */
export function LogEntry({ log, isLast }: LogEntryProps) {
  // 只有最后一条才有动画；历史记录直接显示 (opacity-100)
  const animClass = isLast ? "animate-entry" : "opacity-100";

  // 延迟策略：让阅读有节奏感
  // 思考(0s) -> 说话(0.2s) -> 动作(0.5s) -> 裁判(0.8s)
  const d1 = { animationDelay: '0ms' };
  const d2 = { animationDelay: '200ms' };
  const d3 = { animationDelay: '500ms' };
  const d4 = { animationDelay: '800ms' };

  // --- 样式区分 ---

  // A. 时间线分隔（上帝指令干预时）
  if (log.type === 'TIMELINE_DIVIDER') {
    return (
      <div className="my-8 flex items-center justify-center opacity-80 animate-entry">
        <div className="h-px flex-1 bg-gradient-to-r from-transparent to-cyan border-none"></div>
        <span className="px-4 text-xs font-mono text-cyan uppercase tracking-[0.3em] drop-shadow-[0_0_8px_rgba(6,182,212,0.8)]">
          ⚡ TIMELINE ALTERED
        </span>
        <div className="h-px flex-1 bg-gradient-to-l from-transparent to-cyan border-none"></div>
      </div>
    );
  }

  // B. 系统/上帝指令 (特殊样式)
  if (log.type === 'GOD_COMMAND' || log.type === 'EVENT') {
    return (
      <div className={`mb-6 text-center border-y border-cyan/30 bg-cyan/5 py-2 ${animClass}`}>
        <span className="text-cyan font-bold tracking-widest text-xs uppercase">--- {log.content} ---</span>
      </div>
    );
  }

  // B2. 裁判/系统判决 (带正则高亮)
  if (log.type === 'SYSTEM' || log.speaker === '裁判') {
    return (
      <div className={`mb-6 ml-4 p-3 border-l-2 border-yellow-500/50 bg-yellow-900/10 rounded-r-lg ${animClass}`}>
        <div className="text-xs font-bold text-yellow-500 mb-1 tracking-wider uppercase opacity-80">
          ⚖ {log.speaker || '裁判'}
        </div>
        <div className="text-sm font-mono leading-relaxed">
          {renderSystemLog(log.content)}
        </div>
      </div>
    );
  }

  // B3. DM 旁白/动作描述 (绿色系)
  if (log.type === 'NARRATIVE' || log.speaker === '动作描述') {
    return (
      <div className={`mb-4 ml-4 p-3 border-l-2 border-green-500/50 bg-green-900/10 rounded-r-lg ${animClass}`}>
        <div className="text-xs font-bold text-green-500 mb-1 tracking-wider uppercase opacity-80">
          🎬 {log.speaker || 'DM'}
        </div>
        <div className="text-sm text-green-100/90 italic leading-relaxed">
          {log.content}
        </div>
      </div>
    );
  }

  // C. 标准战斗日志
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
          "{log.content}"
        </div>

        {/* ⚔️ Action (动作 - 绿色) */}
        {log.action && (
          <div className={`mt-2 text-xs text-green-400/80 font-mono border-t border-white/5 pt-2 ${animClass}`} style={d3}>
            * {log.action} *
          </div>
        )}
      </div>

      {/* 3. 裁判判决区 - 检测越权指令 */}
      {log.judgeComment && (
        (() => {
          const isBlockedCommand = log.judgeComment.includes('🚫');

          // 越权指令：红色横幅样式（独立高亮）
          if (isBlockedCommand) {
            return (
              <div
                className={`mt-3 ml-4 p-4 border-2 border-red-500/50 bg-red-900/20 rounded-lg relative overflow-hidden ${animClass}`}
                style={d4}
              >
                {/* 红色闪烁背景效果 */}
                <div className="absolute inset-0 bg-red-500/5 animate-pulse" />

                <div className="relative flex items-start gap-3">
                  <div className="text-2xl">🚫</div>
                  <div>
                    <div className="text-xs text-red-400 font-bold uppercase tracking-widest mb-1">指令被拦截</div>
                    <div className="text-sm text-red-100 font-mono">
                      {log.judgeComment.replace('🚫', '').trim()}
                    </div>
                  </div>
                </div>
              </div>
            );
          }

          // 正常裁判评价：黄色警告框
          return (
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
          );
        })()
      )}
    </div>
  );
}
