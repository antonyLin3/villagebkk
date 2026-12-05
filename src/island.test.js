import { test } from 'node:test';
import assert from 'node:assert/strict';
import { planIsland, cleanIsland, BIOMES, LANDMARKS } from '../client/src/island/recipe.js';

const nok = { name: 'Nok', personality: 'Quiet, kind, a good listener', hobbies: 'hiking, birdwatching, tea', world: 'A mossy forest with a treehouse' };
const kenji = { name: 'Kenji', personality: 'Loud, competitive, never gives up', hobbies: 'spicy food, gym, drums', world: 'A volcano island full of fire' };
const ploy = { name: 'Ploy', personality: 'Creative, a bit chaotic, a night owl', hobbies: 'gaming, drawing, cats', world: 'A retro pixel arcade world' };

test('the world description picks the biome', () => {
  assert.equal(planIsland(nok).biome, 'forest');
  assert.equal(planIsland(kenji).biome, 'lava');
  assert.equal(planIsland(ploy).biome, 'pixel');
});

test('hobbies pick landmarks, and a lava island always has its volcano', () => {
  assert.ok(planIsland(nok).landmarks.includes('treehouse'));
  assert.ok(planIsland(nok).landmarks.includes('teaHut'));
  const lava = planIsland(kenji).landmarks;
  assert.ok(lava.includes('volcano') && lava.includes('gym') && lava.includes('drumStage'));
  assert.ok(planIsland(ploy).landmarks.includes('arcade') && planIsland(ploy).landmarks.includes('catHouse'));
});

test('night owls get a night island', () => {
  assert.equal(planIsland(ploy).timeOfDay, 'night');
  assert.equal(planIsland(nok).timeOfDay, 'day');
});

test('plans are repeatable, rerolls differ, and every plan is a valid recipe', () => {
  assert.deepEqual(planIsland(nok), planIsland(nok));
  assert.notEqual(planIsland(nok).seed, planIsland(nok, 1).seed);
  for (const answers of [nok, kenji, ploy, { name: 'X', world: 'something' }])
    for (let r = 0; r < 4; r++) assert.ok(cleanIsland(planIsland(answers, r)), JSON.stringify(answers));
});

test('cleanIsland rejects anything outside the lists', () => {
  const ok = planIsland(nok);
  assert.equal(cleanIsland({ ...ok, biome: 'moon' }), null);
  assert.equal(cleanIsland({ ...ok, landmarks: ['castle'] }), null);
  assert.equal(cleanIsland({ ...ok, landmarks: [] }), null);
  assert.equal(cleanIsland({ ...ok, landmarks: LANDMARKS.slice(0, 5) }), null);
  assert.equal(cleanIsland({ ...ok, seed: -1 }), null);
  assert.equal(cleanIsland({ ...ok, timeOfDay: 'noon' }), null);
  assert.equal(cleanIsland(null), null);
  assert.ok(BIOMES.includes(cleanIsland(ok).biome));
  assert.equal(cleanIsland({ ...ok, name: '<b>"Hi"</b>' }).name, 'bHi/b');
});
