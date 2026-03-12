/**
 * Model Configuration Modal - Cyberpunk Style
 * BYOK Configuration Interface
 * @module features/settings/components
 */
import { useState, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useModelConfigStore, PROVIDER_MODELS, JUDGE_MODELS } from '../modelConfigSlice';
import { testConnection } from '../../../core/llm/fetchCompletion';
import type { ModelProvider, AIRoleType } from '../../../core/types';

interface ModelConfigModalProps {
  isOpen: boolean;
  onClose: () => void;
  onComplete: () => void;
  /** If true, modal is in fullscreen mode (initial setup) */
  isFullscreen?: boolean;
}

// =============================================================================
// Components
// =============================================================================

/** Provider Option Button */
function ProviderButton({
  provider,
  isSelected,
  onClick,
}: {
  provider: ModelProvider;
  isSelected: boolean;
  onClick: () => void;
}) {
  const labels: Record<ModelProvider, string> = {
    siliconflow: 'SiliconFlow',
    deepseek: 'DeepSeek',
  };

  const icons: Record<ModelProvider, string> = {
    siliconflow: '🔮',
    deepseek: '🧠',
  };

  return (
    <button
      type="button"
      onClick={onClick}
      className={`
        relative px-6 py-4 rounded-lg font-mono text-sm font-bold uppercase tracking-wider
        transition-all duration-300 border
        ${
          isSelected
            ? 'bg-cyan-500/20 border-cyan-400 text-cyan-300 shadow-[0_0_20px_rgba(34,211,238,0.4)]'
            : 'bg-slate-800/50 border-slate-600 text-slate-400 hover:border-slate-500 hover:bg-slate-700/50'
        }
      `}
    >
      <span className="mr-2">{icons[provider]}</span>
      {labels[provider]}
      {isSelected && (
        <motion.span
          className="absolute -top-1 -right-1 w-2 h-2 bg-cyan-400 rounded-full"
          animate={{ scale: [1, 1.5, 1] }}
          transition={{ duration: 1, repeat: Infinity }}
        />
      )}
    </button>
  );
}

/** Model Select Dropdown */
function ModelSelect({
  label,
  value,
  options,
  disabled,
  isJudge,
  onChange,
}: {
  label: string;
  value: string;
  options: string[];
  disabled?: boolean;
  isJudge?: boolean;
  onChange: (value: string) => void;
}) {
  return (
    <div className="space-y-2">
      <label className="block text-xs font-mono text-slate-400 uppercase tracking-widest">
        {isJudge && <span className="mr-1">🔒</span>}
        {label}
      </label>
      <div className="relative">
        <select
          value={value}
          onChange={(e) => onChange(e.target.value)}
          disabled={disabled}
          className={`
            w-full px-4 py-3 bg-slate-800 border rounded-lg font-mono text-sm
            appearance-none cursor-pointer
            transition-all duration-200
            ${
              disabled
                ? 'border-slate-700 text-slate-500 bg-slate-900/50 cursor-not-allowed'
                : 'border-slate-600 text-slate-200 hover:border-cyan-500/50 focus:border-cyan-400 focus:shadow-[0_0_10px_rgba(34,211,238,0.2)]'
            }
          `}
        >
          {options.map((opt) => (
            <option key={opt} value={opt} className="bg-slate-800 text-slate-200">
              {opt}
            </option>
          ))}
        </select>
        {/* Custom dropdown arrow */}
        {!disabled && (
          <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none">
            <svg className="w-4 h-4 text-cyan-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
            </svg>
          </div>
        )}
      </div>
    </div>
  );
}

// =============================================================================
// Main Modal Component
// =============================================================================

export function ModelConfigModal({ isOpen, onClose, onComplete, isFullscreen = false }: ModelConfigModalProps) {
  const {
    config,
    testStatus,
    testError,
    setProvider,
    setApiKey,
    setModel,
    setTestStatus,
  } = useModelConfigStore();

  // Stage B 展开条件：必须 testStatus === 'success' 才展开！
  // 禁止仅凭 apiKey 存在就展开（那是 bug）
  const isConnected = testStatus === 'success';
  const [debounceTimer, setDebounceTimer] = useState<number | null>(null);

  // Handle test connection with debounce
  const handleTestConnection = useCallback(async () => {
    if (debounceTimer) {
      clearTimeout(debounceTimer);
    }

    const timer = window.setTimeout(async () => {
      if (!config.apiKey || config.apiKey.trim().length === 0) {
        setTestStatus('error', '请输入 API Key');
        return;
      }

      setTestStatus('testing');

      try {
        const result = await testConnection();
        if (result) {
          setTestStatus('success');
        }
      } catch (error) {
        const message = error instanceof Error ? error.message : '连接失败';
        setTestStatus('error', message);
      }
    }, 500); // 500ms debounce

    setDebounceTimer(timer);
  }, [config.apiKey, setTestStatus]);

  // Handle provider change
  const handleProviderChange = (provider: ModelProvider) => {
    setProvider(provider);
    setTestStatus('idle');
  };

  // Handle model change (blocked for judge)
  const handleModelChange = (roleType: AIRoleType, model: string) => {
    if (roleType === 'judge') return; // Already blocked in store, but double-check
    setModel(roleType, model);
  };

  // Handle save and start game
  const handleSaveAndStart = () => {
    onComplete();
  };

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      {/* Fullscreen Overlay */}
      <motion.div
        className="fixed inset-0 z-50 flex items-center justify-center"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
      >
        {/* Backdrop */}
        <motion.div
          className="absolute inset-0 bg-black/80 backdrop-blur-md"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          onClick={isFullscreen ? undefined : onClose} // Prevent close on fullscreen
        />

        {/* Modal Panel */}
        <motion.div
          className={`
            relative w-full mx-4 bg-slate-900 border border-cyan-500/30 rounded-2xl
            shadow-[0_0_50px_rgba(34,211,238,0.15),inset_0_1px_0_rgba(255,255,255,0.05)]
            ${isFullscreen ? 'max-w-3xl max-h-[90vh] overflow-auto' : 'max-w-2xl'}
          `}
          initial={{ scale: 0.9, opacity: 0, y: 20 }}
          animate={{ scale: 1, opacity: 1, y: 0 }}
          exit={{ scale: 0.9, opacity: 0, y: 20 }}
          transition={{ type: 'spring', duration: 0.5 }}
        >
          {/* Header */}
          <div className="sticky top-0 z-10 bg-slate-900/90 backdrop-blur-sm px-6 py-4 border-b border-slate-700/50 rounded-t-2xl">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-xl font-bold font-mono text-white tracking-wide">
                  <span className="text-cyan-400">⚡</span> 模型配置
                </h2>
                <p className="text-xs text-slate-500 font-mono mt-1">
                  {isFullscreen ? '首次启动：配置您的 AI 模型' : '调整 AI 模型设置'}
                </p>
              </div>
              {/* Status Indicator */}
              <div className="flex items-center gap-2">
                <div
                  className={`
                    w-2 h-2 rounded-full transition-colors duration-300
                    ${isConnected ? 'bg-green-400 shadow-[0_0_10px_rgba(74,222,128,0.6)]' : 'bg-amber-400'}
                  `}
                />
                <span className="text-xs font-mono text-slate-400">
                  {isConnected ? '已连接' : '未连接'}
                </span>
              </div>
            </div>
          </div>

          {/* Content */}
          <div className="p-6 space-y-8">
            {/* ===== STAGE A: Connection Verification ===== */}
            <section className="space-y-6">
              <div className="flex items-center gap-2">
                <span className="flex items-center justify-center w-6 h-6 rounded-full bg-cyan-500/20 text-cyan-400 text-xs font-bold font-mono">
                  A
                </span>
                <h3 className="text-sm font-mono text-slate-300 uppercase tracking-widest">
                  连接验证
                </h3>
              </div>

              {/* Provider Selection */}
              <div className="grid grid-cols-2 gap-4">
                <ProviderButton
                  provider="siliconflow"
                  isSelected={config.provider === 'siliconflow'}
                  onClick={() => handleProviderChange('siliconflow')}
                />
                <ProviderButton
                  provider="deepseek"
                  isSelected={config.provider === 'deepseek'}
                  onClick={() => handleProviderChange('deepseek')}
                />
              </div>

              {/* API Key Input */}
              <div className="space-y-2">
                <label className="block text-xs font-mono text-slate-400 uppercase tracking-widest">
                  API Key
                </label>
                <div className="relative">
                  <input
                    type="password"
                    value={config.apiKey}
                    onChange={(e) => setApiKey(e.target.value)}
                    placeholder="sk-xxxxxxxxxxxxxxxxxxxxxxxx"
                    className="w-full px-4 py-3 bg-slate-800 border border-slate-600 rounded-lg
                             font-mono text-sm text-slate-200 placeholder-slate-600
                             focus:border-cyan-500/50 focus:shadow-[0_0_10px_rgba(34,211,238,0.2)]
                             transition-all duration-200"
                  />
                  {/* Key icon */}
                  <div className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500">
                    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M15 7a2 2 0 012 2m4 0a6 6 0 01-7.743 5.743L11 17H9v2H7v2H4a1 1 0 01-1-1v-2.586a1 1 0 01.293-.707l5.964-5.964A6 6 0 1121 9z" />
                    </svg>
                  </div>
                </div>
              </div>

              {/* Base URL (Advanced - Collapsible) */}
              <details className="group">
                <summary className="cursor-pointer text-xs font-mono text-slate-500 hover:text-cyan-400 transition-colors">
                  <span className="group-open:hidden">▶ 高级：自定义 Base URL</span>
                  <span className="hidden group-open:inline">▼ 高级：自定义 Base URL</span>
                </summary>
                <div className="mt-2">
                  <input
                    type="text"
                    value={config.baseURL}
                    onChange={(e) => useModelConfigStore.getState().setBaseURL(e.target.value)}
                    placeholder="https://api.example.com/v1"
                    className="w-full px-4 py-2 bg-slate-800/50 border border-slate-700 rounded-lg
                             font-mono text-xs text-slate-300 placeholder-slate-600
                             focus:border-cyan-500/30 transition-all duration-200"
                  />
                </div>
              </details>

              {/* Test Connection Button */}
              <button
                type="button"
                onClick={handleTestConnection}
                disabled={testStatus === 'testing'}
                className={`
                  w-full py-3 rounded-lg font-mono text-sm font-bold uppercase tracking-wider
                  transition-all duration-300 border
                  ${
                    testStatus === 'testing'
                      ? 'bg-slate-700 border-slate-600 text-slate-400 cursor-wait'
                      : testStatus === 'success'
                      ? 'bg-green-500/20 border-green-400 text-green-300 hover:shadow-[0_0_20px_rgba(74,222,128,0.3)]'
                      : testStatus === 'error'
                      ? 'bg-red-500/20 border-red-400 text-red-300 hover:shadow-[0_0_20px_rgba(248,113,113,0.3)]'
                      : 'bg-cyan-500/20 border-cyan-400 text-cyan-300 hover:shadow-[0_0_20px_rgba(34,211,238,0.3)]'
                  }
                `}
              >
                {testStatus === 'testing' ? (
                  <span className="flex items-center justify-center gap-2">
                    <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                    </svg>
                    测试中...
                  </span>
                ) : testStatus === 'success' ? (
                  <span className="flex items-center justify-center gap-2">
                    ✓ 连接成功
                  </span>
                ) : testStatus === 'error' ? (
                  <span className="flex items-center justify-center gap-2">
                    ✗ {testError || '连接失败'}
                  </span>
                ) : (
                  '测试连接'
                )}
              </button>
            </section>

            {/* ===== STAGE B: Model Assignment (Progressive Disclosure) ===== */}
            <AnimatePresence>
              {isConnected && (
                <motion.section
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ duration: 0.3 }}
                  className="space-y-6 pt-6 border-t border-slate-700/50"
                >
                  <div className="flex items-center gap-2">
                    <span className="flex items-center justify-center w-6 h-6 rounded-full bg-purple-500/20 text-purple-400 text-xs font-bold font-mono">
                      B
                    </span>
                    <h3 className="text-sm font-mono text-slate-300 uppercase tracking-widest">
                      模型分配
                    </h3>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {/* Agent Model */}
                    <ModelSelect
                      label="竞技场角色 (Agent)"
                      value={config.models.agent}
                      options={PROVIDER_MODELS[config.provider].agent}
                      onChange={(model) => handleModelChange('agent', model)}
                    />

                    {/* Judge Model - LOCKED! */}
                    <ModelSelect
                      label="战斗裁判 (Judge)"
                      value={config.models.judge}
                      options={[JUDGE_MODELS[config.provider]]}
                      disabled={true}
                      isJudge={true}
                      onChange={() => {}}
                    />

                    {/* Zog Model */}
                    <ModelSelect
                      label="外星人本体 (Zog)"
                      value={config.models.zog}
                      options={PROVIDER_MODELS[config.provider].zog}
                      onChange={(model) => handleModelChange('zog', model)}
                    />

                    {/* Reporter Model */}
                    <ModelSelect
                      label="战报记者 (Reporter)"
                      value={config.models.reporter}
                      options={PROVIDER_MODELS[config.provider].reporter}
                      onChange={(model) => handleModelChange('reporter', model)}
                    />
                  </div>

                  {/* Judge Lock Notice */}
                  <div className="flex items-start gap-3 p-4 bg-amber-500/10 border border-amber-500/30 rounded-lg">
                    <span className="text-amber-400">⚠️</span>
                    <div className="text-xs text-amber-300/80 font-mono">
                      <p className="font-bold mb-1">裁判模型已锁定</p>
                      <p>为保证游戏稳定性，裁判模型固定为最便宜的 {JUDGE_MODELS[config.provider]}，不可修改。</p>
                    </div>
                  </div>

                  {/* Save & Start Button */}
                  <button
                    type="button"
                    onClick={handleSaveAndStart}
                    className="w-full py-4 rounded-lg font-mono text-sm font-bold uppercase tracking-wider
                             bg-gradient-to-r from-cyan-500 to-purple-500 border border-cyan-400
                             text-white hover:shadow-[0_0_30px_rgba(34,211,238,0.4)]
                             transition-all duration-300 hover:scale-[1.02]"
                  >
                    保存并启动游戏
                  </button>
                </motion.section>
              )}
            </AnimatePresence>
          </div>

          {/* Close Button (for non-fullscreen mode) */}
          {!isFullscreen && (
            <button
              type="button"
              onClick={onClose}
              className="absolute top-4 right-4 p-2 text-slate-400 hover:text-white transition-colors"
            >
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          )}
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
