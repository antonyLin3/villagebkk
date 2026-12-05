import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rateGate } from './providers/rateGate.js';

const W = 10 * 60_000;

test('no more than perWindow start in any window, even across where a fixed window would reset', () => {
  const gate = rateGate({ atOnce: 100, perWindow: 40, windowMs: W });
  const t0 = 1_000_000;
  for (let i = 0; i < 40; i++) { assert.equal(gate.take(t0 + W - 1000), true); gate.done(); } // a burst just before "the reset"
  assert.equal(gate.take(t0 + W + 1000), false, 'a second burst right after must still wait');
  assert.equal(gate.take(t0 + 2 * W - 1001), false, 'one ms before the burst leaves the window');
  assert.equal(gate.take(t0 + 2 * W - 1000), true, 'free again once the first burst is a full window old');
});

test('at most atOnce run together, and finishing one frees a place', () => {
  const gate = rateGate({ atOnce: 3, perWindow: 40, windowMs: W });
  assert.deepEqual([gate.take(0), gate.take(1), gate.take(2), gate.take(3)], [true, true, true, false]);
  gate.done();
  assert.equal(gate.take(4), true);
});

test('after a failure nothing starts until the cooldown is over', () => {
  const gate = rateGate({ atOnce: 3, perWindow: 40, windowMs: W, cooldownMs: 60_000 });
  assert.equal(gate.take(0), true);
  gate.done();
  gate.failed(100);
  assert.equal(gate.take(60_099), false);
  assert.equal(gate.take(60_100), true);
});
