import { useEffect, useRef, useState, useCallback } from 'react';
import { useBattleStore } from '../battleSlice';
import { useGameStore } from '../../../stores';
import { useModelConfigStore } from '../../settings/modelConfigSlice';
import { fetchTurnData } from '../../../core/game-loop/battleEngine';
import { StarRadio } from '../../../components/ui/StarRadio';
import { llmClient } from '../../../core/llm/client';
import { IntentClarification } from './IntentClarification';
import { PeriodicBriefingCard } from './PeriodicBriefingCard';
import { LogEntry, AnimationStyles } from './LogEntry';
import { EntityCard } from './EntityCard';
import { TacticalBar } from './TacticalBar';
import type { BattleLog } from '../types';
import { GAME_CONFIG, KEYBOARD_LEVEL_CONFIG } from '../../../core/constants';
import { useIdleIncome } from '../../../hooks/useIdleIncome';

// =============================================================================
// 4. 主界面 (逻辑保持最简，只负责推数据)
// =============================================================================
export function BattleScreen() {
  // Use individual selectors to avoid infinite re-render loops
  const battleStatus = useBattleStore((state) => state.battleStatus);
  const entities = useBattleStore((state) => state.entities);

  const logs = useBattleStore((state) => state.logs);
  const currentSpeakerId = useBattleStore((state) => state.currentSpeakerId);
  const roundCount = useBattleStore((state) => state.roundCount);
  const peaceRoundCount = useBattleStore((state) => state.peaceRoundCount);
  const isGenerating = useBattleStore((state) => state.isGenerating);
  const isPaused = useBattleStore((state) => state.battleStatus === 'PAUSED');
  const togglePause = useBattleStore((state) => state.togglePause);
  const applyTurnResult = useBattleStore((state) => state.applyTurnResult);
  const isClarifying = useBattleStore((state) => state.isClarifying);
  const setAnalyzingGodCommand = useBattleStore((state) => state.setAnalyzingGodCommand);
  const setTempAnalysisLogId = useBattleStore((state) => state.setTempAnalysisLogId);
  const setBattleStatus = useBattleStore((state) => state.setBattleStatus);

  // Action Queue Selectors (v4.0)
  const actionQueue = useBattleStore((state) => state.actionQueue);
  const playMode = useBattleStore((state) => state.playMode);
  const isFetchingLLM = useBattleStore((state) => state.isFetchingLLM);
  const isWaitingForClick = useBattleStore((state) => state.isWaitingForClick);
  const enqueueActions = useBattleStore((state) => state.enqueueActions);
  const dequeueAction = useBattleStore((state) => state.dequeueAction);
  const setIsFetchingLLM = useBattleStore((state) => state.setIsFetchingLLM);
  const setIsWaitingForClick = useBattleStore((state) => state.setIsWaitingForClick);

  // Periodic briefings (战中战报)
  const periodicBriefings = useBattleStore((state) => state.periodicBriefings || []);
  const isGeneratingBriefing = useBattleStore((state) => state.isGeneratingBriefing);

  // Economy selectors
  const gold = useGameStore((state) => state.gold);
  const keyboardLevel = useGameStore((state) => state.keyboardLevel);
  const getUpgradeCost = useGameStore((state) => state.getUpgradeCost);
  const inventory = useGameStore((state) => state.inventory);
  const consumeItem = useGameStore((state) => state.consumeItem);

  // 挂机收益 Hook
  const { incomePerMinute, isActive } = useIdleIncome();

  // Handle item usage in battle
  const handleUseItem = useCallback((itemId: string, targetId: string) => {
    // Find the target entity
    const target = entities.find(e => e.id === targetId);
    if (!target) {
      console.warn('Target not found:', targetId);
      return;
    }

    // Get item details
    const { SHOP_ITEMS } = require('../../../core/constants');
    const item = SHOP_ITEMS[itemId];
    if (!item) {
      console.warn('Item not found:', itemId);
      return;
    }

    // Check if we have the item
    const qty = inventory[itemId] || 0;
    if (qty <= 0) {
      console.warn('No items left:', itemId);
      return;
    }

    // Apply item effect - heal target
    if (item.healAmount) {
      // We'll need to add a way to modify entity HP through battle store
      // For now, log the usage
      console.log(`Using ${item.name} on ${target.name}, healing ${item.healAmount} HP`);
    }

    // Consume item from inventory
    consumeItem(itemId);

    // Add battle log
    const addLog = useBattleStore.getState().addLog;
    if (addLog) {
      addLog({
        speaker: 'SYSTEM',
        content: `🎒 使用 ${item.name} 对 ${target.name}`,
        type: 'SYSTEM',
      });
    }
  }, [entities, inventory, consumeItem]);

  const aliveEntities = entities.filter(e => e.hp > 0);
  const isGameOver = entities.length > 1 && aliveEntities.length <= 1;
  const logsEndRef = useRef<HTMLDivElement>(null);
  const lastLogRef = useRef<BattleLog | null>(null);
  const [godPrompt, setGodPrompt] = useState('');

  // 自动滚动
  useEffect(() => {
    logsEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [logs]);

  // 记录上一条日志引用
  useEffect(() => {
    if (logs.length > 0) lastLogRef.current = logs[logs.length - 1];
  }, [logs]);

  // =============================================================================
  // Strict Sequential Loop - 严格串行循环
  // 核心逻辑：fetch -> apply -> wait -> repeat
  // =============================================================================

  // 辅助函数：检查 LLM 是否就绪
  const ensureLLMReady = useCallback((): boolean => {
    const config = useModelConfigStore.getState().config;
    if (!config || !config.apiKey) {
      useBattleStore.getState().addLog({
        content: '⚠️ 未配置 API Key，请先在右上角【模型设置】中配置您的 API Key！',
        type: 'SYSTEM',
        speaker: 'SYSTEM',
      });
      return false;
    }
    return true;
  }, []);
  // =============================================================================
  // CONSUMER: Action Queue Processor
  // =============================================================================
  const [isConsuming, setIsConsuming] = useState(false);

  useEffect(() => {
    const state = useBattleStore.getState();
    if (state.battleStatus === 'PAUSED' || state.battleStatus === 'GOD_INTERVENTION_PENDING') {
      return;
    }

    if (actionQueue.length === 0) return;
    if (isConsuming) return;

    const consumeNext = async () => {
      setIsConsuming(true);
      const action = actionQueue[0];

      // 1. 检查当前发言者是否还活着（防止身份夺舍 Bug）
      if (action.type === 'CHAR_SPEECH') {
        const currentEntity = state.entities.find(e => e.id === state.currentSpeakerId);
        if (!currentEntity || !currentEntity.isAlive) {
          console.log('[Consumer] Current speaker is dead, advancing turn...');
          state.nextTurn();
          dequeueAction();
          setIsConsuming(false);
          return;
        }
      }

      console.log('[Consumer] Applying result...');
      applyTurnResult(action.data);

      // 计算等待时间
      const currentLogs = useBattleStore.getState().logs;
      const recentLogs = currentLogs.slice(-10);
      const totalTextLength = recentLogs.reduce((sum: number, l: any) => sum + (l.content?.length || 0), 0) || (action.data.dialogue?.length || 0);

      // 强制封顶阅读时间，解决发呆卡死问题！(最多等 8 秒)
      const calculatedWaitTime = Math.max(2500, 1000 + totalTextLength * 60);
      const finalWaitTime = Math.min(calculatedWaitTime, 8000);
      console.log(`[Consumer] Reading time: ${finalWaitTime}ms (Calculated: ${calculatedWaitTime}ms, Chars: ${totalTextLength})`);

      // 获取当前模式，根据模式分支处理
      const currentPlayMode = useBattleStore.getState().playMode;

      if (currentPlayMode === 'AUTO') {
        // 自动模式：算时间 -> 睡觉 -> 睡醒后出队
        await new Promise(r => setTimeout(r, finalWaitTime));

        const currentQueue = useBattleStore.getState().actionQueue;
        if (currentQueue.length > 0 && currentQueue[0].id === action.id) {
          dequeueAction();
        } else {
          console.log('[Consumer] 睡眠期间队列已改变，放弃出队操作');
        }
        setIsConsuming(false);
      } else {
        // 手动模式：不准睡觉！立刻出队，并上锁等待玩家点击！
        const currentQueue = useBattleStore.getState().actionQueue;
        if (currentQueue.length > 0 && currentQueue[0].id === action.id) {
          dequeueAction();
        }
        setIsConsuming(false);
        useBattleStore.getState().setIsWaitingForClick(true); // 屏幕定格，等待玩家点击
      }
    };

    consumeNext();

  }, [actionQueue, isConsuming, playMode, applyTurnResult, setBattleStatus, dequeueAction, setIsWaitingForClick]);

  // =============================================================================
  // PRODUCER: LLM Fetcher
  // =============================================================================
  useEffect(() => {
    const state = useBattleStore.getState();
    if (state.phase !== 'FIGHTING') return;
    if (state.battleStatus === 'PAUSED' || state.battleStatus === 'GOD_INTERVENTION_PENDING') {
      return;
    }

    // 终局刹车！如果在回合开始前，发现活着的实体只剩 1 个（或全灭），立刻停止循环！
    const aliveEntities = state.entities.filter(e => e.hp > 0);
    if (state.roundCount > 0 && aliveEntities.length <= 1) {
      console.log('🏁 [BattleScreen] 战斗已决出胜负，进入终局缓冲阶段！');
      useBattleStore.setState({ battleStatus: 'PAUSED' });
      return;
    }

    if (actionQueue.length === 0 && !isFetchingLLM && state.battleStatus === 'COMBAT_RUNNING' && !state.isWaitingForClick) {
      if (!ensureLLMReady()) return;

      const produceData = async () => {
        setIsFetchingLLM(true);
        setBattleStatus('AWAITING_LLM');

        try {
          console.log('[Producer] Fetching turn...');
          const data = await fetchTurnData();

          // 获取数据后，必须再检查一遍是否被暂停或被干预
          const currentState = useBattleStore.getState();
          if (currentState.battleStatus === 'PAUSED' || currentState.battleStatus === 'GOD_INTERVENTION_PENDING') {
            console.log('[Producer] God command or Pause intervened during fetch, discarding result.');
            setIsFetchingLLM(false);
            return;
          }

          setBattleStatus('COMBAT_RUNNING');
          enqueueActions([{ id: crypto.randomUUID(), type: 'CHAR_SPEECH', data }]);
        } catch (error) {
          console.error('[Producer] Error:', error);
          setBattleStatus('COMBAT_RUNNING');
          // Retry logic: we just release the lock and it will re-trigger
          setTimeout(() => setIsFetchingLLM(false), 2000);
          return;
        }

        setIsFetchingLLM(false);
      };

      produceData();
    }
  }, [actionQueue.length, isFetchingLLM, ensureLLMReady, enqueueActions, setBattleStatus, setIsFetchingLLM, isWaitingForClick, setIsWaitingForClick, battleStatus]);

  // Handlers

  // Intent clarification handler - Gatekeeper Pattern
  const handleGodPromptSubmit = useCallback(async (e: React.FormEvent) => {
    e.preventDefault();
    const input = godPrompt.trim();
    if (!input) return;

    // ===== Step 7.0: 经济系统预扣款逻辑 =====
    const inputTrimmed = input.trim();
    const keyboardConfig = useGameStore.getState().getKeyboardConfig();

    // 顺序1：字数上限检查（绝对不能先扣钱！）
    if (inputTrimmed.length > keyboardConfig.maxChars) {
      alert(`破旧键盘无法输入更多字符！请升级键盘（当前上限 ${keyboardConfig.maxChars} 字）`);
      return;
    }

    // 顺序2：计算费用 + 预扣款
    const estimatedCost = inputTrimmed.length * GAME_CONFIG.GOD_COMMAND_COST_PER_CHAR;
    if (!useGameStore.getState().spendGold(estimatedCost)) {
      alert(`金币不足以支付网费！需要 ${estimatedCost}G，当前仅 ${useGameStore.getState().gold}G`);
      return;
    }

    // 顺序3：已预扣款，继续后续逻辑
    // ==========================================

    // 1. 保存当前状态并切换到干预模式（不调用 pauseBattle，避免状态丢失）
    const currentStatus = useBattleStore.getState().battleStatus;
    useBattleStore.setState((state: any) => ({
      previousBattleStatus: currentStatus === 'GOD_INTERVENTION_PENDING'
        ? state.previousBattleStatus
        : currentStatus,
      battleStatus: 'GOD_INTERVENTION_PENDING' as const,
    }));
    setGodPrompt('');

    // 2. 先打印"试图执行指令"日志，再调用预审
    setAnalyzingGodCommand(true);

    // 【铡刀机制】：立刻清空消费队列，释放 LLM 锁
    useBattleStore.getState().clearQueue();
    useBattleStore.getState().setIsFetchingLLM(false);

    const tempLogId = crypto.randomUUID();
    setTempAnalysisLogId(tempLogId);
    const { addLog: addPreLog } = useBattleStore.getState();
    addPreLog({
      type: 'SYSTEM',
      content: `正在上传指令: "${inputTrimmed}"...`,
    });

    // await new Promise(resolve => setTimeout(resolve, 1500));
    const { addGodCommand, startClarification, entities, roundCount, addLog, resumeBattle, availableScenarios, selectedScenarioId, worldContext } = useBattleStore.getState();

    // Get current scenario
    const currentScenario = selectedScenarioId
      ? availableScenarios.find(s => s.id === selectedScenarioId)
      : undefined;

    // 3. 打印"试图执行指令"日志
    addLog({
      type: 'SYSTEM',
      speaker: 'SYSTEM',
      content: `试图执行指令: "${inputTrimmed}"`,
    });

    // 4. 请求 Clarifier 判定（不直接入队！）
    try {
      const clarificationContext = {
        roundCount,
        entities: entities.filter(e => e.isAlive).map(e => {
          const hpPercent = (e.hp / e.maxHp) * 100;
          let status = 'healthy';
          if (hpPercent <= 0) status = 'dead';
          else if (hpPercent < 30) status = 'critical';
          else if (hpPercent < 60) status = 'injured';

          return {
            id: e.id,
            name: e.name,
            hp: e.hp,
            maxHp: e.maxHp,
            atk: e.atk,
            status,
          };
        }),
        scenario: currentScenario ? {
          name: currentScenario.name,
          description: currentScenario.description,
          rules_prompt: currentScenario.rules_prompt,
        } : undefined,
        recentLogs: logs.slice(-5).map(l => ({
          speaker: l.speaker || '',
          content: l.content,
          type: l.type,
        })),
        worldContext,
      };

      const result = await llmClient.clarifyIntent(input, clarificationContext);

      // ===== 预审健壮性兜底 =====
      console.log('🤖 [预审大法官返回原始结果]:', result);

      // 5. 核心判断：如果被拒绝，扣除10G手续费，剩余返还！
      // ===== v3.0: 使用新的 status 字段 =====
      if (result.status === 'REJECT') {
        // ===== 资本法则：每次驳回扣除10G手续费 =====
        const handlingFee = 10;
        const refundAmount = Math.max(0, estimatedCost - handlingFee);

        // 返还剩余金额
        if (refundAmount > 0) {
          useGameStore.getState().addGold(refundAmount);
        }

        // 显示拦截日志
        addLog({
          type: 'SYSTEM',
          speaker: 'SYSTEM',
          content: `指令被拦截：${result.reject_reason || '越权指令已被拦截'}。扣除手续费 ${handlingFee}G，返还 ${refundAmount}G。`,
        });

        // Optimistic UI cleanup: 清除临时日志
        const { logs: currentLogs } = useBattleStore.getState();
        const filteredLogs = currentLogs.filter(l => l.id !== tempLogId);
        useBattleStore.setState({ logs: filteredLogs });
        setAnalyzingGodCommand(false);
        setTempAnalysisLogId(null);

        // 读取记忆体，恢复到之前的状态
        const prevStatus = useBattleStore.getState().previousBattleStatus;
        if (prevStatus === 'PAUSED') {
          // 如果之前是玩家手动暂停的，保持暂停状态
          setBattleStatus('PAUSED');
          console.log('[GodCommand] REJECT后恢复为手动暂停状态');
        } else {
          // 如果之前是正常运行的，继续游戏
          setBattleStatus('COMBAT_RUNNING');
        }
        return; // 彻底终止，绝不入队！
      }

      // 6. 【关键修复】先检查是否需要追问，再决定是否入队！
      // ===== v3.0: 检查是否需要追问 =====
      const clarifyType = result.clarify_type;
      const needsTargetClarification = result.status === 'CLARIFY' && clarifyType === 'TARGET';
      const needsDurationClarification = result.status === 'CLARIFY' && clarifyType === 'DURATION';
      const needsIntensityClarification = result.status === 'CLARIFY' && clarifyType === 'INTENSITY';
      // Legacy support: 如果有 questions 数组，也走追问流程
      const needsLegacyClarification = (result as any).questions && (result as any).questions.length > 0;

      // 如果需要追问，先不入队！直接唤起追问 UI
      if (needsTargetClarification || needsDurationClarification || needsIntensityClarification || needsLegacyClarification) {
        console.log('[PreJudge] 拦截成功，需要追问，等待玩家补充选项...');

        // Optimistic UI cleanup: 清除临时日志 + 添加时间线分隔
        const { logs: currentLogs } = useBattleStore.getState();
        const filteredLogs = currentLogs.filter(l => l.id !== tempLogId);
        filteredLogs.push({
          id: crypto.randomUUID(),
          timestamp: Date.now(),
          type: 'TIMELINE_DIVIDER',
          content: '',
        });
        useBattleStore.setState({ logs: filteredLogs });
        setAnalyzingGodCommand(false);
        setTempAnalysisLogId(null);

        // 延迟显示弹窗，让日志先渲染
        setTimeout(() => {
          if (needsTargetClarification) {
            // 先把指令加入队列（但不标记为 CONFIRMED）
            addGodCommand(input);
            const { godCommandQueue } = useBattleStore.getState();
            const newCommand = godCommandQueue[godCommandQueue.length - 1];
            startClarification(newCommand.id, 'TARGET', undefined);
          } else if (needsDurationClarification) {
            addGodCommand(input);
            const { godCommandQueue } = useBattleStore.getState();
            const newCommand = godCommandQueue[godCommandQueue.length - 1];
            startClarification(newCommand.id, 'DURATION', undefined);
          } else if (needsIntensityClarification) {
            addGodCommand(input);
            const { godCommandQueue } = useBattleStore.getState();
            const newCommand = godCommandQueue[godCommandQueue.length - 1];
            startClarification(newCommand.id, 'INTENSITY', undefined);
          } else {
            // Legacy: 使用 LLM 生成的 questions
            addGodCommand(input);
            const { godCommandQueue } = useBattleStore.getState();
            const newCommand = godCommandQueue[godCommandQueue.length - 1];
            startClarification(newCommand.id, undefined, (result as any).questions);
          }
        }, 100);

        // ⚠️ 绝对阻断！等待玩家做完选择后再处理
        return;
      }

      // 7. 只有当 status === 'VALID' 且 needsClarification === false 时，才能入队！
      // ===== 费用已在提交时预扣，此处只需记录日志 =====
      addLog({
        type: 'SYSTEM',
        content: `指令生效，扣除网费 ${estimatedCost}G`,
      });
      addGodCommand(input);
      const { godCommandQueue: updatedQueue } = useBattleStore.getState();
      const newCommand = updatedQueue[updatedQueue.length - 1];

      // 无需追问，直接确认并执行
      // Optimistic UI cleanup: 清除临时日志 + 添加时间线分隔
      const { logs: afterLogs } = useBattleStore.getState();
      const filteredAfterLogs = afterLogs.filter(l => l.id !== tempLogId);
      // 添加时间线分隔（使用专门的 log type）
      filteredAfterLogs.push({
        id: crypto.randomUUID(),
        timestamp: Date.now(),
        type: 'TIMELINE_DIVIDER',
        content: '',
      });
      useBattleStore.setState({ logs: filteredAfterLogs });
      setAnalyzingGodCommand(false);
      setTempAnalysisLogId(null);

      const queueAfterAdd = useBattleStore.getState().godCommandQueue;
      const cmdIndex = queueAfterAdd.findIndex(c => c.id === newCommand.id);
      if (cmdIndex !== -1) {
        const queue = [...queueAfterAdd];
        // v3.0: 不再使用 confirmed_action，直接用 flavor_text
        queue[cmdIndex] = {
          ...queue[cmdIndex],
          status: 'CONFIRMED',
          structured_params: { action_type: 'environment', flavor_text: input },
          trigger_round: roundCount,
        };
        useBattleStore.setState({ godCommandQueue: queue });
      }
      // 读取记忆体，恢复到之前的状态
      const prevStatus = useBattleStore.getState().previousBattleStatus;
      if (prevStatus === 'PAUSED') {
        // 如果之前是玩家手动暂停的，保持暂停状态
        setBattleStatus('PAUSED');
        console.log('[GodCommand] PASS后恢复为手动暂停状态');
      } else {
        // 如果之前是正常运行的，唤醒游戏
        resumeBattle();
        setBattleStatus('COMBAT_RUNNING');
        // 🚨 关键：重置 isWaitingForClick，让 Producer 恢复拉取！
        useBattleStore.getState().setIsWaitingForClick(false);
      }
    } catch (error) {
      console.error('Intent clarification failed:', error);
      // 错误处理：入队并标记为确认，交给后续处理

      // Optimistic UI cleanup: 清除临时日志
      const { logs: currentLogs } = useBattleStore.getState();
      const filteredLogs = currentLogs.filter(l => l.id !== tempLogId);
      useBattleStore.setState({ logs: filteredLogs });
      setAnalyzingGodCommand(false);
      setTempAnalysisLogId(null);

      addGodCommand(input);
      const queueAfterAdd = useBattleStore.getState().godCommandQueue;
      const newCommand = queueAfterAdd[queueAfterAdd.length - 1];
      const cmdIndex = queueAfterAdd.findIndex(c => c.id === newCommand.id);
      if (cmdIndex !== -1) {
        const queue = [...queueAfterAdd];
        queue[cmdIndex] = {
          ...queue[cmdIndex],
          status: 'CONFIRMED',
          structured_params: { action_type: 'unknown', flavor_text: input },
          trigger_round: roundCount,
        };
        useBattleStore.setState({ godCommandQueue: queue });
      }
      // 读取记忆体，恢复到之前的状态
      const prevStatus = useBattleStore.getState().previousBattleStatus;
      if (prevStatus === 'PAUSED') {
        // 如果之前是玩家手动暂停的，保持暂停状态
        setBattleStatus('PAUSED');
        console.log('[GodCommand] 错误处理后恢复为手动暂停状态');
      } else {
        // 如果之前是正常运行的，唤醒游戏
        resumeBattle();
        setBattleStatus('COMBAT_RUNNING');
        // 🚨 关键：重置 isWaitingForClick，让 Producer 恢复拉取！
        useBattleStore.getState().setIsWaitingForClick(false);
      }
    }
  }, [godPrompt]);

  // No longer need to check if phase !== 'FIGHTING' as ArenaView handles this.

  return (
    <div className="flex flex-col h-full bg-[#0a0a0a] text-slate-300 font-sans relative overflow-hidden">
      <AnimationStyles />

      {/* Intent Clarification Modal - key forces remount when clarification starts */}
      <IntentClarification key={isClarifying ? 'clarifying' : 'idle'} />

      {/* 背景网格线 */}
      <div className="absolute inset-0 pointer-events-none opacity-5" style={{ backgroundImage: 'linear-gradient(#333 1px, transparent 1px), linear-gradient(90deg, #333 1px, transparent 1px)', backgroundSize: '40px 40px' }} />

      {/* 赛博朋克风时停滤镜 - 改造为边框警告动画 */}
      {/* 严格限制只有在"未结束"且"暂停"时，才显示时停效果 */}
      {isPaused && !isGameOver && (
        <div className="absolute inset-0 z-40 pointer-events-none transition-all duration-300">
          {/* 黄色边框警告动画 */}
          <div className="absolute inset-0 border-4 border-yellow-500/50 animate-pulse" />
          {/* 顶部 PAUSED 标签 */}
          <div className="absolute top-4 left-1/2 -translate-x-1/2 bg-yellow-500/20 border border-yellow-500/50 px-6 py-2 rounded-full">
            <span className="text-yellow-400 font-bold text-lg tracking-widest">⏸ PAUSED</span>
          </div>
        </div>
      )}
      {/* Header */}
      {/* Header */}
      <header className="flex justify-between items-center px-6 py-3 border-b border-slate-800 bg-black/80 backdrop-blur z-50 relative">          <div className="flex items-center gap-4">
        <h1 className="text-xl font-bold text-white tracking-tight">ALIVE <span className="text-cyan">ARENA</span></h1>
        <div className="px-2 py-0.5 text-xs bg-slate-800 rounded text-slate-400">ROUND {roundCount}</div>
        {/* 战斗状态指示器 */}
        <div className="px-2 py-0.5 text-xs rounded bg-slate-800">
          {battleStatus === 'COMBAT_RUNNING' && <span className="text-green-400">▶ 运行中</span>}
          {battleStatus === 'AWAITING_LLM' && <span className="text-cyan animate-pulse">⏳ 等待响应</span>}
          {battleStatus === 'GOD_INTERVENTION_PENDING' && <span className="text-yellow-400">⏸ 干预中</span>}
          {battleStatus === 'IDLE' && <span className="text-slate-500">■ 空闲</span>}
        </div>
        {/* 和平回合警告 */}
        {peaceRoundCount >= 1 && (
          <div className="px-2 py-0.5 text-xs rounded bg-red-900/50 border border-red-700 animate-pulse">
            ⚠️ 和平 {peaceRoundCount}/1
          </div>
        )}
        {isPaused && <span className="text-yellow-500 text-xs font-bold animate-pulse">⏸ PAUSED</span>}
        {isGenerating && !isPaused && <span className="text-cyan text-xs font-bold animate-pulse">📡 RECEIVING DATA...</span>}
      </div>
        {/* 金币显示 */}
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2 px-3 py-1 bg-yellow-900/30 border border-yellow-700/50 rounded">
            <span className="text-yellow-400 text-sm">💰</span>
            <span className="text-yellow-400 font-bold text-sm">{gold.toFixed(1)} G</span>
          </div>
          {isActive && (
            <div className="flex items-center gap-1 text-cyan text-xs">
              <span>📈</span>
              <span>{incomePerMinute.toFixed(1)} G/分</span>
            </div>
          )}
          {/* 开发者专属外挂按钮 */}
          <button
            onClick={() => useGameStore.getState().addGold(10000)}
            className="ml-2 px-2 py-1 bg-red-900/80 text-red-300 text-xs font-bold rounded border border-red-500 hover:bg-red-700 animate-pulse"
          >
            [DEV] +10000G
          </button>
          <button
            onClick={() => useBattleStore.getState().setPlayMode(playMode === 'AUTO' ? 'MANUAL' : 'AUTO')}
            className={`px-4 py-1 text-xs font-bold border transition-colors ${playMode === 'MANUAL' ? 'border-orange-600 text-orange-500 hover:bg-orange-900/20' : 'border-slate-600 text-slate-400 hover:bg-slate-800'}`}
          >
            {playMode === 'MANUAL' ? '🤖 AUTO' : '🖐 MANUAL'}
          </button>
          <button
            onClick={togglePause}
            className={`px-4 py-1 text-xs font-bold border transition-colors ${isPaused ? 'border-green-600 text-green-500 hover:bg-green-900/20' : 'border-slate-600 text-slate-400 hover:bg-slate-800'}`}
          >
            {isPaused ? 'RESUME' : 'PAUSE'}
          </button>
        </div>
      </header>

      <div className="flex-1 flex overflow-hidden relative z-0">

        {/* 1. 左侧边栏：角色列表 (保持不变) */}
        <aside className="w-64 p-4 border-r border-slate-800 bg-black/40 overflow-y-auto space-y-3">
          {entities.map(e => <EntityCard key={e.id} entity={e} isCurrentSpeaker={e.id === currentSpeakerId} />)}
        </aside>

        {/* 2. 中间主舞台：对话日志区 (去掉了战报的代码，纯净滚动) (点击推进手动回合) */}
        <main
          className="flex-1 p-0 overflow-y-auto relative scroll-smooth cursor-pointer"
          onClick={() => {
            const state = useBattleStore.getState();
            // 只有在手动模式，且没有被物理暂停，且正在等待点击时，才解除锁！
            if (state.playMode === 'MANUAL' && state.battleStatus === 'COMBAT_RUNNING' && state.isWaitingForClick) {
              state.setIsWaitingForClick(false); // 锁一解开，上面的 Producer 就会瞬间启动去拉数据！
            }
          }}
        >
          {/* Action Queue Waiting Indicator */}
          {playMode === 'MANUAL' && battleStatus === 'COMBAT_RUNNING' && isWaitingForClick && (
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-50 animate-pulse pointer-events-none text-orange-500 font-bold text-lg bg-black/60 px-6 py-2 rounded-full border border-orange-500/50">
              🖐 点击屏幕继续...
            </div>
          )}
          <div className="max-w-3xl mx-auto py-8 px-6">
            {logs.map((log, i) => (
              <LogEntry key={log.id} log={log} isLast={i === logs.length - 1} />
            ))}
            {/* Loading UI */}
            {isFetchingLLM && (
              <div className="flex items-center gap-3 p-4 opacity-70 animate-pulse">
                <span className="text-2xl">💭</span>
                <div className="bg-slate-800 rounded-lg p-3 border border-slate-700">
                  <span className="text-slate-400 text-sm italic">命运的齿轮正在转动... (AI 思考中)</span>
                </div>
              </div>
            )}
            <div ref={logsEndRef} className="h-24" />
          </div>
        </main>

        {/* 3. 终极右侧边栏：战报流 (上部独立滚动) + Zog 导播台 (底部固定) */}
        <aside className="w-80 border-l border-slate-800 bg-black/60 flex flex-col z-10">

          {/* 上半部分：战报新闻流 (占据所有剩余空间，并且内部可以自由上下滑动) */}
          <div className="flex-1 p-4 overflow-y-auto flex flex-col gap-4">
            {/* 生成中动画 */}
            {isGeneratingBriefing && (
              <div className="p-3 border border-yellow-500/30 bg-yellow-900/20 backdrop-blur-md rounded-lg shadow-lg animate-pulse">
                <span className="text-xs text-yellow-500 font-bold flex items-center gap-2">
                  <span className="animate-spin">📡</span> 星际记者紧急赶稿中...
                </span>
              </div>
            )}

            {/* 战报列表：倒序排列，无数量限制，多了就滚动 */}
            {[...periodicBriefings].reverse().map((briefing) => (
              <div key={briefing.id} className="shadow-[0_0_15px_rgba(0,0,0,0.3)] animate-entry shrink-0">
                <PeriodicBriefingCard briefing={briefing} />
              </div>
            ))}
          </div>

          {/* 下半部分：预留区 ZOG'S DESK (永远固定在屏幕右下角) */}
          <div className="p-4 border-t border-slate-800 bg-black/80 shadow-[0_-10px_30px_rgba(0,0,0,0.5)] z-20">
            <div className="border border-dashed border-cyan/30 rounded-lg p-6 flex flex-col items-center justify-center text-cyan/50 bg-cyan/5 transition-colors hover:bg-cyan/10 hover:border-cyan/50 cursor-pointer">
              <span className="text-3xl mb-2 grayscale">👽</span>
              <span className="text-sm font-bold tracking-widest">ZOG'S DESK</span>
              <span className="text-xs mt-1">(老板即将入场)</span>
            </div>
          </div>

        </aside>
        <StarRadio visible={isGenerating} />
      </div>

      {/* Footer */}
      <footer className="p-4 border-t border-slate-800 bg-black/80 z-10 relative pb-20">
        {/* Tactical Bar - Inside footer, above input */}
        <div className="max-w-4xl mx-auto mb-3">
          <TacticalBar
            inventory={inventory}
            onUseItem={handleUseItem}
            disabled={battleStatus !== 'COMBAT_RUNNING'}
            targets={entities.map(e => ({ id: e.id, name: e.name, hp: e.hp, maxHp: e.maxHp }))}
          />
        </div>

        {isGameOver ? (
          <div className="max-w-3xl mx-auto flex">
            <button
              onClick={() => {
                // 🚨 修改 3：玩家欣赏完满地狼藉后，点击按钮，干净利落地切走！
                useBattleStore.getState().startSettlement();
              }}
              className="w-full py-4 bg-red-900/80 hover:bg-red-600 text-white font-bold tracking-[0.5em] text-xl rounded border border-red-500 shadow-[0_0_20px_rgba(220,38,38,0.3)] transition-all animate-pulse"
            >
              BATTLE OVER - 点击查看终局简报
            </button>
          </div>
        ) : (
          <>
            {/* 键盘状态栏 */}
            <div className="max-w-3xl mx-auto mb-2 flex items-center justify-between text-xs">
              <div className="flex items-center gap-4 text-slate-400">
                <span className="flex items-center gap-1">
                  <span className="text-cyan">⌨</span>
                  键盘 Lv.{keyboardLevel}
                </span>
                <span>|</span>
                <span>可输入: {godPrompt.length}/{KEYBOARD_LEVEL_CONFIG[keyboardLevel].maxChars} 字</span>
                <span>|</span>
                <span>费率: {GAME_CONFIG.GOD_COMMAND_COST_PER_CHAR}G/字</span>
              </div>
              <button
                onClick={() => {
                  const cost = getUpgradeCost(keyboardLevel);
                  if (keyboardLevel >= GAME_CONFIG.KEYBOARD_MAX_LEVEL) {
                    alert('键盘已满级！');
                    return;
                  }
                  if (gold < cost) {
                    alert(`金币不足！需要 ${cost}G，当前 ${gold.toFixed(1)}G`);
                    return;
                  }
                  if (confirm(`升级键盘需要 ${cost}G，确认升级？`)) {
                    useGameStore.getState().upgradeEquipment('keyboard');
                  }
                }}
                disabled={keyboardLevel >= GAME_CONFIG.KEYBOARD_MAX_LEVEL || gold < getUpgradeCost(keyboardLevel)}
                className="px-2 py-1 rounded border text-xs transition-all disabled:opacity-30 disabled:cursor-not-allowed hover:bg-slate-800 border-slate-600 text-slate-300"
              >
                {keyboardLevel >= GAME_CONFIG.KEYBOARD_MAX_LEVEL ? '已满级' : `🔼 升级 (${getUpgradeCost(keyboardLevel)}G)`}
              </button>
            </div>
            <form onSubmit={handleGodPromptSubmit} className="max-w-3xl mx-auto flex gap-3">
              <input
                type="text"
                value={godPrompt}
                onChange={e => setGodPrompt(e.target.value)}
                disabled={battleStatus === 'GOD_INTERVENTION_PENDING'}
                className="flex-1 bg-slate-900 border border-slate-700 rounded px-4 py-2 text-white focus:border-cyan focus:outline-none placeholder:text-slate-600 disabled:opacity-50"
                placeholder={battleStatus === 'GOD_INTERVENTION_PENDING' ? "处理中..." : "Type a God Command..."}
              />
              <button
                type="submit"
                disabled={!godPrompt.trim() || battleStatus === 'GOD_INTERVENTION_PENDING'}
                className="px-6 py-2 bg-cyan text-black font-bold rounded hover:bg-cyan-400 disabled:opacity-50"
              >
                SEND
              </button>
            </form>
          </>
        )}
      </footer>
    </div>
  );

}