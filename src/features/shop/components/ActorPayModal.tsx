/**
 * src/features/shop/components/ActorPayModal.tsx
 */
import { useMetaStore } from '../../meta/metaSlice';
import { STATIC_ACTORS } from '../../../core/constants';
import type { GameItem } from '../../meta/types';

interface ActorPayModalProps {
  isOpen: boolean;
  onClose: () => void;
  item: GameItem;
  onConfirm: (actorId: string) => void;
}

export function ActorPayModal({ isOpen, onClose, item, onConfirm }: ActorPayModalProps) {
  const actorsMap = useMetaStore((state) => state.actors);

  // 修复：显示所有静态演员，而不是只显示已存在的演员
  // 合并静态数据和动态数据
  const allActorIds = Object.keys(STATIC_ACTORS);
  const actorList = allActorIds.map(id => {
    const staticInfo = STATIC_ACTORS[id];
    const meta = actorsMap[id] || {};

    return {
      id,
      name: staticInfo?.name || '未知演员',
      avatar: staticInfo?.avatar || '👤',
      // 动态数据
      salary: meta.salary || 0,
      wardrobe: meta.wardrobe || [],
    };
  }).sort((a, b) => {
    // 排序逻辑: 1. 能买得起的排前面 2. 已拥有的排最后 3. 按余额排序
    const price = item.price;
    const aCan = a.salary >= price;
    const bCan = b.salary >= price;

    // 先按购买能力排序
    if (aCan !== bCan) return aCan ? -1 : 1;

    // 如果都能买，按是否已拥有排序（已拥有的排最后）
    const aHas = a.wardrobe?.includes(item.id);
    const bHas = b.wardrobe?.includes(item.id);
    if (aHas !== bHas) return aHas ? 1 : -1;

    // 最后按余额排序
    return b.salary - a.salary;
  });

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/90 backdrop-blur-md z-50 flex items-center justify-center p-4">
      <div className="bg-[#1a1f2e] border border-purple-500/50 rounded-xl w-full max-w-md shadow-2xl">
        <div className="p-4 border-b border-purple-500/20 bg-purple-900/10 rounded-t-xl flex justify-between">
           <h3 className="text-purple-300 font-bold">💳 选择买单的演员</h3>
           <button onClick={onClose}>✕</button>
        </div>
        {/* 商品信息 */}
        <div className="p-4 bg-black/20 flex gap-4 border-b border-purple-500/10">
           <div className="text-4xl">{item.icon}</div>
           <div>
             <div className="font-bold">{item.name}</div>
             <div className="text-sm text-purple-400">售价: {item.price} S</div>
           </div>
        </div>
        {/* 列表渲染区域 */}
        <div className="max-h-[400px] overflow-y-auto p-2 space-y-2">
          {actorList.map((actor) => {
            const canAfford = (actor.salary || 0) >= item.price;
            const alreadyHas = actor.wardrobe?.includes(item.id);
            // ... 按钮渲染逻辑
            return (
                <button key={actor.id} onClick={() => onConfirm(actor.id)} disabled={!canAfford || alreadyHas} 
                  className={`w-full flex justify-between p-3 rounded border ${canAfford ? 'border-slate-700' : 'opacity-50'}`}>
                   <div className="flex gap-3">
                      <div className="text-xl">{actor.avatar}</div> {/* 这里显示头像 */}
                      <div className="text-left">
                         <div className="font-bold">{actor.name}</div> {/* 这里显示名字 */}
                         <div className="text-xs text-slate-500">存款: {actor.salary || 0} S</div>
                      </div>
                   </div>
                   {/* ... */}
                </button>
            )
          })}
        </div>
      </div>
    </div>
  );
}