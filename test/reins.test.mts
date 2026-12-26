import assert from 'node:assert/strict'
import test from 'node:test'
import { lean, letGo, pull, reins } from '../src/station/reins.ts'

test('the pointer does nothing in the middle, and all it can well before the edge', () => {
  assert.equal(lean(500, 1000), 0); assert.equal(lean(530, 1000), 0)
  assert.equal(lean(1000, 1000), 1); assert.equal(lean(0, 1000), -1); assert.equal(lean(850, 1000), 1)
  let was = -1; for (let x = 0; x <= 1000; x += 10) { const v = lean(x, 1000); assert.ok(v >= was); was = v }
})

test('the button drives to where the pointer is, and letting go stops it', () => {
  pull(1300, 40, 1440, 810); assert.equal(reins.gas, 1); assert.equal(reins.turn, -1); assert.equal(reins.lift, 1)
  pull(100, 780, 1440, 810, true); assert.equal(reins.gas, -1); assert.equal(reins.turn, 1); assert.equal(reins.lift, -1)
  letGo(); assert.deepEqual({ ...reins }, { gas: 0, turn: 0, lift: 0 })
})
