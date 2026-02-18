/**
 * Arena View - Battle Arena
 * @module pages
 */
import { useGameStore } from '../stores';
import { ROUTES } from '../core/constants';
import { useNavigate } from 'react-router-dom';

export function ArenaView() {
  const navigate = useNavigate();
  const { gold, combatStatus } = useGameStore();

  return (
    <div className="min-h-screen bg-[#0b0e14] p-6">
      {/* Header */}
      <header className="flex justify-between items-center mb-8">
        <button
          onClick={() => navigate(ROUTES.HUB)}
          className="px-4 py-2 border border-[#4cc9f0] text-[#4cc9f0] font-mono uppercase tracking-wider hover:bg-[#4cc9f0] hover:text-black transition-colors"
        >
          Back to Couch
        </button>

        <div className="flex items-center gap-2">
          <span className="text-[#ffee00] font-mono">G</span>
          <span className="text-[#e2e8f0] font-mono text-xl">{gold}</span>
        </div>
      </header>

      {/* Main Content - Arena */}
      <main className="h-[calc(100vh-200px)]">
        {/* Status Indicator */}
        <div className="mb-6 text-center">
          <span className="text-[#00ff41] font-mono text-sm">
            STATUS: {combatStatus}
          </span>
        </div>

        {/* TV Frame */}
        <div className="bg-[#1a1f2e] rounded-md border border-slate-700 p-8 h-full">
          {/* TODO: Arena phases - Pending implementation */}
          {/* Phase 1: Drafting */}
          {/* Phase 2: Combat */}
          {/* Phase 3: Settlement */}

          <div className="h-full flex flex-col items-center justify-center">
            <h2 className="text-2xl text-[#e2e8f0] font-mono mb-4">
              THE ARENA
            </h2>
            <p className="text-[#94a3b8] font-mono text-sm text-center max-w-md">
              [Battle System Placeholder]
              <br />
              <br />
              Agent Drafting → Combat → Settlement
            </p>
          </div>
        </div>
      </main>

      {/* Intervention Dock - Bottom */}
      <div className="fixed bottom-0 left-0 right-0 bg-[#1a1f2e] border-t border-slate-700 p-4">
        <div className="max-w-2xl mx-auto">
          <input
            type="text"
            placeholder="Enter God Prompt to intervene..."
            className="w-full px-4 py-2 bg-[#0b0e14] border border-slate-700 text-[#e2e8f0] font-mono text-sm placeholder:text-[#94a3b8] focus:outline-none focus:border-[#4cc9f0]"
            disabled
          />
          <p className="text-[#94a3b8] font-mono text-xs mt-2 text-center">
            [Intervention Dock - Pending implementation]
          </p>
        </div>
      </div>
    </div>
  );
}
