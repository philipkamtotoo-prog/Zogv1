/**
 * Model Configuration Slice for BYOK
 * @module features/settings
 */
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { ModelProvider, ModelConfig, AIRoleType } from '../../core/types';

// =============================================================================
// Configuration Constants
// =============================================================================

/** Default base URLs for each provider */
export const PROVIDER_BASE_URLS: Record<ModelProvider, string> = {
  siliconflow: 'https://api.siliconflow.cn/v1',
  deepseek: 'https://api.deepseek.com/v1',
};

/** Fixed Judge models - MUST use cheapest model with caching support */
export const JUDGE_MODELS: Record<ModelProvider, string> = {
  siliconflow: 'Qwen/Qwen2.5-7B-Instruct', // 7B - cheapest!
  deepseek: 'deepseek-chat',
};

/** Default models for each provider */
export const PROVIDER_DEFAULT_MODELS: Record<ModelProvider, Record<AIRoleType, string>> = {
  siliconflow: {
    agent: 'Qwen/Qwen2.5-72B-Instruct',
    judge: JUDGE_MODELS.siliconflow,
    zog: 'Qwen/Qwen2.5-7B-Instruct',
    reporter: 'Qwen/Qwen2.5-7B-Instruct',
  },
  deepseek: {
    agent: 'deepseek-chat',
    judge: JUDGE_MODELS.deepseek,
    zog: 'deepseek-chat',
    reporter: 'deepseek-chat',
  },
};

/** Available models for each provider */
export const PROVIDER_MODELS: Record<ModelProvider, Record<AIRoleType, string[]>> = {
  siliconflow: {
    agent: [
      'Qwen/Qwen2.5-7B-Instruct',
      'Qwen/Qwen2.5-32B-Instruct',
      'Qwen/Qwen2.5-72B-Instruct',
      'THUDM/GLM-4-9b-chat',
      '01-ai/Yi-1.5-9B-Chat',
    ],
    judge: [JUDGE_MODELS.siliconflow], // Fixed - cannot be changed!
    zog: [
      'Qwen/Qwen2.5-7B-Instruct',
      'Qwen/Qwen2.5-32B-Instruct',
      'THUDM/GLM-4-9b-chat',
    ],
    reporter: [
      'Qwen/Qwen2.5-7B-Instruct',
      'Qwen/Qwen2.5-32B-Instruct',
      'THUDM/GLM-4-9b-chat',
    ],
  },
  deepseek: {
    agent: ['deepseek-chat', 'DeepSeek-V3'],
    judge: [JUDGE_MODELS.deepseek], // Fixed - cannot be changed!
    zog: ['deepseek-chat', 'DeepSeek-V3'],
    reporter: ['deepseek-chat', 'DeepSeek-V3'],
  },
};

// =============================================================================
// Store Interface
// =============================================================================

export interface ModelConfigState {
  /** Current model configuration */
  config: ModelConfig;

  /** Connection test status */
  testStatus: 'idle' | 'testing' | 'success' | 'error';
  testError: string | null;

  /** Actions */
  setProvider: (provider: ModelProvider) => void;
  setApiKey: (apiKey: string) => void;
  setBaseURL: (baseURL: string) => void;
  setModel: (roleType: AIRoleType, model: string) => void;
  setTestStatus: (status: 'idle' | 'testing' | 'success' | 'error', error?: string) => void;
  resetConfig: () => void;
}

// =============================================================================
// Default Config
// =============================================================================

const getDefaultConfig = (): ModelConfig => ({
  provider: 'deepseek',
  baseURL: PROVIDER_BASE_URLS.deepseek,
  apiKey: 'sk-6416d4e4e45447abbcae7f781c59a338',
  models: {
    agent: PROVIDER_DEFAULT_MODELS.deepseek.agent,
    judge: JUDGE_MODELS.deepseek, // Fixed!
    zog: PROVIDER_DEFAULT_MODELS.deepseek.zog,
    reporter: PROVIDER_DEFAULT_MODELS.deepseek.reporter,
  },
});

// =============================================================================
// Store Implementation
// =============================================================================

export const useModelConfigStore = create<ModelConfigState>()(
  persist(
    (set) => ({
      config: getDefaultConfig(),
      testStatus: 'idle',
      testError: null,

      setProvider: (provider: ModelProvider) => {
        const baseURL = PROVIDER_BASE_URLS[provider];
        const defaultModels = PROVIDER_DEFAULT_MODELS[provider];
        const judgeModel = JUDGE_MODELS[provider]; // Get fixed judge model

        set((state) => ({
          config: {
            ...state.config,
            provider,
            baseURL,
            models: {
              agent: defaultModels.agent,
              judge: judgeModel, // Force override judge model!
              zog: defaultModels.zog,
              reporter: defaultModels.reporter,
            },
          },
          testStatus: 'idle',
          testError: null,
        }));
      },

      setApiKey: (apiKey: string) => {
        set((state) => ({
          config: {
            ...state.config,
            apiKey,
          },
          testStatus: 'idle',
          testError: null,
        }));
      },

      setBaseURL: (baseURL: string) => {
        set((state) => ({
          config: {
            ...state.config,
            baseURL,
          },
        }));
      },

      setModel: (roleType: AIRoleType, model: string) => {
        // Permission lock: Judge model CANNOT be modified!
        if (roleType === 'judge') {
          console.warn('[ModelConfig] Attempted to modify judge model - BLOCKED!');
          return;
        }

        set((state) => ({
          config: {
            ...state.config,
            models: {
              ...state.config.models,
              [roleType]: model,
            },
          },
        }));
      },

      setTestStatus: (status: 'idle' | 'testing' | 'success' | 'error', error?: string) => {
        set({
          testStatus: status,
          testError: error || null,
        });
      },

      resetConfig: () => {
        set({
          config: getDefaultConfig(),
          testStatus: 'idle',
          testError: null,
        });
      },
    }),
    {
      name: 'model-config-storage',
      partialize: (state) => ({ config: state.config }),
    }
  )
);

// =============================================================================
// Selectors
// =============================================================================

/** Check if model config is valid (has apiKey) */
export const selectIsConfigured = (): boolean => {
  const config = useModelConfigStore.getState().config;
  return config.apiKey.trim().length > 0;
};

/** Get config for a specific role type */
export const selectRoleConfig = (roleType: AIRoleType) => {
  const { config } = useModelConfigStore.getState();
  return {
    baseURL: config.baseURL,
    apiKey: config.apiKey,
    model: config.models[roleType],
  };
};
