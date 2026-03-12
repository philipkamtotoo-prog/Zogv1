# Changelog - Alien TV (Zog)

All notable changes to this project will be documented in this file.

## [Unreleased]

### Added
- Battle system dual-agent architecture (Character Agent + Judge Agent)
- Layered prompt structure in `prompts.ts` (3 layers: Context, Task, Format Lock)
- `normalizeResponse` function to force character-only fields
- `validateResponse` function with targetId fallback logic

### Fixed
- **v2.6.0** (2026-02-28): Buff System Hardcoded Implementation
  - Added Buff type definition: `BuffType = 'TAUNT' | 'ATK_UP' | 'DEF_UP' | 'HEAL_OVER_TIME'`
  - Implemented `applyBuff` with refresh logic for same-type buffs
  - Added `tickBuffs` for duration management and cleanup
  - Added TAUNT interception in battle engine (forces attack target to taunting entity)
  - Added ATK_UP/DEF_UP damage modifiers in hardcoded damage calculation
  - Added HEAL_OVER_TIME tick in nextTurn (10% maxHP per round)
  - Simplified AI prompt to use "emotion tags" for buffs (ATK_UP → "力量爆棚", TAUNT → "全场公敌")
  - Added economic protection: Pre-Trial Judge now blocks text commands attempting to modify base attributes
  - Removed direct text-to-buff mapping; only TAUNT can be triggered via text commands

- **v2.5.0** (2026-02-19): Critical battle system fixes
  - Added [STRICT FORBIDDEN FIELDS] negative prompt to prevent LLM from outputting damage/judge_comment/effect
  - Added 血腥大逃杀铁律 (Anti-Pacifist Judge Rule) to force damage 10-35 regardless of scenario
  - Strengthened targetId requirement: must pick highest HP target when unsure, never empty
  - Fixed targetId fallback: selects lowest HP target as backup

- **v2.4.0** (2026-02-18): Initial Task 0 separation
  - Separated Character Agent (dialogue, action, thought, description, targetId) from Judge Agent (damage, judge_comment, effect)
  - Fixed normalizeResponse to force damage=0, judge_comment='', effect=undefined
  - Added aggressive action guidelines in Layer 1 prompt
  - Fixed pause/resume functionality with prevIsPausedRef

### Changed
- Battle flow: `fetchTurnData` now calls character first, then judge for evaluation

---

## [0.1.0] - 2026-02-17

### Added
- Project initialization with Vite + React 19 + TypeScript
- Tailwind CSS v4 configuration
- Zustand store with Slices pattern
- Page routing (SplashScreen, HubView, ArenaView)
- CRT overlay effect component
- Basic UI components and styles

### Known Issues
- Phase Briefing (every 5 rounds) not implemented
- Intervention Dock (God Prompt) not implemented
- Like/Dislike buttons not implemented
- Phase 6: Battle Settlement not implemented
