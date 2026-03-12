/**
 * Zog Room - Visual Living Room Component
 * @module features/zog/components
 */
import { useEffect } from 'react';
import { useZogStore, startZogTickLoop, stopZogTickLoop } from '../zogSlice';

export function ZogRoom() {
  const { currentState, currentLine, isAway } = useZogStore();

  // 启动/停止心跳循环
  useEffect(() => {
    startZogTickLoop();
    return () => stopZogTickLoop();
  }, []);

  // 获取 Zog 位置样式
  const getZogPosition = () => {
    switch (currentState) {
      case 'BUSY_FRIDGE':
        return 'left-[15%] top-[50%]';
      case 'BUSY_RADIO':
        return 'left-[75%] top-[50%]';
      case 'IDLE_SOFA':
      default:
        return 'left-[45%] top-[50%]';
    }
  };

  // 获取 Zog 状态动画
  const getZogAnimation = () => {
    switch (currentState) {
      case 'BUSY_FRIDGE':
        return 'animate-bounce';
      case 'BUSY_RADIO':
        return 'animate-pulse';
      default:
        return '';
    }
  };

  // 获取状态emoji
  const getStatusEmoji = () => {
    switch (currentState) {
      case 'BUSY_RADIO':
        return '🎵';
      default:
        return '';
    }
  };

  return (
    <div className="relative w-full aspect-video bg-slate-900 rounded-lg overflow-hidden border-2 border-slate-700">
      {/* 背景装饰 - 墙面 */}
      <div className="absolute inset-0 bg-gradient-to-b from-slate-800 to-slate-900" />

      {/* 地板 */}
      <div className="absolute bottom-0 left-0 right-0 h-1/4 bg-slate-800 border-t border-slate-700" />

      {/* ============ 热区 ============ */}

      {/* 冰箱 (左侧) */}
      <button
        className="absolute left-[10%] top-[30%] text-6xl opacity-60 hover:opacity-100 transition-opacity cursor-pointer"
        title="冰箱"
      >
        ❄️
      </button>

      {/* 沙发 (中间) */}
      <div
        className="absolute left-[35%] top-[35%] text-7xl opacity-60"
        title="沙发"
      >
        🛋️
      </div>

      {/* 收音机 (右侧) */}
      <button
        className="absolute left-[70%] top-[30%] text-6xl opacity-60 hover:opacity-100 transition-opacity cursor-pointer"
        title="收音机"
      >
        📻
      </button>

      {/* ============ Zog 渲染 ============ */}
      {!isAway ? (
        <div
          className={`absolute transform -translate-x-1/2 -translate-y-1/2 transition-all duration-500 ${getZogPosition()}`}
        >
          {/* 像素气泡 */}
          {currentLine && (
            <div className="absolute -top-20 left-1/2 transform -translate-x-1/2 mb-2 min-w-[200px] max-w-[280px]">
              <div className="bg-black border-2 border-white rounded px-3 py-2">
                <p className="text-green-400 font-mono text-sm whitespace-nowrap animate-fade-in">
                  {currentLine}
                </p>
                {/* 气泡小三角 */}
                <div className="absolute bottom-[-8px] left-1/2 transform -translate-x-1/2 w-0 h-0 border-l-8 border-r-8 border-t-8 border-l-transparent border-r-transparent border-t-black" />
              </div>
            </div>
          )}

          {/* Zog 本体 */}
          <div className={`text-6xl ${getZogAnimation()}`}>
            👽
            {getStatusEmoji()}
          </div>
        </div>
      ) : (
        /* 外出中 - 变暗蒙版 */
        <div className="absolute inset-0 bg-black/70 flex items-center justify-center">
          <div className="text-center">
            <p className="text-4xl mb-2">🚫</p>
            <p className="text-slate-400 font-mono">外出拾荒中...</p>
          </div>
        </div>
      )}

      {/* 状态指示器 */}
      <div className="absolute bottom-2 right-2 text-xs text-slate-500 font-mono">
        {currentState}
      </div>
    </div>
  );
}
