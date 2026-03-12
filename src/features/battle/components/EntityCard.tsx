/**
 * Entity Card Component
 * 战斗实体卡片组件 - 显示角色状态和快捷操作
 */
import { useBattleStore } from '../battleSlice';
import { useGameStore } from '../../../stores';
import { GAME_CONFIG, SHOP_ITEMS } from '../../../core/constants';
import type { BattleEntity } from '../types';

// 1. 把高能电池也加进战斗可用道具列表！
const COMBAT_ITEM_IDS = ['hp_potion', 'small_hp', 'large_hp', 'high_energy_battery'];

interface EntityCardProps {
  entity: BattleEntity;
  isCurrentSpeaker: boolean;
}

export function EntityCard({ entity, isCurrentSpeaker }: EntityCardProps) {
  const phase = useBattleStore((state) => state.phase);
  const useInventoryItem = useBattleStore((state) => state.useInventoryItem);
  const placeBet = useBattleStore((state) => state.placeBet);
  const betTargetId = useBattleStore((state) => state.betTargetId);
  const gold = useGameStore((state) => state.gold);
  const inventory = useGameStore((state) => state.inventory);

  const hpPercent = Math.max(0, (entity.hp / entity.maxHp) * 100);

  // 押注逻辑保持不变
  const canBet = phase === 'SETUP' && gold >= GAME_CONFIG.BETTING_MIN_AMOUNT;
  const isCurrentBet = betTargetId === entity.id;
  const handleBet = () => {
    if (canBet) placeBet(entity.id, GAME_CONFIG.BETTING_MIN_AMOUNT);
  };

  // 2. 获取玩家背包里【真正拥有】的战斗道具
  const availableItems = COMBAT_ITEM_IDS.filter(
    itemId => inventory[itemId] && inventory[itemId] > 0
  ).map(itemId => SHOP_ITEMS[itemId]);

  // 只有在战斗或结算阶段，且角色存活时才能使用道具
  const canUseItem = (phase === 'FIGHTING' || phase === 'SETTLEMENT') && entity.isAlive;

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
        <div className="flex justify-between text-xs text-slate-400"><span>HP</span><span>{entity.hp}/{entity.maxHp}</span></div>
        <div className="h-1.5 bg-slate-900 rounded-full overflow-hidden border border-slate-800">
          <div className={`h-full transition-all duration-500 ${hpPercent > 50 ? 'bg-green-500' : hpPercent > 25 ? 'bg-yellow-500' : 'bg-red-500'}`} style={{ width: `${hpPercent}%` }} />
        </div>
      </div>

      {/* 快捷操作按钮区 */}
      <div className="mt-3 flex flex-wrap gap-2">
        
        {/* 押注按钮（仅在 SETUP 阶段显示） */}
        {phase === 'SETUP' && (
          <button
            onClick={handleBet}
            disabled={!canBet}
            className={`w-full py-1.5 px-2 text-xs rounded border transition-all ${
              isCurrentBet
                ? 'bg-yellow-900/50 border-yellow-600 text-yellow-400'
                : canBet
                  ? 'bg-slate-800 border-slate-600 text-slate-300 hover:bg-slate-700'
                  : 'bg-slate-800/50 border-slate-700 text-slate-500 cursor-not-allowed'
            }`}
          >
            {isCurrentBet ? '✓ 已押注' : `💰 押注 (${GAME_CONFIG.BETTING_MIN_AMOUNT}G)`}
          </button>
        )}

        {/* 动态道具按钮（仅在 FIGHTING 或 SETTLEMENT 阶段显示） */}
        {phase !== 'SETUP' && (
          availableItems.length === 0 ? (
            <span className="w-full text-center text-[11px] text-slate-500 italic border border-slate-800/50 py-1.5 rounded bg-slate-900/30">
              背包空空，去客厅进货...
            </span>
          ) : (
            availableItems.map(item => {
              // 智能防呆：满血不能吃血瓶，但满血可以挂高能电池（因为电池主要用来嘲讽）
              const isHpFull = entity.hp >= entity.maxHp;
              const isBattery = item.id === 'high_energy_battery';
              const isDisabled = !canUseItem || (isHpFull && !isBattery);

              return (
                <button
                  key={item.id}
                  onClick={() => useInventoryItem(item.id, entity.id)}
                  disabled={isDisabled}
                  title={`${item.name} (${item.effect})`}
                  className={`flex-1 min-w-[50px] py-1 px-1 flex justify-center items-center gap-1 text-[11px] rounded border transition-colors ${
                    isDisabled
                      ? 'bg-slate-800/30 border-slate-700/50 text-slate-600 cursor-not-allowed'
                      : isBattery
                        ? 'bg-amber-900/30 border-amber-600/50 text-amber-400 hover:bg-amber-800/50' // 电池给个特殊的危险色
                        : 'bg-green-900/20 border-green-700/50 text-green-400 hover:bg-green-800/40' // 血瓶绿色
                  }`}
                >
                  <span className="text-sm">{item.icon}</span>
                  <span className="font-mono font-bold">x{inventory[item.id]}</span>
                </button>
              );
            })
          )
        )}
      </div>
    </div>
  );
}