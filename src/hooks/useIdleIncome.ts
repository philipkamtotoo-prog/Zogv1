/**
 * 挂机收益 Hook
 * - 基础产出：40 G/分钟
 * - 按 Zog 等级计算加成
 *
 * 【性能优化】每 10 秒结算一次，避免每秒修改 Zustand store 导致重渲染
 * @module hooks
 */
import { useEffect, useRef } from 'react';
import { useGameStore } from '../stores';
import { useZogStore } from '../features/zog/zogSlice';

/**
 * 挂机收益 Hook
 * 统一基础产出 40 G/分钟，按等级计算加成
 */
export function useIdleIncome() {
  const addGold = useGameStore((state) => state.addGold);
  const level = useZogStore((state) => state.level);
  const intervalRef = useRef<number | null>(null);

  // 根据等级计算加成倍率
  const getIncomeMultiplier = (lv: number): number => {
    if (lv <= 2) return 1.0;      // Lv1-2: +0%
    if (lv <= 4) return 1.1;      // Lv3-4: +10%
    if (lv <= 6) return 1.2;       // Lv5-6: +20%
    if (lv <= 8) return 1.3;      // Lv7-8: +30%
    if (lv === 9) return 1.5;     // Lv9: +50%
    return 2.0;                    // Lv10: +100%
  };

  // 基础产出：40 G/分钟
  const baseRate = 40;
  const multiplier = getIncomeMultiplier(level);
  const incomePerMinute = baseRate * multiplier;

  useEffect(() => {
    // 计算每 10 秒产出
    const incomePer10Sec = (incomePerMinute / 6);

    // 每 10 秒执行一次结算（性能优化：减少 Zustand store 更新频率）
    intervalRef.current = window.setInterval(() => {
      // 浮点数截断，确保余额干净
      const cleanIncome = Math.floor(incomePer10Sec * 10) / 10;
      if (cleanIncome > 0) {
        addGold(cleanIncome);
      }
    }, 10000);

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    };
  }, [level, incomePerMinute, addGold]);

  // 返回当前收益速率（用于 UI 显示）
  const incomePer10Sec = incomePerMinute / 6;
  const incomePerSecond = incomePerMinute / 60;

  return {
    incomePerSecond,
    incomePer10Sec,
    incomePerMinute,
    isActive: true,
    location: '挂机中',
    level,
    multiplier,
  };
}
