/**
 * 这里是背包的前端，玩家可以在这里查看和管理自己的物品和演员资产。
 * 背包！背包！背包！！！！
 * Inventory View - Full-screen inventory management
 * Two tabs: 后勤仓库 (player inventory) | 艺人资产名录 (actor wardrobes)
 * @module pages
 */
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useGameStore } from '../stores';
import { useMetaStore } from '../features/meta/metaSlice';
import { ROUTES, SNACK_SHOP_ITEMS, SHOP_ITEMS, COSMETIC_SHOP_ITEMS, STATIC_ACTORS } from '../core/constants';

type TabType = 'logistics' | 'actors';

export function InventoryView() {
  const navigate = useNavigate();
  const { inventory } = useGameStore();
  const { getActorsList } = useMetaStore();

  const [activeTab, setActiveTab] = useState<TabType>('logistics');

  // 分类物品
  const snackItems = Object.values(SNACK_SHOP_ITEMS);
  const combatItems = Object.values(SHOP_ITEMS).filter(item => item.category === 'combat');
  const cosmeticItems = Object.values(COSMETIC_SHOP_ITEMS);

  // 获取有库存的零食
  const ownedSnacks = snackItems
    .map(item => ({
      ...item,
      count: inventory[item.id] || 0,
    }))
    .filter(item => item.count > 0);

  // 获取有库存的战斗道具
  const ownedCombatItems = combatItems
    .map(item => ({
      ...item,
      count: inventory[item.id] || 0,
    }))
    .filter(item => item.count > 0);

  // 获取所有演员
  const actors = getActorsList();

  // 渲染玩家库存物品
  const renderInventoryItem = (item: {
    id: string;
    name: string;
    icon: string;
    count: number;
    category?: string;
  }) => (
    <div
      key={item.id}
      className="flex items-center justify-between p-3 bg-slate-800/50 rounded-lg border border-slate-700"
    >
      <div className="flex items-center gap-3">
        <span className="text-2xl">{item.icon}</span>
        <div>
          <div className="text-slate-200 font-bold">{item.name}</div>
          {item.category === 'combat' && (
            <div className="text-xs text-red-400">战斗道具</div>
          )}
          {item.category === 'snack' && (
            <div className="text-xs text-green-400">零食</div>
          )}
        </div>
      </div>
      <div className="text-xl font-bold text-cyan-400">×{item.count}</div>
    </div>
  );

  // 渲染演员资产
  const renderActorAssets = (actor: {
    id: string;
    name: string;
    wardrobe: string[];
    equipped: { slot1?: string; slot2?: string };
  }) => {
    // 从 STATIC_ACTORS 获取静态数据，确保名字正确显示
    const staticInfo = STATIC_ACTORS[actor.id] || { name: actor.name || '未知演员', avatar: '🎭', desc: '' };
    const displayName = staticInfo.name;
    const displayAvatar = staticInfo.avatar;

    const actorCosmetics = cosmeticItems.filter(item => actor.wardrobe?.includes(item.id));

    return (
      <div
        key={actor.id}
        className="p-4 bg-slate-800/50 rounded-lg border border-slate-700"
      >
        <div className="flex items-center gap-3 mb-3">
          <span className="text-3xl">{displayAvatar}</span>
          <div>
            <div className="text-slate-200 font-bold text-lg">{displayName}</div>
            <div className="text-xs text-yellow-400">
              衣柜: {actor.wardrobe?.length || 0} 件
            </div>
          </div>
        </div>

        {/* 穿戴中的装备 */}
        {(actor.equipped?.slot1 || actor.equipped?.slot2) && (
          <div className="mb-3 p-2 bg-slate-900/50 rounded border border-slate-600">
            <div className="text-xs text-slate-500 mb-1">穿戴中</div>
            <div className="flex gap-2">
              {actor.equipped.slot1 && (
                <span className="px-2 py-1 bg-cyan-900/50 rounded text-cyan-300 text-sm">
                  {cosmeticItems.find(i => i.id === actor.equipped.slot1)?.icon}
                  {' '}
                  {cosmeticItems.find(i => i.id === actor.equipped.slot1)?.name}
                </span>
              )}
              {actor.equipped.slot2 && (
                <span className="px-2 py-1 bg-purple-900/50 rounded text-purple-300 text-sm">
                  {cosmeticItems.find(i => i.id === actor.equipped.slot2)?.icon}
                  {' '}
                  {cosmeticItems.find(i => i.id === actor.equipped.slot2)?.name}
                </span>
              )}
            </div>
          </div>
        )}

        {/* 衣柜物品 */}
        {actorCosmetics.length > 0 ? (
          <div className="flex flex-wrap gap-2">
            {actorCosmetics.map(item => (
              <span
                key={item.id}
                className="px-2 py-1 bg-slate-700/50 rounded text-slate-300 text-sm flex items-center gap-1"
              >
                <span>{item.icon}</span>
                <span>{item.name}</span>
              </span>
            ))}
          </div>
        ) : (
          <div className="text-slate-500 text-sm">暂无潮牌资产</div>
        )}
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-[#0b0e14] p-6 font-mono text-slate-300">
      {/* Header */}
      <div className="max-w-7xl mx-auto mb-6 flex items-center justify-between">
        <button
          onClick={() => navigate(ROUTES.HUB)}
          className="flex items-center gap-2 text-cyan-400 hover:text-cyan-300 transition-colors"
        >
          <span>←</span>
          <span>返回客厅</span>
        </button>
        <h1 className="text-2xl font-bold text-cyan-400">🎒 背包管理</h1>
        <div className="w-20"></div>
      </div>

      {/* Tabs */}
      <div className="max-w-7xl mx-auto mb-6">
        <div className="flex border-b border-slate-700">
          <button
            onClick={() => setActiveTab('logistics')}
            className={`px-6 py-3 font-bold transition-colors ${
              activeTab === 'logistics'
                ? 'text-cyan-400 border-b-2 border-cyan-400'
                : 'text-slate-500 hover:text-slate-300'
            }`}
          >
            📦 后勤仓库
          </button>
          <button
            onClick={() => setActiveTab('actors')}
            className={`px-6 py-3 font-bold transition-colors ${
              activeTab === 'actors'
                ? 'text-yellow-400 border-b-2 border-yellow-400'
                : 'text-slate-500 hover:text-slate-300'
            }`}
          >
            🎭 艺人资产名录
          </button>
        </div>
      </div>

      {/* Tab Content */}
      <div className="max-w-7xl mx-auto">
        {activeTab === 'logistics' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* 战斗道具 */}
            <div className="bg-slate-900/50 rounded-xl p-4 border border-slate-800">
              <h2 className="text-xl font-bold text-red-400 mb-4 flex items-center gap-2">
                ⚔️ 战斗道具
              </h2>
              {ownedCombatItems.length > 0 ? (
                <div className="space-y-2">
                  {ownedCombatItems.map(item => renderInventoryItem(item))}
                </div>
              ) : (
                <div className="text-slate-500 text-center py-8">
                  暂无战斗道具<br/>
                  <span className="text-xs">前往商店购买</span>
                </div>
              )}
            </div>

            {/* 零食 */}
            <div className="bg-slate-900/50 rounded-xl p-4 border border-slate-800">
              <h2 className="text-xl font-bold text-green-400 mb-4 flex items-center gap-2">
                🍪 零食储备
              </h2>
              {ownedSnacks.length > 0 ? (
                <div className="space-y-2">
                  {ownedSnacks.map(item => renderInventoryItem(item))}
                </div>
              ) : (
                <div className="text-slate-500 text-center py-8">
                  暂无零食<br/>
                  <span className="text-xs">前往商店购买</span>
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === 'actors' && (
          <div>
            {actors.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {actors.map(actor => renderActorAssets({
                  id: actor.id,
                  name: actor.name,
                  wardrobe: actor.wardrobe || [],
                  equipped: actor.equipped || { slot1: undefined, slot2: undefined },
                }))}
              </div>
            ) : (
              <div className="text-slate-500 text-center py-16">
                暂无演员<br/>
                <span className="text-xs">前往竞技场签约演员</span>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
