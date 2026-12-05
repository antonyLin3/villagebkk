import test from 'node:test'
import assert from 'node:assert/strict'
import { cleanLook, randomLook } from '../client/src/look.js'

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
