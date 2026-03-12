/**
 * Agent Dashboard - Full Screen Agent Management Page
 * @module features/meta/components
 */
import { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMetaStore } from '../metaSlice';
import { STATIC_ACTORS } from '../../../core/constants';
import { ActorDetailModal } from './ActorDetailModal';

export function AgentDashboard() {
  const navigate = useNavigate();
  const [selectedActorId, setSelectedActorId] = useState<string | null>(null);

  // Get dynamic data from MetaStore
  const actorsMap = useMetaStore((state) => state.actors);
  const addSalaryDev = useMetaStore((state) => state.addSalaryDev);
  const setMaxAffinityDev = useMetaStore((state) => state.setMaxAffinityDev);
  const unlockCosmetic = useMetaStore((state) => state.unlockCosmetic);
  const setInjectedPrompt = useMetaStore((state) => state.setInjectedPrompt);
  const getAffinityProgress = useMetaStore((state) => state.getAffinityProgress);

  // Combined data: static + dynamic
  const combinedActors = useMemo(() => {
    // STATIC_ACTORS is a Record, convert to array with id
    const actorsList = Object.entries(STATIC_ACTORS).map(([id, data]) => ({
      id,
      ...data,
      personality: data.desc, // Use desc as personality for the agent card
    }));
    return actorsList.map(actor => {
      const meta = actorsMap[actor.id];
      const progress = getAffinityProgress(actor.id);
      return {
        ...actor,
        // Dynamic data from MetaStore
        salary: meta?.salary || 0,
        affinityLevel: meta?.affinityLevel || 1,
        totalGoldSpent: meta?.totalGoldSpent || 0,
        cosmeticSlot1: meta?.cosmeticSlot1 || null,
        cosmeticSlot2: meta?.cosmeticSlot2 || null,
        injectedPrompt: meta?.injectedPrompt || null,
        // Progress
        progress,
      };
    });
  }, [actorsMap, getAffinityProgress]);

  const handleUnlockCosmetic = (actorId: string, slot: 1 | 2) => {
    const emoji = window.prompt('请输入要装备的 Emoji:');
    if (!emoji) return;

    const cost = slot === 1 ? 50 : 150;
    const confirm = window.confirm(`确认花费 ${cost} S 币购买 ${emoji}?`);
    if (!confirm) return;

    const success = unlockCosmetic(actorId, slot, emoji, cost);
    if (!success) {
      alert('解锁失败！可能原因：好感度不足或S币不够');
    }
  };

  const handleInjectPrompt = (actorId: string) => {
    const prompt = window.prompt('请输入要注入的灵魂指令 (30字以内):');
    if (!prompt || prompt.length > 30) {
      alert('指令无效，请输入30字以内的文字');
      return;
    }

    const success = setInjectedPrompt(actorId, prompt, 200, 500); // id, prompt, 200S + 500G
    if (!success) {
      alert('注入失败！可能原因：好感度不足(Lv5)或货币不够');
    }
  };

  const handleClearData = () => {
    if (confirm('⚠️ 警告：确定要删除所有存档（金钱、战绩）吗？此操作不可恢复！')) {
      localStorage.clear();
      indexedDB.deleteDatabase('keyval-store');
      window.location.reload();
    }
  };

  return (
    <div className="min-h-screen bg-[#0a0a0f] text-slate-200 p-6">
      {/* Header */}
      <div className="flex justify-between items-center mb-8 pb-4 border-b border-slate-700">
        <h1 className="text-2xl font-bold text-yellow-400">🏢 经纪人办公室</h1>
        <button
          onClick={() => navigate('/')}
          className="px-4 py-2 bg-slate-700 hover:bg-slate-600 text-slate-200 rounded"
        >
          ← 返回大厅
        </button>
      </div>

      {/* Grid Layout */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
        {combinedActors.map((actor) => (
          <AgentCard
            key={actor.id}
            actor={actor}
            isSelected={selectedActorId === actor.id}
            onSelect={() => setSelectedActorId(selectedActorId === actor.id ? null : actor.id)}
            onUnlockCosmetic={handleUnlockCosmetic}
            onInjectPrompt={handleInjectPrompt}
            onAddSalary={() => addSalaryDev(actor.id, 100)}
            onMaxAffinity={() => setMaxAffinityDev(actor.id)}
          />
        ))}
      </div>

      {/* Hard Reset Button */}
      <button
        className="fixed bottom-4 right-4 bg-red-900/50 text-red-500 text-xs px-3 py-2 border border-red-800 rounded hover:bg-red-800 hover:text-white transition-colors"
        onClick={handleClearData}
      >
        🗑️ HARD RESET
      </button>

      {/* Actor Detail Modal */}
      {selectedActorId && (
        <ActorDetailModal
          actorId={selectedActorId}
          onClose={() => setSelectedActorId(null)}
        />
      )}
    </div>
  );
}

// Agent Card Component
interface AgentCardProps {
  actor: {
    id: string;
    name: string;
    avatar: string;
    personality: string;
    salary: number;
    affinityLevel: number;
    totalGoldSpent: number;
    cosmeticSlot1: string | null;
    cosmeticSlot2: string | null;
    injectedPrompt: string | null;
    progress: { current: number; next: number; level: number; progressPercent: number };
  };
  isSelected: boolean;
  onSelect: () => void;
  onUnlockCosmetic: (actorId: string, slot: 1 | 2) => void;
  onInjectPrompt: (actorId: string) => void;
  onAddSalary: () => void;
  onMaxAffinity: () => void;
}

function AgentCard({
  actor,
  isSelected,
  onSelect,
  onUnlockCosmetic,
  onInjectPrompt,
  onAddSalary,
  onMaxAffinity,
}: AgentCardProps) {
  const canUnlockSlot1 = actor.affinityLevel >= 2;
  const canUnlockSlot2 = actor.affinityLevel >= 7;
  const canInject = actor.affinityLevel >= 5;

  return (
    <div
      className={`bg-slate-800 rounded-lg border-2 overflow-hidden transition-all cursor-pointer ${
        isSelected ? 'border-yellow-500' : 'border-slate-700 hover:border-slate-600'
      }`}
      onClick={onSelect}
    >
      {/* Avatar Header */}
      <div className="h-24 bg-gradient-to-br from-slate-700 to-slate-900 flex items-center justify-center text-6xl">
        {actor.cosmeticSlot1 || '👤'}
      </div>

      {/* Content */}
      <div className="p-4 space-y-3">
        {/* Name & Level */}
        <div className="flex justify-between items-start">
          <div>
            <h3 className="font-bold text-white text-lg">{actor.name}</h3>
            <p className="text-xs text-slate-500 truncate max-w-[120px]">{actor.personality}</p>
          </div>
          <div className="text-right">
            <div className="text-yellow-400 font-mono">💵 {actor.salary} S</div>
            <div className="text-pink-400 text-sm">♥ Lv{actor.affinityLevel}</div>
          </div>
        </div>

        {/* Progress Bar */}
        <div>
          <div className="flex justify-between text-xs text-slate-500 mb-1">
            <span>好感度</span>
            <span>{actor.progress.current} / {actor.progress.next === Infinity ? 'MAX' : actor.progress.next}</span>
          </div>
          <div className="h-2 bg-slate-700 rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-pink-600 to-pink-400"
              style={{ width: `${actor.progress.progressPercent}%` }}
            />
          </div>
        </div>

        {/* Cosmetics Display */}
        <div className="flex gap-2 text-2xl">
          <button
            onClick={(e) => { e.stopPropagation(); onUnlockCosmetic(actor.id, 1); }}
            className={`w-10 h-10 rounded flex items-center justify-center border-2 transition-colors ${
              canUnlockSlot1
                ? 'border-slate-500 hover:border-yellow-500 hover:bg-slate-700'
                : 'border-slate-700 opacity-50 cursor-not-allowed'
            }`}
            title={canUnlockSlot1 ? '点击装备槽位1 (50S)' : `需要Lv2好感度`}
            disabled={!canUnlockSlot1}
          >
            {actor.cosmeticSlot1 || '⚪'}
          </button>
          <button
            onClick={(e) => { e.stopPropagation(); onUnlockCosmetic(actor.id, 2); }}
            className={`w-10 h-10 rounded flex items-center justify-center border-2 transition-colors ${
              canUnlockSlot2
                ? 'border-slate-500 hover:border-yellow-500 hover:bg-slate-700'
                : 'border-slate-700 opacity-50 cursor-not-allowed'
            }`}
            title={canUnlockSlot2 ? '点击装备槽位2 (150S)' : `需要Lv7好感度`}
            disabled={!canUnlockSlot2}
          >
            {actor.cosmeticSlot2 || '⚪'}
          </button>
          <div className="flex-1" />
          <button
            onClick={(e) => { e.stopPropagation(); onInjectPrompt(actor.id); }}
            className={`px-3 py-1 text-xs rounded transition-colors ${
              canInject
                ? 'bg-cyan-700 hover:bg-cyan-600 text-cyan-200'
                : 'bg-slate-700 text-slate-500 cursor-not-allowed'
            }`}
            disabled={!canInject}
          >
            {canInject ? '✨ 注入' : `需要Lv5`}
          </button>
        </div>

        {/* Injected Prompt Preview */}
        {actor.injectedPrompt && (
          <div className="p-2 bg-slate-900 rounded text-xs text-slate-400 truncate">
            📝 {actor.injectedPrompt}
          </div>
        )}

        {/* DEV Buttons */}
        <div className="flex gap-1 pt-2 border-t border-slate-700">
          <button
            onClick={(e) => { e.stopPropagation(); onAddSalary(); }}
            className="flex-1 px-2 py-1 bg-yellow-700/50 text-yellow-200 text-xs rounded hover:bg-yellow-600 transition-colors"
          >
            [DEV +100S]
          </button>
          <button
            onClick={(e) => { e.stopPropagation(); onMaxAffinity(); }}
            className="flex-1 px-2 py-1 bg-purple-700/50 text-purple-200 text-xs rounded hover:bg-purple-600 transition-colors"
          >
            [DEV 满好感]
          </button>
        </div>
      </div>
    </div>
  );
}
