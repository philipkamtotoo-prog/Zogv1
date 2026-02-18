/**
 * Hub View - Living Room main scene
 * @module pages
 */
import { useGameStore } from '../stores';
import { ROUTES } from '../core/constants';
import { useNavigate } from 'react-router-dom';

export function HubView() {
  const navigate = useNavigate();
  const { gold, affection } = useGameStore();

  return (
    <div className="min-h-screen bg-[#0b0e14] p-6">
      {/* Header - Resource Bar */}
      <header className="flex justify-between items-center mb-8">
        <div className="flex items-center gap-6">
          <div className="flex items-center gap-2">
            <span className="text-[#ffee00] font-mono">G</span>
            <span className="text-[#e2e8f0] font-mono text-xl">{gold}</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-[#a3e635]">♥</span>
            <span className="text-[#e2e8f0] font-mono text-xl">{affection}</span>
          </div>
        </div>

        <button
          onClick={() => navigate(ROUTES.ARENA)}
          className="px-4 py-2 bg-[#4cc9f0] text-black font-mono uppercase tracking-wider hover:bg-cyan-400 transition-colors"
        >
          Enter Arena
        </button>
      </header>

      {/* Main Content - Living Room */}
      <main className="grid grid-cols-12 gap-6 h-[calc(100vh-200px)]">
        {/* Zog Area - Left 4 cols */}
        <section className="col-span-4 bg-[#1a1f2e] rounded-md border border-slate-700 p-4">
          <h2 className="text-[#e2e8f0] font-mono text-lg mb-4">Zog</h2>
          <div className="h-full flex items-center justify-center">
            <p className="text-[#94a3b8] font-mono text-sm">
              {/* TODO: Zog Character Component - Pending implementation */}
              [Zog Avatar Placeholder]
            </p>
          </div>
        </section>

        {/* TV Area - Right 8 cols */}
        <section className="col-span-8 bg-[#1a1f2e] rounded-md border border-slate-700 p-4">
          <h2 className="text-[#e2e8f0] font-mono text-lg mb-4">Living Room</h2>
          <div className="h-full flex items-center justify-center">
            <p className="text-[#94a3b8] font-mono text-sm">
              {/* TODO: Interactive appliances - Pending implementation */}
              [Appliances Placeholder]
            </p>
          </div>
        </section>
      </main>

      {/* Navigation - Bottom */}
      <nav className="fixed bottom-0 left-0 right-0 bg-[#1a1f2e] border-t border-slate-700 p-4">
        <div className="flex justify-center gap-8">
          <button className="text-[#4cc9f0] font-mono uppercase text-sm hover:underline">
            Fridge
          </button>
          <button className="text-[#4cc9f0] font-mono uppercase text-sm hover:underline">
            Radio
          </button>
          <button className="text-[#4cc9f0] font-mono uppercase text-sm hover:underline">
            Door
          </button>
        </div>
      </nav>
    </div>
  );
}
