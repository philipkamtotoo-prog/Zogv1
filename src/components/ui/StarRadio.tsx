/**
 * StarRadio - 星际收音机组件
 * LLM 生成期间显示的无厘头宇宙广告
 * @module components/ui
 */
import { useState, useEffect, useCallback } from 'react';

interface StarRadioProps {
  visible: boolean;
}

/**
 * 广告文案库
 */
const AD_MESSAGES = [
  '广告：二手飞船大甩卖，不包邮！',
  '正在连接 Doda 星球神经元网络...',
  'Zog 正在思考吃渡渡鸟还是吃你...',
  '插播：银河系天气预报，今日有陨石雨。',
  '广告：最烂的小mini代码ai正在大甩卖',
  '广告：吃酸黄瓜就找星际老王',
];

/**
 * StarRadio Component
 *
 * 显示在 BattleScreen 右侧的"星际收音机"
 * 当 LLM 生成期间，每 5 秒随机切换广告，使用打字机效果
 */
export function StarRadio({ visible }: StarRadioProps) {
  const [currentAd, setCurrentAd] = useState('');
  const [displayedText, setDisplayedText] = useState('');
  const [charIndex, setCharIndex] = useState(0);

  // 随机选择广告
  const pickRandomAd = useCallback(() => {
    const ad = AD_MESSAGES[Math.floor(Math.random() * AD_MESSAGES.length)];
    setCurrentAd(ad);
    setDisplayedText('');
    setCharIndex(0);
  }, []);

  // visible 变为 true 时开始
  useEffect(() => {
    if (visible) {
      pickRandomAd();
    }
  }, [visible, pickRandomAd]);

  // 打字机效果
  useEffect(() => {
    if (!visible || charIndex >= currentAd.length) return;

    const timer = setTimeout(() => {
      setDisplayedText(currentAd.slice(0, charIndex + 1));
      setCharIndex((prev) => prev + 1);
    }, 50); // 每个字符 50ms

    return () => clearTimeout(timer);
  }, [visible, charIndex, currentAd]);

  // 每 5 秒切换广告
  useEffect(() => {
    if (!visible) return;

    const interval = setInterval(() => {
      pickRandomAd();
    }, 5000);

    return () => clearInterval(interval);
  }, [visible, pickRandomAd]);

  if (!visible) return null;

  return (
    <div className="w-[200px] p-4 border-l border-slate-800 bg-void flex-shrink-0">
      <h3 className="text-xs text-muted mb-3 uppercase tracking-wider flex items-center gap-2">
        <span className="animate-pulse">📡</span>
        Star Radio
      </h3>
      <div className="p-3 bg-card rounded border border-pink-500/30">
        <div className="text-xs text-pink-400 font-mono animate-pulse">
          {displayedText}
          <span className="animate-[blink_1s_infinite]">|</span>
        </div>
      </div>
    </div>
  );
}
