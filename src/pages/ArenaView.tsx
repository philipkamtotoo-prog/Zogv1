/**
 * Arena View - Battle Arena
 * Main page for the Arena module
 * @module pages
 */
import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useBattleStore } from '../features/battle/battleSlice';
import { BattleScreen } from '../features/battle/components/BattleScreen';
import { ROUTES } from '../core/constants';

export function ArenaView() {
  const navigate = useNavigate();
  const { phase, startDrafting, startFighting } = useBattleStore();

  // Initialize battle when entering arena
  useEffect(() => {
    startDrafting();
  }, []);

  // Handle back navigation
  const handleBack = () => {
    navigate(ROUTES.HUB);
  };

  // Render different phases
  const renderPhase = () => {
    switch (phase) {
      case 'DRAFTING':
        return <DraftingPhase onStartCombat={startFighting} />;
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
 * Drafting Phase - Card selection and setup
 */
function DraftingPhase({ onStartCombat }: { onStartCombat: () => void }) {
  const { entities, startSetup } = useBattleStore();

  return (
    <div className="h-full flex flex-col items-center justify-center p-8">
      <h2 className="text-2xl text-[#e2e8f0] font-mono mb-8">
        Phase 1: Drafting
      </h2>

      {/* Entity Cards */}
      <div className="grid grid-cols-5 gap-4 mb-8 w-full max-w-4xl">
        {entities.map((entity) => (
          <div
            key={entity.id}
            className="p-4 bg-[#1a1f2e] rounded-md border border-slate-700 text-center"
          >
            <div className="w-12 h-12 bg-slate-700 rounded-full mx-auto mb-2 flex items-center justify-center">
              <span className="text-xl">{entity.name.charAt(0)}</span>
            </div>
            <h3 className="text-[#e2e8f0] font-mono text-sm">{entity.name}</h3>
            <p className="text-[#94a3b8] text-xs mt-1">
              ATK: {entity.atk} | HP: {entity.hp}
            </p>
          </div>
        ))}
      </div>

      {/* Action Buttons */}
      <div className="flex gap-4">
        <button
          onClick={startSetup}
          className="px-6 py-3 border border-[#4cc9f0] text-[#4cc9f0] font-mono uppercase tracking-wider hover:bg-[#4cc9f0] hover:text-black transition-colors"
        >
          Go to Setup
        </button>
        <button
          onClick={onStartCombat}
          className="px-6 py-3 bg-[#4cc9f0] text-black font-mono uppercase tracking-wider hover:bg-cyan-400 transition-colors"
        >
          Start Combat
        </button>
      </div>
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

/**
 * Settlement Phase - Results display
 */
function SettlementPhase({ onBack }: { onBack: () => void }) {
  const { entities } = useBattleStore();

  // Sort by remaining HP
  const sortedEntities = [...entities].sort((a, b) => b.hp - a.hp);

  return (
    <div className="h-full flex flex-col items-center justify-center p-8">
      <h2 className="text-2xl text-[#ffee00] font-mono mb-8">
        Battle Complete!
      </h2>

      {/* Results */}
      <div className="mb-8 w-full max-w-md">
        <h3 className="text-[#94a3b8] font-mono text-sm mb-4">Ranking</h3>
        {sortedEntities.map((entity, index) => (
          <div
            key={entity.id}
            className={`
              flex justify-between items-center p-3 mb-2 rounded-md
              ${index === 0 ? 'bg-[#ffee00]/10 border border-[#ffee00]' : 'bg-[#1a1f2e] border border-slate-700'}
            `}
          >
            <div className="flex items-center gap-3">
              <span className="text-[#94a3b8] font-mono">
                #{index + 1}
              </span>
              <span className="text-[#e2e8f0] font-mono">{entity.name}</span>
              {index === 0 && <span className="text-[#ffee00]">🏆</span>}
            </div>
            <span className="text-[#e2e8f0] font-mono">
              HP: {entity.hp}/{entity.maxHp}
            </span>
          </div>
        ))}
      </div>

      {/* Back Button */}
      <button
        onClick={onBack}
        className="px-6 py-3 border border-[#4cc9f0] text-[#4cc9f0] font-mono uppercase tracking-wider hover:bg-[#4cc9f0] hover:text-black transition-colors"
      >
        Return to Hub
      </button>
    </div>
  );
}
