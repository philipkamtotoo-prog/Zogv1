/**
 * Preparation Wizard - 备战流向导组件
 * 包含 4 个 Phase：选台 -> 抽通告 -> 资本干预 -> 开播
 * @module features/battle/components
 */
import { useState } from 'react';
import { usePreparationStore, PreparationPhase, REROLL_COST } from '../preparationSlice';
import { useGameStore } from '../../../stores';

// 费用常量
const INJECTION_COST = 500;
const MUTATION_COST = 1000;

// CSS 扫描线动画
const scanlineStyles = `
  @keyframes scanlines {
    0% { background-position: 0 0; }
    100% { background-position: 0 4px; }
  }
  .scanline-overlay {
    background: repeating-linear-gradient(
      0deg,
      transparent,
      transparent 2px,
      rgba(0, 0, 0, 0.1) 2px,
      rgba(0, 0, 0, 0.1) 4px
    );
    animation: scanlines 0.5s linear infinite;
  }
`;

interface PreparationWizardProps {
  onStartShow: () => void;
}

export function PreparationWizard({ onStartShow }: PreparationWizardProps) {
  const {
    currentPhase,
    selectedScenario,
    selectedActors,
    actorInjections,
    paidInjections,
    selectedMutation,
    isMutationPaid,
    setPhase,
    selectScenario,
    drawActors,
    setActorInjection,
    payForInjection,
    selectMutation,
    payForMutation,
  } = usePreparationStore();

  const gold = useGameStore((state) => state.gold);
  const spendGold = useGameStore((state) => state.spendGold);
  const rerollActors = usePreparationStore((state) => state.rerollActors);

  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2000);
  };

  // ========== Phase 1: 选台 ==========
  const renderSelectChannel = () => (
    <div className="space-y-6">
      <h2 className="text-2xl font-bold text-cyan text-center mb-8">
        📺 SELECT CHANNEL
      </h2>

      <div className="grid grid-cols-3 gap-4">
        {[
          { id: 'tiktok_battle', name: 'TikTok 流量战', desc: '5 AI 抢占流量', actors: 5 },
          { id: 'island_survival', name: '荒岛大逃杀', desc: '生存竞赛模式', actors: 5 },
          { id: 'casino_night', name: '星际赌场', desc: '运气与心机', actors: 3 },
        ].map((channel) => (
          <button
            key={channel.id}
            onClick={() => selectScenario(channel.id)}
            className={`
              p-6 rounded-lg border-2 transition-all text-left
              ${selectedScenario?.id === channel.id
                ? 'border-cyan bg-cyan/20 shadow-[0_0_20px_rgba(6,182,212,0.3)]'
                : 'border-slate-600 bg-slate-800 hover:border-slate-400'
              }
            `}
          >
            <div className="text-xl font-bold text-white mb-2">{channel.name}</div>
            <div className="text-slate-400 text-sm">{channel.desc}</div>
            <div className="text-cyan text-sm mt-2">👤 {channel.actors} fighters</div>
          </button>
        ))}
      </div>

      <div className="flex justify-end mt-8">
        <button
          onClick={() => {
            if (!selectedScenario) {
              showToast('请先选择一个频道！');
              return;
            }
            drawActors();
            setPhase('DRAW_ACTORS');
          }}
          disabled={!selectedScenario}
          className={`
            px-8 py-3 rounded font-bold tracking-wider transition-all
            ${selectedScenario
              ? 'bg-cyan text-black hover:bg-cyan-400'
              : 'bg-slate-700 text-slate-500 cursor-not-allowed'
            }
          `}
        >
          NEXT ►
        </button>
      </div>
    </div>
  );

  // ========== Phase 2: 抽通告 ==========
  const renderDrawActors = () => (
    <div className="space-y-6">
      <h2 className="text-2xl font-bold text-purple-400 text-center mb-8">
        🎬 DRAW ACTORS
      </h2>

      <div className="text-center text-slate-400 mb-4">
        随机抽取 {selectedScenario?.requiredActors} 位角色登场
      </div>

      <div className="grid grid-cols-5 gap-4">
        {selectedActors.map((actor, index) => (
          <div
            key={actor.id}
            className="relative p-4 rounded-lg border-2 animate-[fadeIn_0.3s_ease-out]"
            style={{
              borderColor: ['#ff6b6b', '#4ecdc4', '#ffe66d', '#95e1d3', '#f38181'][index % 5],
              animationDelay: `${index * 0.1}s`,
            }}
          >
            <div className="text-3xl mb-2 text-center">
              {['🐕', '🐱', '🧬', '🕳️', '🦖'][index % 5]}
            </div>
            <div className="text-white font-bold text-center">{actor.name}</div>
            <div className="text-slate-400 text-xs text-center mt-1">
              ATK: {actor.atk} | HP: {actor.hp}
            </div>
            <div className="text-slate-500 text-xs text-center mt-2 line-clamp-2">
              {actor.personality}
            </div>
          </div>
        ))}
      </div>

      <div className="flex justify-between items-center mt-8">
        <button
          onClick={() => setPhase('SELECT_CHANNEL')}
          className="px-6 py-3 border border-slate-500 text-slate-400 hover:border-slate-300 hover:text-white transition-all"
        >
          ◄ PREVIOUS
        </button>

        {/* 付费重抽按钮 */}
        <button
          onClick={() => {
            if (!spendGold(REROLL_COST)) {
              showToast(`金主大人，您的余额不足！需要 ${REROLL_COST}G`);
              return;
            }
            rerollActors();
          }}
          disabled={gold < REROLL_COST}
          className={`
            px-6 py-3 rounded font-bold transition-all
            ${gold >= REROLL_COST
              ? 'bg-gradient-to-r from-orange-500 to-red-500 text-white hover:from-orange-400 hover:to-red-400 shadow-lg'
              : 'bg-slate-700 text-slate-500 cursor-not-allowed'
            }
          `}
        >
          🔄 换一批演员 (花费 {REROLL_COST}G)
        </button>

        <button
          onClick={() => setPhase('PROGRAM_SETUP')}
          className="px-8 py-3 bg-purple-500 text-black font-bold hover:bg-purple-400 transition-all"
        >
          NEXT ►
        </button>
      </div>
    </div>
  );

  // ========== Phase 3: 资本干预 ==========
  const renderProgramSetup = () => {
    const canAffordInjection = gold >= INJECTION_COST;

    return (
      <div className="space-y-6">
        <h2 className="text-2xl font-bold text-yellow-400 text-center mb-8">
          💰 CAPITAL INTERVENTION
        </h2>

        {/* 强行加戏 section */}
        <div className="bg-slate-900/50 p-4 rounded-lg border border-slate-700">
          <h3 className="text-lg font-bold text-white mb-2">🎭 强行加戏 (每个角色)</h3>
          <div className="text-slate-500 text-sm mb-4">
            💡 点击锁定按钮仅记录选择，费用在开播前统一扣除
          </div>

          <div className="space-y-4">
            {selectedActors.map((actor) => {
              const isPaid = paidInjections[actor.id];
              const currentText = actorInjections[actor.id] || '';

              return (
                <div key={actor.id} className="flex items-center gap-4 p-3 bg-slate-800 rounded">
                  <div className="text-xl">{['🐕', '🐱', '🧬', '🕳️', '🦖'][selectedActors.indexOf(actor) % 5]}</div>
                  <div className="flex-1">
                    <div className="text-white font-bold">{actor.name}</div>
                    {isPaid ? (
                      <div className="text-green-400 text-sm">✓ 已加载: {currentText}</div>
                    ) : (
                      <input
                        type="text"
                        maxLength={20}
                        placeholder="输入加戏台词 (max 20字)"
                        value={currentText}
                        onChange={(e) => setActorInjection(actor.id, e.target.value)}
                        className="w-full bg-slate-700 text-white px-3 py-1 rounded mt-1 focus:outline-none focus:ring-2 focus:ring-cyan"
                      />
                    )}
                  </div>
                  <button
                    onClick={() => {
                      if (isPaid) return;
                      // 仅记录选择，不立即扣费（购物车模式）
                      payForInjection(actor.id);
                    }}
                    disabled={isPaid}
                    className={`
                      px-4 py-2 rounded font-bold text-sm whitespace-nowrap
                      ${isPaid
                        ? 'bg-green-600 text-white cursor-default'
                        : canAffordInjection
                          ? 'bg-yellow-600 text-black hover:bg-yellow-500'
                          : 'bg-slate-600 text-slate-400 cursor-not-allowed'
                      }
                    `}
                  >
                    {isPaid ? '✓ 已锁定' : `💰 ${INJECTION_COST}G`}
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        {/* 变异 section */}
        <div className="bg-slate-900/50 p-4 rounded-lg border border-slate-700">
          <h3 className="text-lg font-bold text-white mb-2">🧬 全局变异 (可选)</h3>
          <div className="text-slate-500 text-sm mb-4">
            💡 点击锁定按钮仅记录选择，费用在开播前统一扣除
          </div>

          <div className="grid grid-cols-3 gap-4 mb-4">
            {[
              { id: 'stutter', name: '全员结巴', desc: 'ATK × 0.7' },
              { id: 'truth_mode', name: '真心话模式', desc: 'ATK × 2.0' },
              { id: 'cyber_psychosis', name: '赛博精神病', desc: '不稳定' },
            ].map((mutation) => {
              const isSelected = selectedMutation?.id === mutation.id;
              const isLocked = isMutationPaid && !isSelected;

              return (
                <button
                  key={mutation.id}
                  onClick={() => {
                    if (isLocked || isMutationPaid) return;
                    selectMutation(selectedMutation?.id === mutation.id ? null : mutation.id);
                  }}
                  disabled={isLocked || isMutationPaid}
                  className={`
                    p-4 rounded border-2 transition-all text-center
                    ${isSelected
                      ? 'border-red-500 bg-red-500/20'
                      : isLocked
                        ? 'border-slate-700 bg-slate-800/50 opacity-50 cursor-not-allowed'
                        : 'border-slate-600 bg-slate-800 hover:border-slate-400'
                    }
                  `}
                >
                  <div className={`font-bold ${isLocked ? 'text-slate-500' : 'text-white'}`}>{mutation.name}</div>
                  <div className="text-slate-400 text-sm">{mutation.desc}</div>
                  {isLocked && <div className="text-red-500 text-xs mt-1">已锁定</div>}
                </button>
              );
            })}
          </div>

          {selectedMutation && (
            <div className="flex justify-center">
              {isMutationPaid ? (
                /* 已赞助状态 - 锁定按钮 */
                <div className="px-6 py-2 rounded font-bold bg-green-600/50 text-green-400 border border-green-500/50 cursor-default">
                  ✓ 已锁定赞助: {selectedMutation.name}
                </div>
              ) : (
                /* 未赞助 - 显示锁定按钮（仅记录，不立即扣费） */
                <button
                  onClick={() => {
                    // 仅记录选择，不立即扣费（购物车模式）
                    payForMutation();
                  }}
                  disabled={!selectedMutation || isMutationPaid}
                  className={`
                    px-6 py-2 rounded font-bold
                    ${selectedMutation && !isMutationPaid
                      ? 'bg-red-600 text-white hover:bg-red-500'
                      : 'bg-slate-600 text-slate-400 cursor-not-allowed'
                    }
                  `}
                >
                  {isMutationPaid ? '✓ 已锁定' : `🔒 锁定此效果 ${MUTATION_COST}G`}
                </button>
              )}
            </div>
          )}
        </div>

        <div className="flex justify-between mt-8">
          <button
            onClick={() => setPhase('DRAW_ACTORS')}
            className="px-6 py-3 border border-slate-500 text-slate-400 hover:border-slate-300 hover:text-white transition-all"
          >
            ◄ PREVIOUS
          </button>
          <button
            onClick={() => setPhase('READY')}
            className="px-8 py-3 bg-yellow-500 text-black font-bold hover:bg-yellow-400 transition-all"
          >
            NEXT ►
          </button>
        </div>
      </div>
    );
  };

  // ========== Phase 4: 开播确认 ==========
  const renderReady = () => {
    const injectionCount = Object.values(paidInjections).filter(Boolean).length;
    const injectionCost = injectionCount * INJECTION_COST;
    const mutationCost = isMutationPaid ? MUTATION_COST : 0;
    const totalCost = injectionCost + mutationCost;
    const canAfford = gold >= totalCost;

    return (
      <div className="space-y-6">
        <h2 className="text-2xl font-bold text-green-400 text-center mb-8">
          🎬 READY TO SHOW
        </h2>

        {/* 汇总信息 */}
        <div className="bg-slate-900/50 p-6 rounded-lg border border-slate-700 space-y-4">
          <div className="flex justify-between">
            <span className="text-slate-400">频道:</span>
            <span className="text-white font-bold">{selectedScenario?.name}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-400">出场人数:</span>
            <span className="text-white">{selectedActors.length}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-400">加戏角色:</span>
            <span className="text-yellow-400">{injectionCount} 个</span>
          </div>
          {selectedMutation && (
            <div className="flex justify-between">
              <span className="text-slate-400">全局变异:</span>
              <span className="text-red-400">{selectedMutation.name}</span>
            </div>
          )}
        </div>

        {/* 账单明细 */}
        <div className="bg-slate-900/30 p-4 rounded border border-slate-700">
          <div className="text-slate-400 mb-2 font-bold">💰 待支付账单:</div>
          <div className="space-y-1 text-sm">
            <div className="flex justify-between">
              <span className="text-slate-500">• 加戏费用 ({injectionCount} × {INJECTION_COST}G)</span>
              <span className="text-yellow-400">{injectionCost} G</span>
            </div>
            {isMutationPaid && selectedMutation && (
              <div className="flex justify-between">
                <span className="text-slate-500">• 变异赞助 ({selectedMutation.name})</span>
                <span className="text-red-400">{mutationCost} G</span>
              </div>
            )}
            <div className="border-t border-slate-700 pt-1 mt-2 flex justify-between">
              <span className="text-white font-bold">本期消费:</span>
              <span className="text-yellow-400 font-bold text-lg">{totalCost} G</span>
            </div>
          </div>
        </div>

        {/* 余额不足提示 */}
        {!canAfford && (
          <div className="bg-red-900/30 p-3 rounded border border-red-500/50 text-red-400 text-center">
            ⚠️ 金币余额不足！需要 {totalCost} G，当前仅 {gold.toFixed(1)} G
          </div>
        )}

        {/* 加戏内容预览 */}
        {injectionCount > 0 && (
          <div className="bg-slate-900/30 p-4 rounded border border-slate-700">
            <div className="text-slate-400 mb-2">加戏台词:</div>
            {selectedActors.filter(a => paidInjections[a.id]).map(actor => (
              <div key={actor.id} className="text-sm text-cyan mb-1">
                • {actor.name}: "{actorInjections[actor.id]}"
              </div>
            ))}
          </div>
        )}

        <div className="flex justify-between mt-8">
          <button
            onClick={() => setPhase('PROGRAM_SETUP')}
            className="px-6 py-3 border border-slate-500 text-slate-400 hover:border-slate-300 hover:text-white transition-all"
          >
            ◄ PREVIOUS
          </button>
          <button
            onClick={() => {
              if (!canAfford) {
                showToast(`金主大人，您的余额不足！需要 ${totalCost}G`);
                return;
              }
              // 统一扣费
              spendGold(totalCost);
              onStartShow();
            }}
            disabled={!canAfford}
            className={`
              px-12 py-4 font-bold text-xl transition-all animate-pulse
              ${canAfford
                ? 'bg-green-500 text-black hover:bg-green-400'
                : 'bg-slate-700 text-slate-500 cursor-not-allowed'
              }
            `}
          >
            🚀 START SHOW ({totalCost}G)
          </button>
        </div>
      </div>
    );
  };

  // ========== 主渲染 ==========
  return (
    <div className="min-h-screen bg-black p-8 relative">
      <style>{scanlineStyles}</style>

      {/* Toast 提示 */}
      {toast && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 bg-red-600 text-white px-6 py-3 rounded-lg shadow-lg z-50 animate-bounce">
          {toast}
        </div>
      )}

      {/* 复古电视机容器 */}
      <div className="max-w-4xl mx-auto relative">
        {/* 扫描线效果 */}
        <div className="scanline-overlay absolute inset-0 pointer-events-none rounded-xl opacity-30" />

        {/* 进度指示器 */}
        <div className="flex justify-center gap-4 mb-8">
          {(['SELECT_CHANNEL', 'DRAW_ACTORS', 'PROGRAM_SETUP', 'READY'] as PreparationPhase[]).map((phase, index) => (
            <div
              key={phase}
              className={`
                flex items-center gap-2 px-4 py-2 rounded-full text-sm font-mono
                ${currentPhase === phase
                  ? 'bg-cyan text-black'
                  : ['SELECT_CHANNEL', 'DRAW_ACTORS', 'PROGRAM_SETUP', 'READY'].indexOf(currentPhase) > index
                    ? 'bg-green-600 text-white'
                    : 'bg-slate-800 text-slate-500'
                }
              `}
            >
              <span className="font-bold">{index + 1}</span>
              <span className="hidden sm:inline">
                {phase === 'SELECT_CHANNEL' && '选台'}
                {phase === 'DRAW_ACTORS' && '抽通告'}
                {phase === 'PROGRAM_SETUP' && '资本干预'}
                {phase === 'READY' && '开播'}
              </span>
            </div>
          ))}
        </div>

        {/* 全局金币余额显示 - 常驻顶部 */}
        <div className="flex justify-end mb-4">
          <div className="px-4 py-2 bg-slate-900/80 border border-yellow-500/50 rounded-lg shadow-[0_0_10px_rgba(234,179,8,0.3)]">
            <span className="text-yellow-400 font-bold text-lg" style={{ textShadow: '0 0 10px rgba(234,179,8,0.8)' }}>
              💰 当前资产: {gold.toFixed(1)} G
            </span>
          </div>
        </div>

        {/* 主内容区 */}
        <div className="bg-slate-900/80 backdrop-blur rounded-xl border border-slate-700 p-8 relative">
          {currentPhase === 'SELECT_CHANNEL' && renderSelectChannel()}
          {currentPhase === 'DRAW_ACTORS' && renderDrawActors()}
          {currentPhase === 'PROGRAM_SETUP' && renderProgramSetup()}
          {currentPhase === 'READY' && renderReady()}
        </div>
      </div>
    </div>
  );
}
