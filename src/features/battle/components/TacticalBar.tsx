/**
 * Tactical Bar - Fixed bottom bar for battle item usage
 * @module features/battle/components
 */
import { useState } from 'react';
import { SHOP_ITEMS } from '../../../core/constants';

interface TacticalBarProps {
  inventory: Record<string, number>;
  onUseItem: (itemId: string, targetId: string) => void;
  disabled: boolean;
  targets?: Array<{ id: string; name: string; hp: number; maxHp: number }>;
}

/**
 * Get all combat items from SHOP_ITEMS
 */
const COMBAT_ITEMS = Object.values(SHOP_ITEMS).filter(item => item.category === 'combat');

export function TacticalBar({ inventory, onUseItem, disabled, targets = [] }: TacticalBarProps) {
  const [selectedItem, setSelectedItem] = useState<string | null>(null);
  const [isTargeting, setIsTargeting] = useState(false);

  const handleItemClick = (itemId: string) => {
    if (disabled) return;

    const qty = inventory[itemId] || 0;
    if (qty <= 0) return;

    if (selectedItem === itemId) {
      // Deselect
      setSelectedItem(null);
      setIsTargeting(false);
    } else {
      // Select item
      setSelectedItem(itemId);
      if (targets.length > 0) {
        setIsTargeting(true);
      } else {
        // If no targets, use on item directly (could trigger self-target)
        onUseItem(itemId, 'self');
        setSelectedItem(null);
      }
    }
  };

  const handleTargetClick = (targetId: string) => {
    if (!selectedItem || !isTargeting) return;

    onUseItem(selectedItem, targetId);
    setSelectedItem(null);
    setIsTargeting(false);
  };

  return (
    <>
      {/* Targeting overlay */}
      {isTargeting && selectedItem && (
        <div className="fixed inset-0 bg-black/30 z-40 pointer-events-none" />
      )}

      {/* Tactical Bar - Inside footer, not fixed */}
      <div className={`bg-slate-900 border border-slate-700 rounded-lg p-2 ${
        isTargeting ? 'ring-2 ring-yellow-500' : ''
      }`}>
        {/* Targeting hint */}
        {isTargeting && selectedItem && (
          <div className="mb-2 bg-yellow-500/90 text-black px-3 py-1 rounded-full text-xs font-bold text-center animate-pulse">
            点击目标使用 {SHOP_ITEMS[selectedItem]?.name}
          </div>
        )}

        <div className="max-w-4xl mx-auto flex items-center gap-2 overflow-x-auto">
          <div className="text-xs text-slate-500 shrink-0 mr-2">
            ⚔️ 战术装备
          </div>

          {COMBAT_ITEMS.map(item => {
            const qty = inventory[item.id] || 0;
            const isSelected = selectedItem === item.id;
            const canUse = qty > 0 && !disabled;

            return (
              <button
                key={item.id}
                onClick={() => handleItemClick(item.id)}
                disabled={!canUse}
                className={`shrink-0 px-3 py-2 rounded-lg border-2 transition-all flex flex-col items-center min-w-[60px] ${
                  isSelected
                    ? 'border-yellow-400 bg-yellow-900/50'
                    : canUse
                    ? 'border-slate-600 bg-slate-800/80 hover:border-slate-400 hover:bg-slate-700'
                    : 'border-slate-800 bg-slate-800/30 opacity-50 cursor-not-allowed'
                }`}
              >
                <span className="text-xl">{item.icon}</span>
                <span className={`text-xs mt-1 ${qty > 0 ? 'text-cyan-400' : 'text-slate-500'}`}>
                  ×{qty}
                </span>
              </button>
            );
          })}

          {/* Cancel button when targeting */}
          {isTargeting && (
            <button
              onClick={() => {
                setSelectedItem(null);
                setIsTargeting(false);
              }}
              className="shrink-0 px-3 py-2 rounded-lg border-2 border-red-700 bg-red-900/30 text-red-400 hover:bg-red-800/50 transition-all text-sm"
            >
              ✕ 取消
            </button>
          )}
        </div>
      </div>

      {/* Target overlay */}
      {isTargeting && (
        <div className="fixed inset-0 z-30" onClick={() => {
          setSelectedItem(null);
          setIsTargeting(false);
        }} />
      )}

      {/* Target indicators - shown inside the bar area */}
      {isTargeting && targets.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-2 justify-center">
          {targets.map(target => (
            <button
              key={target.id}
              onClick={() => handleTargetClick(target.id)}
              className="px-3 py-1 bg-slate-800 border-2 border-yellow-500 rounded text-white hover:bg-slate-700 text-sm"
            >
              {target.name}
              <span className="ml-1 text-xs text-cyan-400">
                {target.hp}/{target.maxHp}
              </span>
            </button>
          ))}
        </div>
      )}
    </>
  );
}
