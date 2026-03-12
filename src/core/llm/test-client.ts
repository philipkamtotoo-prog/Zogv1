/**
 * LLM Client Test Script
 * Run with: npx ts-node src/core/llm/test-client.ts
 *
 * Before running:
 * 1. Set environment variable: export SILICONFLOW_API_KEY="your-api-key"
 * 2. Or pass API key directly to initLLM()
 */
import { initLLM, generateBattleLog } from './client';
import type { BattleContext } from './types';

// Test context - simulates a battle state
const testContext: BattleContext = {
  speaker: {
    id: 'entity-1',
    name: '钢铁侠',
    hp: 80,
    maxHp: 100,
    atk: 25,
    luck: 60,
    obedience: 75,
    promptInjection: undefined,
  },
  targets: [
    {
      id: 'entity-2',
      name: '浩克',
      hp: 120,
      maxHp: 150,
      atk: 35,
      luck: 40,
      obedience: 30,
    },
    {
      id: 'entity-3',
      name: '雷神',
      hp: 90,
      maxHp: 100,
      atk: 30,
      luck: 70,
      obedience: 50,
    },
  ],
  pendingGodCommands: [],
  recentLogs: [
    {
      speaker: '浩克',
      content: '浩克要粉碎你！',
      type: 'NORMAL',
    },
  ],
  roundCount: 2,
  customState: { dodo_count: 100 },
  worldContext: 'Doda星球斗兽场正在进行激烈的战斗，周围的观众正在欢呼！',
  scenario: {
    name: '竞技场',
    description: '古老的罗马竞技场，周围坐满了欢呼的观众',
    environmentPrompt: '场地中有一些散落的武器和障碍物',
    rules_prompt: '【核心规则】战斗没有规则，只有胜负！',
  },
};

// Get API key from environment
function getApiKey(): string | null {
  // Check node environment
  if (typeof process !== 'undefined' && process.env && process.env.SILICONFLOW_API_KEY) {
    return process.env.SILICONFLOW_API_KEY;
  }
  // Check vite environment
  if (typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.VITE_SILICONFLOW_API_KEY) {
    return import.meta.env.VITE_SILICONFLOW_API_KEY;
  }
  return null;
}

async function runTests() {
  console.log('='.repeat(50));
  console.log('LLM Client Test');
  console.log('='.repeat(50));

  const apiKey = getApiKey();
  if (!apiKey) {
    console.error('\n❌ ERROR: SILICONFLOW_API_KEY not set');
    console.log('\nPlease set the environment variable:');
    console.log('  export SILICONFLOW_API_KEY="your-api-key"');
    console.log('\nOr pass it directly:');
    console.log('  initLLM("your-api-key")');
    process.exit(1);
  }

  console.log('\n✓ API key found');
  if (!apiKey) {
    console.error('\n❌ TEST FAILED: No API key');
    process.exit(1);
  }
  initLLM(apiKey);
  console.log('✓ Client initialized');

  try {
    console.log('\n--- Test 1: Generate Battle Log ---');
    console.log(`Speaker: ${testContext.speaker.name}`);
    console.log(`Targets: ${testContext.targets.map((t: { name: string }) => t.name).join(', ')}`);
    console.log(`Round: ${testContext.roundCount}`);
    console.log('\nGenerating...');

    const response = await generateBattleLog(testContext);

    console.log('\n✓ Response received:');
    console.log(JSON.stringify(response, null, 2));

    // Validate response
    if (response.dialogue && response.targetId && response.damage > 0) {
      console.log('\n✓ All required fields present');
      console.log(`  - Dialogue: ${response.dialogue.length} chars`);
      console.log(`  - Target: ${response.targetId}`);
      console.log(`  - Damage: ${response.damage}`);
      if (response.action) {
        console.log(`  - Action: ${response.action}`);
      }
      console.log('\n✅ TEST PASSED');
    } else {
      console.log('\n❌ TEST FAILED: Missing required fields');
    }
  } catch (error) {
    console.error('\n❌ TEST FAILED:', error);
    process.exit(1);
  }
}

// Run tests
runTests().then(() => {
  console.log('\n' + '='.repeat(50));
  console.log('Test complete');
  console.log('='.repeat(50));
  process.exit(0);
});
