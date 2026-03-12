/**
 * Hub View - Living Room main scene (Final Integrated Version)
 * 集成 ZogRoom、全功能商店、大脑探针、完整导航
 * @module pages
 */
import { useState } from 'react';
import { useGameStore } from '../stores';
import { ROUTES, SNACK_SHOP_ITEMS } from '../core/constants';
import { useNavigate } from 'react-router-dom';
import { useIdleIncome } from '../hooks/useIdleIncome';
import { ModelConfigModal } from '../features/settings/components/ModelConfigModal';
import { ZogRoom } from '../features/zog/components/ZogRoom';
import { ZogChatWindow } from '../features/zog/components/ZogChatWindow';
// 关键引入：引入 ZogStore
import { useZogStore } from '../features/zog/zogSlice';
import { GameDB } from '../core/storage/GameStorageAdapter';

export function HubView() {
  const navigate = useNavigate();
  const { gold, inventory, consumeSnack } = useGameStore();
  const { incomePerMinute, isActive, location } = useIdleIncome();

  // 关键引入：获取 Zog 状态
  const { level, exp, currentScript, currentState, isAway, currentLine, generateDailyScript, addExp } = useZogStore();

  const [showSettings, setShowSettings] = useState(false);
  // 关键状态：控制探针显示
  const [showDev, setShowDev] = useState(false);

  // 分类物品 - 移除未使用的 combatItems
  const snackItems = Object.values(SNACK_SHOP_ITEMS);

  // 有库存的零食
  const ownedSnacks = snackItems
    .map(item => ({
      ...item,
      count: inventory[item.id] || 0,
    }))
    .filter(item => item.count > 0);

  // 喂食处理函数
  const handleFeed = (itemId: string) => {
    const item = SNACK_SHOP_ITEMS[itemId];
    if (!item || !inventory[itemId]) return;

    // 扣库存
    consumeSnack(itemId);

    // 加经验（无上限）
    if (item.expBonus) {
      addExp(item.expBonus, 'GIFT');
    }
  };

  return (
    <div className="min-h-screen bg-[#0b0e14] p-6 font-mono text-slate-300 selection:bg-green-900 selection:text-white">

      {/* 1. Zog Room - 客厅可视化 (C位) */}
      <div className="mb-6 w-full max-w-5xl mx-auto border-4 border-slate-800 rounded-xl overflow-hidden shadow-2xl bg-black relative">
         <ZogRoom />

         {/* 装饰：录制状态 */}
         <div className="absolute top-4 left-4 flex items-center gap-2 z-10 opacity-70 pointer-events-none">
            <div className="w-3 h-3 bg-red-600 rounded-full animate-pulse"></div>
            <span className="text-xs text-red-600 font-bold tracking-widest">LIVE SIGNAL</span>
         </div>
      </div>

      {/* 2. 顶部资源栏 */}
      <header className="flex flex-wrap gap-4 justify-between items-center mb-8 bg-slate-900/50 p-4 rounded-lg border border-slate-800 backdrop-blur-sm sticky top-0 z-40 shadow-lg">
        <div className="flex items-center gap-6">
          <div className="flex items-center gap-2" title="金币 (G)">
            <span className="text-[#ffee00] text-xl">💰</span>
            <span className="text-[#e2e8f0] text-xl font-bold">{gold.toFixed(0)}</span>
          </div>
          <div className="flex items-center gap-2" title="信任等级">
            <span className="text-[#f72585] text-xl">★</span>
            <span className="text-[#e2e8f0] text-xl font-bold">Lv.{level}</span>
            <span className="text-[#94a3b8] text-sm">({exp} XP)</span>
          </div>
          {isActive && (
            <div className="hidden md:flex items-center gap-2 text-[#4cc9f0]">
              <span className="text-sm">📈</span>
              <span className="text-sm">{incomePerMinute.toFixed(1)} G/min ({location})</span>
            </div>
          )}
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={() => setShowSettings(true)}
            className="px-3 py-2 bg-slate-700 hover:bg-slate-600 rounded text-xs uppercase tracking-wider transition-colors"
          >
            ⚙️ 设置
          </button>

          <button
            onClick={() => navigate(ROUTES.AGENT)}
            className="px-4 py-2 bg-yellow-900/50 border border-yellow-600/50 text-yellow-300 hover:bg-yellow-800/50 rounded text-xs uppercase tracking-wider transition-colors flex items-center gap-2"
          >
            🏢 经纪人
          </button>

          <button
            onClick={() => navigate(ROUTES.ARENA)}
            className="px-6 py-2 bg-[#4cc9f0] hover:bg-cyan-400 text-black font-bold rounded text-xs uppercase tracking-wider transition-all hover:scale-105 shadow-[0_0_15px_rgba(76,201,240,0.3)]"
          >
            ⚔️ 进入竞技场
          </button>
        </div>
      </header>

      {/* 3. 主内容区 (双栏布局) */}
      <main className="grid grid-cols-1 md:grid-cols-12 gap-6 max-w-7xl mx-auto pb-20">

        {/* 左侧：Zog 状态 & 零食柜 */}
        <section className="col-span-1 md:col-span-4 bg-[#1a1f2e] rounded-lg border border-slate-700 p-4 h-fit">
          <div className="flex justify-between items-center mb-4 border-b border-slate-700 pb-2">
             <h2 className="text-[#e2e8f0] font-bold text-lg">📦 Zog 的零食柜</h2>
             {/* 探针开关：就在这里！ */}
             <button
               onClick={() => setShowDev(!showDev)}
               className={`text-[10px] px-2 py-1 rounded border ${showDev ? 'bg-green-900 text-green-400 border-green-700' : 'text-slate-600 border-transparent hover:text-slate-400'}`}
             >
               {showDev ? '🟢 DEV ON' : '⚪ DEV OFF'}
             </button>
          </div>

          {/* 真正的探针代码区域 (Cortex Debugger) */}
          {showDev && (
             <div className="mb-4 p-3 bg-black border border-green-500/50 rounded shadow-[0_0_10px_rgba(34,197,94,0.1)] font-mono text-xs animate-in slide-in-from-top-2 duration-200">
                <div className="flex justify-between items-center border-b border-green-900/50 pb-1 mb-2">
                  <span className="text-green-500 font-bold">🧠 BRAIN PROBE</span>
                  <span className={currentScript ? "text-green-400" : "text-yellow-500"}>
                    {currentScript ? "SCRIPT READY" : "NO SCRIPT"}
                  </span>
                </div>

                <div className="space-y-1 text-green-300/80 mb-3">
                  <div className="flex justify-between">
                    <span>STATE:</span>
                    <span className="text-yellow-400 font-bold">{currentState}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>LOCATION:</span>
                    <span className={isAway ? "text-red-400" : "text-blue-400"}>
                      {isAway ? "🚫 AWAY" : "🏠 HOME"}
                    </span>
                  </div>
                  <div className="border-t border-green-900/50 mt-1 pt-1">
                    <span className="text-gray-500">Current Thought:</span>
                    <p className="text-white italic opacity-80 mt-1">"{currentLine || "..."}"</p>
                  </div>
                </div>

                {/* 强制操作按钮 */}
                <div className="grid grid-cols-1 gap-2">
                  <button
                    onClick={() => generateDailyScript()}
                    className="w-full px-2 py-2 bg-green-900/30 hover:bg-green-800 text-green-100 border border-green-700 rounded text-center transition-colors flex items-center justify-center gap-2"
                  >
                    <span>🔄</span> 强制生成今日剧本
                  </button>
                  <button
                    onClick={() => {
                       const next = currentState === 'IDLE_SOFA' ? 'BUSY_FRIDGE' : 'IDLE_SOFA';
                       // 这是一个简化的状态切换，用于测试 UI
                       useZogStore.setState({ currentState: next });
                    }}
                    className="w-full px-2 py-1 bg-blue-900/30 hover:bg-blue-800 text-blue-100 border border-blue-700 rounded text-center transition-colors"
                  >
                    🔀 切换动作 (Test)
                  </button>
                  <button
                    onClick={async () => {
                      if (confirm('确定要清除 Zog 的本地缓存吗？这会重置剧本和聊天记录。')) {
                        await GameDB.delete('zog-storage');
                        window.location.reload();
                      }
                    }}
                    className="w-full px-2 py-1 bg-red-900/30 hover:bg-red-800 text-red-100 border border-red-700 rounded text-center transition-colors"
                  >
                    🗑️ 清除缓存
                  </button>
                </div>

                {/* JSON 查看器 */}
                {currentScript && (
                  <details className="mt-2 group">
                    <summary className="cursor-pointer text-green-600 hover:text-green-400 select-none list-none flex items-center gap-1">
                      <span className="group-open:rotate-90 transition-transform">▶</span> 查看剧本 JSON
                    </summary>
                    <pre className="mt-2 p-2 bg-green-950/30 text-green-400/80 overflow-x-auto h-32 text-[10px] leading-tight border border-green-900 rounded select-text">
                      {JSON.stringify(currentScript, null, 2)}
                    </pre>
                  </details>
                )}
             </div>
          )}
          {/* 探针结束 */}

          {/* 零食列表 */}
          {ownedSnacks.length > 0 ? (
            <div className="space-y-2 max-h-[400px] overflow-y-auto pr-1 custom-scrollbar">
              {ownedSnacks.map((item) => (
                <button
                  key={item.id}
                  onClick={() => handleFeed(item.id)}
                  className="w-full flex items-center justify-between p-3 bg-slate-800/50 rounded border border-[#a3e635]/30 hover:border-[#a3e635] hover:bg-slate-800 transition-all group"
                >
                  <div className="flex items-center gap-3">
                    <span className="text-2xl group-hover:scale-110 transition-transform">{item.icon}</span>
                    <span className="text-[#e2e8f0] text-sm font-bold">{item.name}</span>
                  </div>
                  <div className="text-right">
                    <div className="text-[#a3e635] text-xs">+{item.expBonus || 0} EXP</div>
                    <div className="text-[#94a3b8] text-xs">库存: {item.count}</div>
                  </div>
                </button>
              ))}
            </div>
          ) : (
            <div className="py-8 text-center border-2 border-dashed border-slate-700 rounded bg-slate-800/30">
              <span className="text-4xl grayscale opacity-30 block mb-2">🍪</span>
              <p className="text-[#94a3b8] text-sm">柜子空空如也...</p>
              <p className="text-slate-600 text-xs mt-1">快去右边商店买点吃的！</p>
            </div>
          )}
        </section>

        {/* 右侧：商店入口 */}
        <section className="col-span-1 md:col-span-8 flex items-center justify-center">
          <button
            onClick={() => navigate(ROUTES.SHOP)}
            className="w-full h-[560px] bg-gradient-to-br from-slate-800 via-slate-900 to-slate-800 rounded-lg border-2 border-slate-700 hover:border-cyan-500/50 transition-all group relative overflow-hidden"
          >
            {/* 背景装饰 */}
            <div className="absolute inset-0 opacity-10 group-hover:opacity-20 transition-opacity">
              <div className="absolute top-4 left-4 text-6xl">🛒</div>
              <div className="absolute bottom-4 right-4 text-6xl">💎</div>
              <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-9xl opacity-30">🏪</div>
            </div>

            {/* 按钮内容 */}
            <div className="relative z-10 flex flex-col items-center justify-center h-full">
              <div className="text-6xl mb-4 group-hover:scale-110 transition-transform">🛒</div>
              <h2 className="text-3xl font-bold text-cyan-400 mb-2">银河百货大楼</h2>
              <p className="text-slate-500 mb-6 text-center max-w-md">
                零食铺 | 军火库 | 潮牌店<br/>
                <span className="text-xs">一站式购物体验</span>
              </p>
              <div className="px-8 py-3 bg-cyan-900/30 border border-cyan-700/50 rounded-full text-cyan-300 font-bold group-hover:bg-cyan-800/50 transition-colors">
                点击进入 →
              </div>
            </div>
          </button>

          {/* 背包入口按钮 */}
          <button
            onClick={() => navigate(ROUTES.INVENTORY)}
            className="w-full h-32 bg-gradient-to-br from-slate-800 via-slate-900 to-slate-800 rounded-lg border-2 border-slate-700 hover:border-yellow-500/50 transition-all group"
          >
            <div className="flex items-center justify-center gap-4 h-full px-4">
              <span className="text-4xl group-hover:scale-110 transition-transform">🎒</span>
              <div className="text-left">
                <div className="text-xl font-bold text-yellow-400">背包管理</div>
                <div className="text-xs text-slate-500">查看道具和艺人资产</div>
              </div>
              <span className="text-yellow-400">→</span>
            </div>
          </button>
        </section>

      </main>

      {/* 底部装饰导航 */}
      <nav className="fixed bottom-0 left-0 right-0 bg-[#1a1f2e] border-t border-slate-700 p-2 text-center z-30">
         <div className="flex justify-center gap-8 text-[10px] text-slate-600 font-mono tracking-widest uppercase">
            <span>Systems: <span className="text-green-500">ONLINE</span></span>
            <span>Signal: <span className="text-green-500">-42dB</span></span>
            <span>Zog: <span className={currentState === 'IDLE_SOFA' ? 'text-blue-500' : 'text-yellow-500'}>{currentState.replace('_', ' ')}</span></span>
         </div>
      </nav>

      {/* Settings Modal */}
      <ModelConfigModal
        isOpen={showSettings}
        onClose={() => setShowSettings(false)}
        onComplete={() => setShowSettings(false)}
        isFullscreen={false}
      />

      {/* Zog Chat Window - 右下角固定位置 */}
      <div className="fixed bottom-16 right-4 z-50">
        <ZogChatWindow />
      </div>
    </div>
  );
}
