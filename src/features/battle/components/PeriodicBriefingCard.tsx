/**
 * Periodic Briefing Card Component
 * 战中简报显示组件
 * @module features/battle/components
 */

import type { PeriodicBriefing } from '../types';

interface PeriodicBriefingCardProps {
  briefing: PeriodicBriefing;
}

/**
 * Periodic Briefing Display - 战中简报
 */
export function PeriodicBriefingCard({ briefing }: PeriodicBriefingCardProps) {
  const styleColors: Record<string, string> = {
    amused: 'border-yellow-500 bg-yellow-500/10',
    shocked: 'border-red-500 bg-red-500/10',
    concerned: 'border-blue-500 bg-blue-500/10',
    gleeful: 'border-purple-500 bg-purple-500/10',
    celebratory: 'border-green-500 bg-green-500/10',
    disappointed: 'border-slate-500 bg-slate-500/10',
  };

  return (
    <div className={`mb-4 p-4 border rounded-lg ${styleColors[briefing.style] || styleColors.amused} animate-entry`}>
      <div className="flex items-center gap-2 mb-2">
        <span className="text-lg">📰</span>
        <span className="text-xs text-slate-400 uppercase tracking-wider">第 {briefing.roundCount} 回合战报</span>
      </div>
      <h3 className="text-sm font-bold text-white mb-1">{briefing.headline}</h3>
      <p className="text-xs text-slate-300">{briefing.summary}</p>
    </div>
  );
}
