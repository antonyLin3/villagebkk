// previewIsland against a Claude that cannot be reached: the first preview tries it and falls back to the
// planner; the next ones, during the cooldown, go straight to the planner without calling Claude again.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

process.env.DATA_DIR = mkdtempSync(join(tmpdir(), 'vbk-preview-'));
process.env.ANTHROPIC_API_KEY = 'test-key';
process.env.ANTHROPIC_BASE_URL = 'http://127.0.0.1:9'; // nothing listens here: every call fails fast
const { previewIsland } = await import('./providers/village.provider.js');
const { planIsland } = await import('../client/src/island/recipe.js');

test('after Claude fails, repeat previews use the planner without calling Claude during the cooldown', async (t) => {
  const tries = [];
  t.mock.method(console, 'error', (...args) => { if (/Claude unavailable/.test(String(args[0]))) tries.push(args); });
  const answers = { name: 'Nok', hobbies: 'tea', personality: 'calm', world: 'A mossy forest' };
  const first = await previewIsland(answers);
  assert.equal(tries.length, 1, 'the first preview tries Claude once');
  assert.deepEqual(first, planIsland(answers, 0));
  const second = await previewIsland(answers);
  await previewIsland({ ...answers, reroll: 1 });
  assert.equal(tries.length, 1, 'no further Claude calls during the cooldown');
  assert.deepEqual(second, first);
});
