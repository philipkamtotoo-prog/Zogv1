/**
 * Arena View - Battle Arena
 * Main page for the Arena module
 * @module pages
 */
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useBattleStore } from '../features/battle/battleSlice';
import { usePreparationStore } from '../features/battle/preparationSlice';
import { BattleScreen } from '../features/battle/components/BattleScreen';
import { PreparationWizard } from '../features/battle/components/PreparationWizard';
import { FinalReportCard } from '../features/battle/components/FinalReportCard';
import { ROUTES } from '../core/constants';

export function ArenaView() {
  const navigate = useNavigate();
  const { phase, startDrafting, startFighting, resetBattle, setEntities, setGlobalEffects, setCustomState } = useBattleStore();
  const { selectedScenario, selectedActors, actorInjections, paidInjections, selectedMutation, isMutationPaid, reset: resetPrep } = usePreparationStore();

  // Initialize battle when entering arena
  useEffect(() => {
    startDrafting();
  }, []);

  // Handle back navigation - reset battle context before leaving!
  const handleBack = () => {
    resetBattle(); // 清除上一局的所有战斗状态，防止AI幻觉
    resetPrep();   // 同时重置备战状态
    navigate(ROUTES.HUB);
  };

  // 开播：将备战配置注入战斗状态机
  const handleStartShow = () => {
    if (!selectedScenario || selectedActors.length === 0) return;

    // 1. 注入角色（含 promptInjection）
    const entitiesWithInjection = selectedActors.map(actor => ({
      ...actor,
      hp: actor.maxHp,
      isAlive: true,
      hasBegged: false,
      stance: undefined as 'attack' | 'defend' | 'hide' | undefined,
      buffs: [],
      stats: { damageDealt: 0, damageTaken: 0, healingReceived: 0 },
      promptInjection: paidInjections[actor.id] ? (actorInjections[actor.id] || '') : '',
    }));

    // 2. 注入全局变异
    const globalEffects = (selectedMutation && isMutationPaid) ? [{
      id: selectedMutation.id,
      description: selectedMutation.description,
      remainingRounds: 'infinite' as const,
      createdAt: Date.now(),
    }] : [];

    // 3. 初始化战斗状态
    setEntities(entitiesWithInjection);
    setGlobalEffects(globalEffects);
    setCustomState(selectedScenario.initial_state || {});

    // 4. 重置备战状态并开始战斗
    resetPrep();
    startFighting();
  };

  // Render different phases
  const renderPhase = () => {
    switch (phase) {
      case 'DRAFTING':
        // 使用新的备战流向导
        return <PreparationWizard onStartShow={handleStartShow} />;
      case 'SETUP':
        return <SetupPhase onStartCombat={startFighting} />;
      case 'FIGHTING':
        return <BattleScreen />;
      case 'SETTLEMENT':
        return <SettlementPhase onBack={handleBack} />;
      default:
        return null;
    }
  };

  return (
    <div className="min-h-screen bg-[#0b0e14]">
      {/* Header */}
      <header className="flex justify-between items-center px-6 py-4 border-b border-slate-800">
        <button
          onClick={handleBack}
          className="px-4 py-2 border border-[#4cc9f0] text-[#4cc9f0] font-mono uppercase tracking-wider hover:bg-[#4cc9f0] hover:text-black transition-colors"
        >
          Back to Couch
        </button>

        <div className="flex items-center gap-4">
          <span className="text-[#00ff41] font-mono text-sm">
            PHASE: {phase}
          </span>
        </div>
      </header>

      {/* Main Content */}
      <main className="h-[calc(100vh-80px)]">
        {renderPhase()}
      </main>
    </div>
  );
}

/**
 * Setup Phase - Scenario selection and betting
 */
function SetupPhase({ onStartCombat }: { onStartCombat: () => void }) {
  const { availableScenarios, selectedScenarioId, selectScenario } = useBattleStore();

  return (
    <div className="h-full flex flex-col items-center justify-center p-8">
      <h2 className="text-2xl text-[#e2e8f0] font-mono mb-8">
        Phase 2: Setup
      </h2>

      {/* Scenario Selection */}
      <div className="mb-8">
        <h3 className="text-[#94a3b8] font-mono text-sm mb-4 text-center">
          Select Scenario
        </h3>
        <div className="flex gap-4">
          {availableScenarios.map((scenario) => (
            <button
              key={scenario.id}
              onClick={() => selectScenario(scenario.id)}
              className={`
                p-4 rounded-md border transition-all
                ${
                  selectedScenarioId === scenario.id
                    ? 'border-[#4cc9f0] bg-[#4cc9f0]/10'
                    : 'border-slate-700 bg-[#1a1f2e] hover:border-slate-500'
                }
              `}
            >
              <h4 className="text-[#e2e8f0] font-mono">{scenario.name}</h4>
              <p className="text-[#94a3b8] text-xs mt-1">
                {scenario.description}
              </p>
            </button>
          ))}
        </div>
      </div>

      {/* Action Buttons */}
      <div className="flex gap-4">
        <button
          onClick={onStartCombat}
          className="px-6 py-3 bg-[#4cc9f0] text-black font-mono uppercase tracking-wider hover:bg-cyan-400 transition-colors"
        >
          Start Battle
        </button>
      </div>
    </div>
  );
}

// ==========================================
// 2. 结算主界面组件 (带有状态控制和底层排名)
// ==========================================
function SettlementPhase({ onBack }: { onBack: () => void }) {
  const { entities, finalReport, settlementReport, salaryReport } = useBattleStore();
  const sortedEntities = [...entities].sort((a, b) => b.hp - a.hp);

  // 🚨 核心改动：控制弹窗显示/隐藏的状态
  const [showReportModal, setShowReportModal] = useState(true);

  return (
    <div className="h-full flex flex-col items-center p-8 overflow-y-auto custom-scrollbar relative">
      <h2 className="text-3xl text-[#ffee00] font-bold tracking-widest font-mono mb-8 uppercase drop-shadow-[0_0_10px_rgba(255,238,0,0.5)]">
        Battle Complete!
      </h2>

      {/* 1. 资金流水 (立刻显示) */}
      {settlementReport && (
        <div className="w-full max-w-2xl bg-green-900/20 border border-green-800 rounded-lg p-4 mb-4">
          <h3 className="text-green-400 font-mono text-sm mb-2">💰 资金流水</h3>
          <div className="flex justify-between text-sm">
            <span className="text-slate-400">完赛基础底薪:</span>
            <span className="text-green-400">+{settlementReport.baseReward} G</span>
          </div>
          {settlementReport.betResult.payout > 0 && (
            <div className="flex justify-between text-sm mt-1">
              <span className="text-slate-400">押注收益:</span>
              <span className="text-green-400">+{settlementReport.betResult.payout} G</span>
            </div>
          )}
        </div>
      )}

      {/* 2. 片酬结算 (立刻显示) */}
      {salaryReport && (
        <div className="w-full max-w-2xl bg-yellow-900/20 border border-yellow-800 rounded-lg p-4 mb-4">
          <h3 className="text-yellow-400 font-mono text-sm mb-2">💵 片酬结算</h3>
          {Object.entries(salaryReport).map(([id, report]) => {
            const entity = entities.find(e => e.id === id);
            const name = entity?.name || id;
            return (
              <div key={id} className="flex justify-between text-sm py-1">
                <span className="text-slate-300">
                  {report.isMVP && <span className="mr-1">👑</span>}
                  {name}
                </span>
                <span className={report.total >= 0 ? 'text-yellow-400' : 'text-red-400'}>
                  {report.total >= 0 ? '+' : ''}{report.total} S
                </span>
              </div>
            );
          })}
        </div>
      )}

      {/* 战报弹窗 (浮层) */}
      {finalReport ? (
        showReportModal && <FinalReportCard report={finalReport} onClose={() => setShowReportModal(false)} />
      ) : (
        <div className="w-full max-w-2xl bg-slate-900/50 border border-cyan/30 rounded-xl p-8 mb-8 flex flex-col items-center justify-center animate-pulse">
           <span className="text-4xl mb-4">📡</span>
           <span className="text-cyan tracking-widest font-mono">星际记者正在火速赶稿中...</span>
        </div>
      )}

      {/* 客观数据 Ranking (底层界面) */}
      <div className="w-full max-w-2xl bg-black/40 p-6 rounded-xl border border-slate-800">
        <h3 className="text-[#4cc9f0] font-mono text-sm mb-4 tracking-widest">{'>>'} COMBAT_STATISTICS</h3>
        <div className="grid gap-2">
          {sortedEntities.map((entity, index) => (
            <div
              key={entity.id}
              className={`
                flex justify-between items-center p-4 rounded-md transition-all
                ${index === 0 ? 'bg-[#ffee00]/10 border border-[#ffee00]/50 shadow-[inset_0_0_20px_rgba(255,238,0,0.1)]' : 'bg-[#1a1f2e] border border-slate-700'}
              `}
            >
              <div className="flex items-center gap-4">
                <span className={`font-mono font-bold ${index === 0 ? 'text-[#ffee00]' : 'text-[#94a3b8]'}`}>
                  #{index + 1}
                </span>
                <span className="text-[#e2e8f0] font-bold tracking-wide">{entity.name}</span>
                {index === 0 && <span className="text-2xl drop-shadow-md">🏆</span>}
              </div>
              <div className="font-mono flex items-center gap-2">
                <span className="text-[#94a3b8] text-xs">HP</span>
                <span className={entity.hp > 0 ? 'text-green-400' : 'text-red-500'}>
                  {entity.hp}/{entity.maxHp}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 真正的返回客厅按钮 */}
      <div className="flex gap-4 mt-10">
        <button
          onClick={() => setShowReportModal(true)}
          className="px-8 py-4 border border-cyan/30 text-cyan font-mono text-sm uppercase hover:bg-cyan/10 rounded"
        >
          📰 Review Final Report
        </button>
        <button
          onClick={onBack}
          className="px-12 py-4 bg-[#4cc9f0]/10 border-2 border-[#4cc9f0] text-[#4cc9f0] font-bold font-mono text-xl uppercase tracking-[0.2em] hover:bg-[#4cc9f0] hover:text-black hover:shadow-[0_0_30px_rgba(76,201,240,0.5)] transition-all duration-300 rounded"
        >
          Return to Hub
        </button>
      </div>
    </div>
  );
}