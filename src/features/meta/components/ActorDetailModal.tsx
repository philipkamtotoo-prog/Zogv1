/**
 * src/features/meta/components/ActorDetailModal.tsx
 * 修复版：强制使用静态户口本数据，防止“数据夺舍”
 */
import { useState } from 'react';
import { useMetaStore } from '../metaSlice';
import type { FinalReport } from '../../battle/types';
import { FinalReportCard } from '../../battle/components/FinalReportCard';
import { COSMETIC_SHOP_ITEMS, STATIC_ACTORS } from '../../../core/constants';

interface ActorDetailModalProps {
  actorId: string;
  onClose: () => void;
}

export function ActorDetailModal({ actorId, onClose }: ActorDetailModalProps) {
  const [activeTab, setActiveTab] = useState<'cosmetics' | 'moments'>('cosmetics');
  const [selectedReport, setSelectedReport] = useState<FinalReport | null>(null);
  const [showWardrobe, setShowWardrobe] = useState(false);

  // 1. 获取存折数据 (只用它来看钱和装备)
  const actorDynamic = useMetaStore((state) => state.getActor(actorId));
  
  // 2. 获取户口本数据 (名字和长相必须信这个！)
  const staticData = STATIC_ACTORS[actorId];

  // actions...
  const deleteReport = useMetaStore((state) => state.deleteReport);
  const buyReportSlot = useMetaStore((state) => state.buyReportSlot);
  const unlockCosmetic = useMetaStore((state) => state.unlockCosmetic);
  const setInjectedPrompt = useMetaStore((state) => state.setInjectedPrompt);
  const equipItem = useMetaStore((state) => state.equipItem);
  const unequipItem = useMetaStore((state) => state.unequipItem);

  // 🔥 核心修复逻辑：
  // 名字：只信 Static，因为 Store 里的可能是错的或者是文件路径
  const name = staticData?.name || 'Unknown Entity'; 
  
  // 头像：优先看有没有换装 (cosmeticSlot1)，如果没有，回退到 Static
  const avatar = actorDynamic?.cosmeticSlot1 || staticData?.avatar || '👤';
  
  // 描述：只信 Static
  const desc = staticData?.desc || 'No description.';

  // 其他动态数据
  const salary = actorDynamic?.salary || 0;
  const savedReports = actorDynamic?.savedReports || [];
  const maxSlots = actorDynamic?.maxReportSlots || 5;
  const affinityLevel = actorDynamic?.affinityLevel || 1;
  const injectedPrompt = actorDynamic?.injectedPrompt || null;

  // Calculate slot expansion price
  const currentCount = maxSlots - 5;
  const prices = [500, 800, 1200, 1800, 2500];
  const nextSlotPrice = maxSlots < 10 ? prices[currentCount] || 2500 : 0;

  // Format report title
  const formatReportTitle = (report: FinalReport) => {
    const date = new Date(report.timestamp);
    const mmdd = `${date.getMonth() + 1}-${date.getDate()}`;
    const hhmm = `${date.getHours().toString().padStart(2, '0')}:${date.getMinutes().toString().padStart(2, '0')}`;
    return `📅 ${mmdd} ${hhmm} · 🏰 星际斗兽场战役`;
  };

  const handleUnlockCosmetic = (slot: 1 | 2) => {
    const emoji = window.prompt('请输入要装备的 Emoji:');
    if (!emoji) return;
    const cost = slot === 1 ? 50 : 150;
    if (confirm(`确认花费 ${cost} S 币购买 ${emoji}?`)) {
      unlockCosmetic(actorId, slot, emoji, cost);
    }
  };

  const handleInjectPrompt = () => {
    const prompt = window.prompt('请输入要注入的灵魂指令 (30字以内):');
    if (prompt && prompt.length <= 30) {
      setInjectedPrompt(actorId, prompt, 200, 500);
    } else if (prompt) {
      alert('指令过长');
    }
  };

  const handleBuySlot = () => buyReportSlot(actorId);
  
  const handleDeleteReport = (reportId: string) => {
    if (confirm('确定删除这条高光时刻吗？')) deleteReport(actorId, reportId);
  };

  // Wardrobe handlers
  const handleEquipToSlot = (itemId: string, slot: 'slot1' | 'slot2') => {
    equipItem(actorId, slot, itemId);
  };

  const handleUnequip = (slot: 'slot1' | 'slot2') => {
    unequipItem(actorId, slot);
  };

  const actorWardrobe = actorDynamic?.wardrobe || [];
  const equipped = actorDynamic?.equipped || { slot1: undefined, slot2: undefined };

  return (
    <div className="fixed inset-0 bg-black/90 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="max-w-2xl w-full max-h-[90vh] bg-slate-900 border border-cyan rounded-xl flex flex-col overflow-hidden">

        {/* Header */}
        <div className="p-6 border-b border-slate-800 flex items-center justify-between bg-gradient-to-r from-slate-800 to-slate-900">
          <div className="flex items-center gap-4">
            <div className="text-6xl w-20 h-20 bg-black/40 rounded-xl flex items-center justify-center border border-slate-700">
              {avatar}
            </div>
            <div>
              <h2 className="text-2xl font-bold text-white">{name}</h2>
              <div className="text-yellow-400 font-mono">💵 {salary} S</div>
              <div className="flex items-center gap-3">
                 <span className="text-pink-400 text-sm">♥ Lv{affinityLevel}</span>
                 <span className="text-slate-500 text-xs">ID: {actorId}</span>
              </div>
              <p className="text-slate-400 text-xs mt-1 line-clamp-1">{desc}</p>
            </div>
          </div>
          <button onClick={onClose} className="text-slate-500 hover:text-white text-4xl">&times;</button>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-slate-800">
          <button
            onClick={() => setActiveTab('cosmetics')}
            className={`flex-1 py-3 font-mono text-sm uppercase tracking-wider transition-colors ${
              activeTab === 'cosmetics' ? 'text-cyan border-b-2 border-cyan bg-cyan/10' : 'text-slate-500 hover:text-slate-300'
            }`}
          >
            🎭 形象管理
          </button>
          <button
            onClick={() => setActiveTab('moments')}
            className={`flex-1 py-3 font-mono text-sm uppercase tracking-wider transition-colors ${
              activeTab === 'moments' ? 'text-cyan border-b-2 border-cyan bg-cyan/10' : 'text-slate-500 hover:text-slate-300'
            }`}
          >
            ⭐ 高光时刻
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6 custom-scrollbar">
          {/* Tab 1: Cosmetics */}
          {activeTab === 'cosmetics' && (
            <div className="space-y-6">
              {/* Slots */}
              <div>
                <h3 className="text-slate-400 font-mono text-sm mb-3">外观槽位</h3>
                <div className="flex gap-4">
                  <button onClick={() => handleUnlockCosmetic(1)} className={`w-16 h-16 rounded-lg flex items-center justify-center text-3xl border-2 ${affinityLevel >= 2 ? 'border-slate-500 hover:border-yellow-500' : 'border-slate-800 opacity-50'}`} disabled={affinityLevel < 2}>
                    {actorDynamic?.cosmeticSlot1 || '⚪'}
                  </button>
                  <button onClick={() => handleUnlockCosmetic(2)} className={`w-16 h-16 rounded-lg flex items-center justify-center text-3xl border-2 ${affinityLevel >= 7 ? 'border-slate-500 hover:border-yellow-500' : 'border-slate-800 opacity-50'}`} disabled={affinityLevel < 7}>
                    {actorDynamic?.cosmeticSlot2 || '⚪'}
                  </button>
                </div>
              </div>

              {/* Wardrobe */}
              <div>
                <button onClick={() => setShowWardrobe(!showWardrobe)} className="px-4 py-2 bg-yellow-900/50 border border-yellow-700 text-yellow-300 rounded hover:bg-yellow-800/50 flex items-center gap-2">
                  🎒 打开衣柜 ({actorWardrobe.length} 件)
                </button>
                {showWardrobe && (
                  <div className="mt-3 p-4 bg-slate-800 rounded-lg border border-slate-700 grid gap-2">
                    {actorWardrobe.length === 0 && <span className="text-slate-500 text-sm">空空如也...</span>}
                    {actorWardrobe.map(itemId => {
                      const item = COSMETIC_SHOP_ITEMS[itemId];
                      const isEquipped = equipped.slot1 === itemId || equipped.slot2 === itemId;
                      return (
                        <div key={itemId} className="flex justify-between items-center bg-slate-700/30 p-2 rounded">
                           <span className="flex items-center gap-2">
                             <span className="text-xl">{item?.icon}</span>
                             <span className="text-sm font-bold">{item?.name}</span>
                           </span>
                           {!isEquipped ? (
                             <div className="flex gap-1">
                               <button onClick={() => handleEquipToSlot(itemId, 'slot1')} className="px-2 py-1 bg-slate-600 text-xs rounded hover:bg-cyan-600">槽1</button>
                               <button onClick={() => handleEquipToSlot(itemId, 'slot2')} className="px-2 py-1 bg-slate-600 text-xs rounded hover:bg-cyan-600">槽2</button>
                             </div>
                           ) : (
                             <button onClick={() => handleUnequip(equipped.slot1 === itemId ? 'slot1' : 'slot2')} className="text-xs text-red-400 hover:text-red-300">卸下</button>
                           )}
                        </div>
                      )
                    })}
                  </div>
                )}
              </div>

              {/* Soul Injection */}
              <div>
                 <h3 className="text-slate-400 font-mono text-sm mb-3">灵魂注入</h3>
                 {injectedPrompt ? (
                   <div className="bg-slate-800 p-3 rounded border border-purple-500/30 text-purple-200 text-sm">
                     📝 "{injectedPrompt}"
                   </div>
                 ) : (
                   <button onClick={handleInjectPrompt} disabled={affinityLevel < 5} className={`px-4 py-2 rounded text-sm ${affinityLevel >= 5 ? 'bg-cyan-900 text-cyan-200' : 'bg-slate-800 text-slate-500'}`}>
                     {affinityLevel >= 5 ? '✨ 注入灵魂' : '需要 Lv5'}
                   </button>
                 )}
              </div>
            </div>
          )}

          {/* Tab 2: Moments */}
          {activeTab === 'moments' && (
            <div className="space-y-4">
              <div className="flex justify-between items-center text-sm text-slate-400">
                <span>容量: {savedReports.length} / {maxSlots}</span>
                {maxSlots < 10 && <button onClick={handleBuySlot} className="text-purple-400 hover:text-purple-300">➕ 扩容 ({nextSlotPrice}G)</button>}
              </div>
              {savedReports.map((report, idx) => (
                <div key={idx} className="bg-slate-800 p-3 rounded flex justify-between">
                   <div>
                     <div className="font-bold text-white">{formatReportTitle(report)}</div>
                     <div className="text-xs text-slate-500">MVP: {report.mvp}</div>
                   </div>
                   <div className="flex gap-2">
                     <button onClick={() => setSelectedReport(report)} className="text-xs bg-slate-700 px-2 py-1 rounded">查看</button>
                     <button onClick={() => handleDeleteReport(report.id)} className="text-xs bg-red-900/50 text-red-400 px-2 py-1 rounded">🗑️</button>
                   </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <button onClick={onClose} className="w-full py-4 bg-slate-800 hover:bg-slate-700 text-slate-300 transition-colors">关闭档案</button>
      </div>

      {selectedReport && <FinalReportCard report={selectedReport} onClose={() => setSelectedReport(null)} isArchived={true} />}
    </div>
  );
}