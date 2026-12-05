import test from 'node:test'
import assert from 'node:assert/strict'
import { tick, bondKey, MAX_MEETINGS_PER_TICK } from './providers/sim.provider.js'

const village = n => ({
  events: [],
  bonds: {},
  avatars: Object.fromEntries(
    Array.from({ length: n }, (_, i) => [`a${i}`, { id: `a${i}`, name: `A${i}`, at: `a${i}`, world: { name: `W${i}` } }]),
  ),
})

// Deterministic stand-in for Math.random.
const seeded = (s = 1) => () => (s = (s * 16807) % 2147483647) / 2147483647

test('an avatar alone in the village stays home and meets nobody', () => {
  const state = village(1)
  assert.deepEqual(tick(state, () => 0), [])
  assert.equal(state.avatars.a0.at, 'a0')
  assert.equal(state.events.length, 0)
})

test('avatars only ever stand in a world that exists, and meetings are real and capped', () => {
  const state = village(40)
  const rand = seeded()
  for (let i = 0; i < 50; i++) {
    const meetings = tick(state, rand)
    assert.ok(meetings.length <= MAX_MEETINGS_PER_TICK)
    for (const [a, b, host] of meetings) {
      assert.notEqual(a.id, b.id)
      assert.equal(a.at, host.id)
      assert.equal(b.at, host.id)
    }
  }
  for (const a of Object.values(state.avatars)) assert.ok(state.avatars[a.at])
  assert.ok(state.events.length > 0)
})

test('an avatar visits a friend more often than a stranger', () => {
  const visits = { a1: 0, a2: 0 }
  const rand = seeded(7)
  for (let i = 0; i < 2000; i++) {
    const state = village(3)
    state.bonds[bondKey('a0', 'a1')] = 9
    tick(state, rand)
    if (state.avatars.a0.at !== 'a0') visits[state.avatars.a0.at]++
  }
  assert.ok(visits.a1 > visits.a2 * 3, JSON.stringify(visits))
})
