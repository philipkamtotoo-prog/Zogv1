/**
 * Color system constants based on FRONTEND_GUIDELINES.md
 * @module core/constants
 */

export const COLORS = {
  // Backgrounds
  bgVoid: '#0b0e14',
  bgCard: '#1a1f2e',
  bgCrtScanline: 'rgba(18, 16, 16, 0.5)',

  // Text
  textPrimary: '#e2e8f0',
  textMuted: '#94a3b8',
  textTerminal: '#00ff41',

  // Accents
  accentCyan: '#4cc9f0',
  accentPink: '#f72585',
  accentYellow: '#ffee00',
  accentZog: '#a3e635',
} as const;

export const ROUTES = {
  SPLASH: '/',
  HUB: '/hub',
  ARENA: '/arena',
  SETTINGS: '/settings',
} as const;

export const GAME_CONFIG = {
  INITIAL_GOLD: 0,
  INITIAL_AFFECTION: 0,
  MAX_AFFECTION: 100,
  FEED_AFFECTION_BONUS: 15,
  PET_AFFECTION_BONUS: 10,

  KEYBOARD_BASE_PROMPT_LENGTH: 10,
  KEYBOARD_LEVEL_MULTIPLIER: 10,

  COMBAT_MAX_ROUNDS: 20,
  COMBAT_BRIEFING_INTERVAL: 5,

  BETTING_MIN_AMOUNT: 10,
  BETTING_ODDS: 2,
} as const;
