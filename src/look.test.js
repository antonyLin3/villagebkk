import test from 'node:test'
import assert from 'node:assert/strict'
import { cleanBoxes, cleanLook, randomLook } from '../client/src/look.js'

test('every random look is a valid look', () => {
  for (let i = 0; i < 200; i++) {
    const look = randomLook()
    assert.deepEqual(cleanLook(look), look)
  }
})

test('cleanLook keeps only the look fields', () => {
  const look = randomLook()
  assert.deepEqual(cleanLook({ ...look, name: 'Mali', extra: '<script>' }), look)
})

test('cleanLook rejects made-up or missing parts', () => {
  const look = randomLook()
  assert.equal(cleanLook({ ...look, hair: 'mohawk' }), null)
  assert.equal(cleanLook({ ...look, skin: '#00ff00' }), null)
  assert.equal(cleanLook({ ...look, outfitColour: 'red; background:url(x)' }), null)
  assert.equal(cleanLook({ ...look, accessory: undefined }), null)
  assert.equal(cleanLook(null), null)
})

test('cleanBoxes keeps the boxes that fit the grid and drops the rest', () => {
  const box = { x: 4, y: 0, z: 6, w: 8, h: 24, d: 4, c: '#3a86ff' }
  assert.deepEqual(cleanBoxes({ boxes: [{ ...box, extra: '<script>' }] }), { boxes: [box] })
  const bad = [{ ...box, x: 9 }, { ...box, h: 25 }, { ...box, w: 0 }, { ...box, y: 0.5 }, { ...box, c: 'red' }, null]
  assert.deepEqual(cleanBoxes({ boxes: [...bad, box] }), { boxes: [box] })
  assert.equal(cleanBoxes({ boxes: bad }), null)
  assert.equal(cleanBoxes({ boxes: 'x' }), null)
  assert.equal(cleanBoxes(null), null)
  assert.equal(cleanBoxes({ boxes: Array(500).fill(box) }).boxes.length, 100)
})
