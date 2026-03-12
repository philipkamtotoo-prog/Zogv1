/**
 * ShopView.tsx
 * 银河百货大楼 - 全屏商店
 */
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useGameStore } from '../stores';
import { useMetaStore } from '../features/meta/metaSlice';
import { SHOP_ITEMS, SNACK_SHOP_ITEMS, COSMETIC_SHOP_ITEMS, ROUTES } from '../core/constants';
import { ActorPayModal } from '../features/shop/components/ActorPayModal';
import type { GameItem } from '../features/meta/types';

export function ShopView() {
  const navigate = useNavigate();

  // 玩家 G 币
  const gold = useGameStore((state) => state.gold);
  // 玩家购买物品 action (在 gameStore 中)
  const buyItem = useGameStore((state) => state.buyItem);
  // 演员买东西 action (在 metaStore 中)
  const actorBuyItem = useMetaStore((state) => state.actorBuyItem);

  // 状态管理
  const [selectedCosmetic, setSelectedCosmetic] = useState<GameItem | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);

  // 处理玩家购买 (G币) - 使用 gameStore 的 buyItem
  const handlePlayerBuy = (item: any) => {
    const success = buyItem(item.id);
    if (success) {
      alert(`购买成功！${item.name} 已存入库存。`);
    } else {
      alert('G币不足！快去直播赚钱！');
    }
  };

  // 打开演员支付弹窗
  const openActorPay = (item: any) => {
    setSelectedCosmetic(item);
    setIsModalOpen(true);
  };

  // 确认演员支付
  const handleActorConfirm = (actorId: string) => {
    if (!selectedCosmetic) return;
    
    const success = actorBuyItem(actorId, selectedCosmetic.id, selectedCosmetic.price);
    if (success) {
      alert('交易成功！物品已存入该演员的衣柜。');
      setIsModalOpen(false);
    } else {
      alert('交易失败：余额不足或已拥有。');
    }
  };

  return (
    <div className="min-h-screen bg-[#0f1115] text-slate-300 font-mono flex flex-col">
      
      {/* 顶部导航 */}
      <header className="p-4 bg-slate-900 border-b border-slate-800 flex justify-between items-center sticky top-0 z-40">
        <button 
          onClick={() => navigate(ROUTES.HUB)}
          className="text-slate-400 hover:text-white flex items-center gap-2"
        >
          <span>⬅</span> 返回大厅
        </button>
        <h1 className="text-xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-yellow-400 to-purple-500">
          🛒 银河百货大楼
        </h1>
        <div className="flex items-center gap-2">
          <span>玩家资产:</span>
          <span className="text-yellow-400 font-bold">{gold.toFixed(0)} G</span>
        </div>
      </header>

      {/* 主内容区 - 三列布局 */}
      <main className="flex-1 grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-slate-800">
        
        {/* Column 1: 补给站 (SNACK) */}
        <section className="p-6 bg-slate-900/30">
          <div className="mb-6 text-center">
            <div className="text-4xl mb-2">🌭</div>
            <h2 className="text-green-400 font-bold text-lg">后勤补给站</h2>
            <p className="text-xs text-slate-500">消耗 G 币 • 存入冰箱</p>
          </div>
          <div className="space-y-3">
            {Object.values(SNACK_SHOP_ITEMS).map(item => (
              <div key={item.id} className="bg-slate-800 p-3 rounded border border-slate-700 flex justify-between items-center">
                <div className="flex items-center gap-3">
                  <span className="text-2xl">{item.icon}</span>
                  <div>
                    <div className="text-white text-sm font-bold">{item.name}</div>
                    <div className="text-green-600 text-xs">+{item.affectionBonus} 好感</div>
                  </div>
                </div>
                <button
                  onClick={() => handlePlayerBuy(item)}
                  className="px-3 py-1 bg-green-900/50 text-green-400 text-xs border border-green-700 rounded hover:bg-green-800"
                >
                  {item.price} G
                </button>
              </div>
            ))}
          </div>
        </section>

        {/* Column 2: 军火库 (BATTLE) */}
        <section className="p-6 bg-slate-900/30">
          <div className="mb-6 text-center">
            <div className="text-4xl mb-2">💣</div>
            <h2 className="text-blue-400 font-bold text-lg">战术军火库</h2>
            <p className="text-xs text-slate-500">消耗 G 币 • 存入背包</p>
          </div>
          <div className="space-y-3">
            {Object.values(SHOP_ITEMS).filter(i => i.category === 'combat').map(item => (
              <div key={item.id} className="bg-slate-800 p-3 rounded border border-slate-700 flex justify-between items-center">
                <div className="flex items-center gap-3">
                  <span className="text-2xl">{item.icon}</span>
                  <div>
                    <div className="text-white text-sm font-bold">{item.name}</div>
                    <div className="text-blue-500 text-xs truncate max-w-[120px]">{item.effect}</div>
                  </div>
                </div>
                <button
                  onClick={() => handlePlayerBuy(item)}
                  className="px-3 py-1 bg-blue-900/50 text-blue-400 text-xs border border-blue-700 rounded hover:bg-blue-800"
                >
                  {item.price} G
                </button>
              </div>
            ))}
          </div>
        </section>

        {/* Column 3: 奢侈品 (COSMETIC) */}
        <section className="p-6 bg-gradient-to-b from-purple-900/20 to-slate-900/30">
          <div className="mb-6 text-center">
            <div className="text-4xl mb-2">💍</div>
            <h2 className="text-purple-400 font-bold text-lg">名流奢侈品</h2>
            <p className="text-xs text-slate-500">消耗 S 币 (演员买单) • 存入衣柜</p>
          </div>
          <div className="space-y-3">
            {Object.values(COSMETIC_SHOP_ITEMS).filter(i => i.category === 'cosmetic').map(item => (
              <div key={item.id} className="bg-slate-800 p-3 rounded border border-purple-500/30 hover:border-purple-500 transition-colors flex justify-between items-center group">
                <div className="flex items-center gap-3">
                  <span className="text-2xl group-hover:scale-110 transition-transform">{item.icon}</span>
                  <div>
                    <div className="text-white text-sm font-bold">{item.name}</div>
                    <div className="text-purple-500 text-xs">{item.description}</div>
                  </div>
                </div>
                <button
                  onClick={() => openActorPay(item)}
                  className="px-3 py-1 bg-purple-900/50 text-purple-300 text-xs border border-purple-600 rounded hover:bg-purple-800"
                >
                  {item.price} S
                </button>
              </div>
            ))}
          </div>
        </section>

      </main>

      {/* Modal 挂载 */}
      {selectedCosmetic && (
        <ActorPayModal 
          isOpen={isModalOpen}
          onClose={() => setIsModalOpen(false)}
          item={selectedCosmetic}
          onConfirm={handleActorConfirm}
        />
      )}
    </div>
  );
}