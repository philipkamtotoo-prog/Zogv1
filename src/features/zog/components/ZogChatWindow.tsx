/**
 * Zog Chat Window - 视觉与节奏升级版
 */
import { useState, useRef, useEffect } from 'react';
import { useZogStore } from '../zogSlice';
import { fetchAICompletion } from '../../../core/llm/fetchCompletion';
import { buildZogChatPrompt } from '../../../core/llm/zogPrompt';

function splitIntoSentences(text: string): string[] {
  const sentences = text.match(/[^。！？!?\n]+[。！？!?\n]*/g) || [text];
  return sentences.map(s => s.trim()).filter(s => s.length > 0);
}

const LEVEL_NAMES = ['', '陌生人', '点头之交', '熟人', '死党', '挚友', '灵魂伴侣', '共生体', '至爱', '神选', '永恒'];
const EXP_THRESHOLDS = [0, 20, 70, 170, 370, 770, 1570, 3170, 6370, 16369];

export function ZogChatWindow() {
  const chatHistory = useZogStore((state) => state.chatHistory);
  const addChatMessage = useZogStore((state) => state.addChatMessage);
  const level = useZogStore((state) => state.level);
  const exp = useZogStore((state) => state.exp);

  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const currentThreshold = EXP_THRESHOLDS[level - 1] || 0;
  const nextThreshold = EXP_THRESHOLDS[level] || EXP_THRESHOLDS[9];
  const progressPercent = level >= 10 ? 100 : ((exp - currentThreshold) / (nextThreshold - currentThreshold)) * 100;

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatHistory, isLoading]);

  const handleSend = async () => {
    if (!input.trim() || isLoading) return;
    const userContent = input.trim();
    setInput('');
    addChatMessage({ role: 'user', content: userContent });
    setIsLoading(true);

    try {
      const historyForLLM = useZogStore.getState().chatHistory.slice(0, -1).map(m => ({
        role: m.role, content: m.content
      }));
      const systemPrompt = buildZogChatPrompt(useZogStore.getState().level);
      
      const allMessages = [
        { role: 'system' as const, content: systemPrompt },
        ...historyForLLM,
        { role: 'user' as const, content: userContent }
      ];

      const response = await fetchAICompletion(allMessages, 'agent', { temperature: 0.8 });
      if (!response) throw new Error('API Empty Response');

      // 探头 1：打印 LLM 原始响应
      console.log('👽 [Zog LLM Raw]:', response);

      let parsedData = { reply: '......(外星信号乱码)', expChange: 0 };
      const jsonMatch = response.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        try { parsedData = JSON.parse(jsonMatch[0]); }
        catch (e) { parsedData.reply = response; }
      } else {
        parsedData.reply = response;
      }

      // 探头 2：打印解析结果
      console.log('👽 [Zog Parsed]:', parsedData);

      if (parsedData.expChange !== 0) {
        useZogStore.getState().addExp(parsedData.expChange, 'CHAT');
      }

      const sentences = splitIntoSentences(parsedData.reply);

      // 探头 3：打印切分后的气泡数组
      console.log('👽 [Zog Split Bubbles]:', sentences);
      for (const sentence of sentences) {
        setIsLoading(true);
        // 🚀 核心节奏优化：加快气泡弹出速度，移除打字机延迟
        await new Promise(r => setTimeout(r, 300 + sentence.length * 30));
        addChatMessage({ role: 'assistant', content: sentence });
        setIsLoading(false);
      }
    } catch (error) {
      console.error(error);
      addChatMessage({ role: 'assistant', content: '......(信号中断)' });
      setIsLoading(false);
    }
  };

  return (
    // 🚀 UI优化1：尺寸从 w-72 h-80 暴增到 w-96 h-[600px]，方便查看长聊天
    <div className="flex flex-col h-[600px] w-96 bg-black/95 border-2 border-green-500/30 rounded-xl overflow-hidden shadow-[0_0_30px_rgba(34,197,94,0.15)] flex-shrink-0">
      
      {/* Header 区域 */}
      <div className="px-5 py-4 border-b border-green-500/30 bg-gradient-to-b from-green-950/80 to-black/90">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-3">
            <div className="text-3xl bg-green-900/30 p-2 rounded-lg border border-green-500/20">👽</div>
            <div>
              <div className="text-green-400 font-bold text-lg tracking-wider">ZOG</div>
              <div className="text-[11px] text-green-500/60 uppercase tracking-widest">{LEVEL_NAMES[level]}</div>
            </div>
          </div>
          <div className="text-right">
            <span className="text-xl text-green-400 font-mono font-bold drop-shadow-[0_0_5px_rgba(74,222,128,0.5)]">Lv.{level}</span>
          </div>
        </div>

        {/* 🚀 UI优化2：经典的 RPG 宽体好感度进度条 */}
        <div className="relative w-full h-4 bg-slate-900 rounded-full border border-slate-700 overflow-hidden shadow-inner">
          <div
            className="absolute top-0 left-0 h-full bg-gradient-to-r from-green-700 to-green-400 transition-all duration-500"
            style={{ width: `${progressPercent}%` }}
          />
          {/* 进度条内层文字 */}
          <div className="absolute inset-0 flex items-center justify-center text-[10px] font-mono font-bold text-white drop-shadow-md mix-blend-difference">
            EXP: {exp} / {level >= 10 ? 'MAX' : nextThreshold}
          </div>
        </div>
      </div>

      {/* 消息流区域 */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4 custom-scrollbar">
        {chatHistory.length === 0 && (
          <div className="flex flex-col items-center justify-center h-full text-green-600/30 space-y-2">
            <span className="text-4xl grayscale opacity-50">🛸</span>
            <span className="text-sm font-mono">SIGNAL ESTABLISHED...</span>
          </div>
        )}
        
        {chatHistory.map((msg, idx) => (
          <div key={msg.id || idx} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
            {/* 🚀 UI优化3：气泡样式重调，增加圆角和呼吸感 */}
            <div className={`max-w-[85%] px-4 py-2.5 text-sm leading-relaxed shadow-sm ${
              msg.role === 'user'
                ? 'bg-green-900/40 text-green-50 rounded-2xl rounded-br-sm border border-green-500/30'
                : 'bg-slate-800/80 text-green-300 rounded-2xl rounded-bl-sm border border-slate-600 font-mono shadow-md'
            }`}>
              {/* 直接渲染文本，摒弃慢吞吞的 Typewriter */}
              {msg.content}
            </div>
          </div>
        ))}
        
        {/* 输入状态气泡 */}
        {isLoading && (
          <div className="flex justify-start animate-fade-in">
            <div className="bg-slate-800/80 border border-slate-600 px-4 py-2.5 rounded-2xl rounded-bl-sm shadow-md flex items-center gap-1.5">
              <div className="w-1.5 h-1.5 bg-green-500 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
              <div className="w-1.5 h-1.5 bg-green-500 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
              <div className="w-1.5 h-1.5 bg-green-500 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
            </div>
          </div>
        )}
        <div ref={messagesEndRef} className="h-4" />
      </div>

      {/* 输入区域 */}
      <form onSubmit={(e) => { e.preventDefault(); handleSend(); }} className="p-3 border-t border-green-500/30 bg-black">
        <div className="flex gap-3">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            disabled={isLoading}
            placeholder="发送信号给 Zog..."
            className="flex-1 bg-slate-900 border border-slate-700 rounded-lg px-4 py-3 text-sm text-green-400 placeholder:text-slate-600 focus:border-green-500 focus:outline-none focus:ring-1 focus:ring-green-500/50 font-mono transition-all"
          />
          <button
            type="submit"
            disabled={!input.trim() || isLoading}
            className="px-6 py-3 bg-green-700 hover:bg-green-600 disabled:bg-slate-800 disabled:text-slate-500 text-white text-sm font-bold rounded-lg transition-colors tracking-widest"
          >
            SEND
          </button>
        </div>
      </form>
    </div>
  );
}