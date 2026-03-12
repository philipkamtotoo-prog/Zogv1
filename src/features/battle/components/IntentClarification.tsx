/**
 * Intent Clarification Component
 * v3.0: Supports TARGET/DURATION/INTENSITY modes with frontend-generated options
 * @module features/battle/components
 */
import { useEffect, useState, useCallback } from 'react';
import { useBattleStore } from '../battleSlice';

interface IntentClarificationProps {
  /** Timeout in seconds */
  timeoutSeconds?: number;
}

export function IntentClarification({ timeoutSeconds = 10 }: IntentClarificationProps) {
  // Use individual selectors to avoid infinite re-render loops
  const isClarifying = useBattleStore((state) => state.isClarifying);
  const currentClarification = useBattleStore((state) => state.currentClarification);
  const entities = useBattleStore((state) => state.entities);
  const submitClarificationAnswer = useBattleStore((state) => state.submitClarificationAnswer);
  const nextClarificationQuestion = useBattleStore((state) => state.nextClarificationQuestion);
  const completeClarification = useBattleStore((state) => state.completeClarification);
  const cancelClarification = useBattleStore((state) => state.cancelClarification);
  const selectTargetAndComplete = useBattleStore((state) => state.selectTargetAndComplete);
  const selectDurationAndComplete = useBattleStore((state) => state.selectDurationAndComplete);
  const selectIntensityAndComplete = useBattleStore((state) => state.selectIntensityAndComplete);

  // Always call useState in the same position
  const [timeLeft, setTimeLeft] = useState(timeoutSeconds);

  // Early return AFTER all hooks - critical for React hooks consistency
  if (!isClarifying || !currentClarification) {
    return null;
  }

  // Check if we're in v3.0 simplified mode (clarify_type)
  const clarifyType = currentClarification.clarify_type;
  const isTargetMode = clarifyType === 'TARGET';
  const isDurationMode = clarifyType === 'DURATION';
  const isIntensityMode = clarifyType === 'INTENSITY';

  // Legacy mode support
  const questions = currentClarification.questions || [];
  const currentQuestionIndex = currentClarification.currentQuestionIndex;
  const selectedAnswers = currentClarification.selectedAnswers;
  const currentQuestion = questions[currentQuestionIndex];

  // Legacy missing_info support (for backward compatibility)
  const missingInfo = currentClarification.missing_info;
  const legacyTargetMode = missingInfo === 'TARGET' && !clarifyType;
  const legacyDurationMode = missingInfo === 'DURATION' && !clarifyType;

  // Timer effect - always registered
  useEffect(() => {
    if (timeLeft <= 0) {
      cancelClarification('timeout');
      return;
    }

    const timer = setTimeout(() => {
      setTimeLeft(t => t - 1);
    }, 1000);

    return () => clearTimeout(timer);
  }, [timeLeft, cancelClarification, timeoutSeconds]);

  const handleSelect = useCallback((optionId: string) => {
    if (!currentQuestion) return;
    submitClarificationAnswer(currentQuestion.id, optionId);

    setTimeout(() => {
      if (currentQuestionIndex < questions.length - 1) {
        nextClarificationQuestion();
        setTimeLeft(timeoutSeconds);
      } else {
        completeClarification();
      }
    }, 300);
  }, [currentQuestion, currentQuestionIndex, questions.length, submitClarificationAnswer, nextClarificationQuestion, completeClarification, timeoutSeconds]);

  const handleCancel = useCallback(() => {
    cancelClarification('cancel');
  }, [cancelClarification]);

  // ========== MODE 1: Target Selection (Frontend-generated) ==========
  if (isTargetMode || legacyTargetMode) {
    const aliveEntities = entities.filter(e => e.isAlive);

    return (
      <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-4">
        <div className="max-w-md w-full bg-slate-900 border border-cyan rounded-lg p-6 shadow-2xl">
          {/* Header with timer */}
          <div className="flex justify-between items-center mb-4">
            <span className="text-xs text-slate-400 uppercase tracking-wider">意图澄清</span>
            <span className={`text-xs font-mono ${
              timeLeft <= 3 ? 'text-red-500 animate-pulse' : 'text-slate-400'
            }`}>
              {timeLeft}s
            </span>
          </div>

          {/* Question */}
          <div className="mb-6">
            <h3 className="text-lg text-white font-bold mb-4">
              🎯 请选择目标
            </h3>

            <div className="space-y-3">
              {/* Dynamic entity buttons from store */}
              {aliveEntities.map((entity) => (
                <button
                  key={entity.id}
                  onClick={() => selectTargetAndComplete(entity.id, entity.name)}
                  className="w-full p-4 text-left rounded border border-slate-700 bg-slate-800/50 text-slate-300 hover:border-cyan/50 hover:bg-slate-800 transition-all flex items-center gap-3"
                >
                  <div className="w-10 h-10 rounded-full bg-slate-700 flex items-center justify-center text-lg">
                    {entity.name.charAt(0)}
                  </div>
                  <div>
                    <div className="font-bold text-white">{entity.name}</div>
                    <div className="text-xs text-slate-500">
                      HP: {entity.hp}/{entity.maxHp} | ATK: {entity.atk}
                    </div>
                  </div>
                </button>
              ))}

              {/* Environment/All option */}
              <button
                onClick={() => selectTargetAndComplete('ENVIRONMENT', '全场')}
                className="w-full p-4 text-left rounded border border-purple-500/50 bg-purple-900/20 text-purple-200 hover:border-purple-400 hover:bg-purple-900/40 transition-all"
              >
                <div className="font-bold">🌍 作用于全场</div>
                <div className="text-xs text-purple-400/70 mt-1">
                  该指令将影响所有角色
                </div>
              </button>
            </div>
          </div>

          {/* Footer */}
          <div className="flex justify-end">
            <button
              onClick={handleCancel}
              className="text-xs text-slate-500 hover:text-slate-300 transition-colors"
            >
              取消
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ========== MODE 2: Duration Selection (Frontend-generated) ==========
  if (isDurationMode || legacyDurationMode) {
    const durationOptions: Array<{ value: number | 'permanent'; label: string }> = [
      { value: 1, label: '1 回合' },
      { value: 2, label: '2 回合' },
      { value: 3, label: '3 回合' },
      { value: 'permanent', label: '永久' },
    ];

    return (
      <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-4">
        <div className="max-w-md w-full bg-slate-900 border border-purple-500 rounded-lg p-6 shadow-2xl">
          {/* Header with timer */}
          <div className="flex justify-between items-center mb-4">
            <span className="text-xs text-slate-400 uppercase tracking-wider">意图澄清</span>
            <span className={`text-xs font-mono ${
              timeLeft <= 3 ? 'text-red-500 animate-pulse' : 'text-slate-400'
            }`}>
              {timeLeft}s
            </span>
          </div>

          {/* Question */}
          <div className="mb-6">
            <h3 className="text-lg text-white font-bold mb-4">
              ⏱️ 请选择持续时间
            </h3>

            <div className="space-y-3">
              {durationOptions.map((option) => (
                <button
                  key={option.value}
                  onClick={() => selectDurationAndComplete(option.value, option.label)}
                  className="w-full p-4 text-left rounded border border-purple-500/50 bg-purple-900/20 text-purple-200 hover:border-purple-400 hover:bg-purple-900/40 transition-all"
                >
                  <div className="font-bold text-lg">{option.label}</div>
                  {option.value === 'permanent' && (
                    <div className="text-xs text-purple-400/70 mt-1">
                      效果将持续到战斗结束
                    </div>
                  )}
                </button>
              ))}
            </div>
          </div>

          {/* Footer */}
          <div className="flex justify-end">
            <button
              onClick={handleCancel}
              className="text-xs text-slate-500 hover:text-slate-300 transition-colors"
            >
              取消
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ========== MODE 3: Intensity Selection (Frontend-generated) ==========
  if (isIntensityMode) {
    const intensityOptions = [
      { value: 'low', label: '🌱 轻微', turns: 2, description: '微弱效果，只造成少量干扰' },
      { value: 'medium', label: '🔥 中等', turns: 3, description: '明显效果，产生实质性影响' },
      { value: 'high', label: '💥 强烈', turns: 5, description: '强烈效果，造成重大影响' },
    ];

    return (
      <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-4">
        <div className="max-w-md w-full bg-slate-900 border border-orange-500 rounded-lg p-6 shadow-2xl">
          {/* Header with timer */}
          <div className="flex justify-between items-center mb-4">
            <span className="text-xs text-slate-400 uppercase tracking-wider">意图澄清</span>
            <span className={`text-xs font-mono ${
              timeLeft <= 3 ? 'text-red-500 animate-pulse' : 'text-slate-400'
            }`}>
              {timeLeft}s
            </span>
          </div>

          {/* Question */}
          <div className="mb-6">
            <h3 className="text-lg text-white font-bold mb-4">
              ⚡ 请选择强度
            </h3>

            <div className="space-y-3">
              {intensityOptions.map((option) => (
                <button
                  key={option.value}
                  onClick={() => selectIntensityAndComplete(option.value, option.label, option.turns)}
                  className="w-full p-4 text-left rounded border border-orange-500/50 bg-orange-900/20 text-orange-200 hover:border-orange-400 hover:bg-orange-900/40 transition-all"
                >
                  <div className="font-bold text-lg">{option.label}</div>
                  <div className="text-xs text-orange-400/70 mt-1">
                    {option.description}（持续 {option.turns} 回合）
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Footer */}
          <div className="flex justify-end">
            <button
              onClick={handleCancel}
              className="text-xs text-slate-500 hover:text-slate-300 transition-colors"
            >
              取消
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ========== MODE 4: Legacy LLM-generated Questions ==========
  if (!currentQuestion) {
    return null;
  }

  const progress = questions.length > 0 ? ((currentQuestionIndex) / questions.length) * 100 : 0;

  return (
    <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-4">
      <div className="max-w-md w-full bg-slate-900 border border-cyan rounded-lg p-6 shadow-2xl">
        {/* Progress bar */}
        <div className="h-1 bg-slate-800 rounded mb-4 overflow-hidden">
          <div
            className="h-full bg-cyan transition-all duration-300"
            style={{ width: `${progress}%` }}
          />
        </div>

        {/* Header with timer */}
        <div className="flex justify-between items-center mb-4">
          <span className="text-xs text-slate-400 uppercase tracking-wider">意图澄清</span>
          <span className={`text-xs font-mono ${
            timeLeft <= 3 ? 'text-red-500 animate-pulse' : 'text-slate-400'
          }`}>
            {timeLeft}s
          </span>
        </div>

        {/* Question */}
        <div className="mb-6">
          <h3 className="text-lg text-white font-bold mb-4">
            {currentQuestion.question}
          </h3>

          <div className="space-y-3">
            {currentQuestion.options.map((option) => (
              <button
                key={option.id}
                onClick={() => handleSelect(option.id)}
                className={`w-full p-4 text-left rounded border transition-all ${
                  selectedAnswers[currentQuestion.id] === option.id
                    ? 'border-cyan bg-cyan/10 text-white'
                    : 'border-slate-700 bg-slate-800/50 text-slate-300 hover:border-cyan/50 hover:bg-slate-800'
                }`}
              >
                <span className="font-bold">{option.text}</span>
                {option.description && (
                  <span className="block text-xs text-slate-500 mt-1">
                    {option.description}
                  </span>
                )}
              </button>
            ))}
          </div>
        </div>

        {/* Footer */}
        <div className="flex justify-between items-center">
          <span className="text-xs text-slate-500">
            {currentQuestionIndex + 1} / {questions.length}
          </span>
          <button
            onClick={handleCancel}
            className="text-xs text-slate-500 hover:text-slate-300 transition-colors"
          >
            取消
          </button>
        </div>
      </div>
    </div>
  );
}

export default IntentClarification;
