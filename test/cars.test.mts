// Traffic: who signals, who follows whom, and how the kinds are mixed
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { bend, blink, order } from '../src/station/city/rules.ts'

test('a car signals before it turns, goes on until it is round, and not on a straight road', () => {
  assert.equal(bend(0, 0.05, 0, 0), 0); assert.equal(bend(0, 0.9, 0, 0), 1); assert.equal(bend(0, -0.9, 0, 0), -1)
  assert.equal(bend(0.9, 1.0, 0.1, 1), 1, 'half way round it still blinks'); assert.equal(bend(1.0, 1.0, 1.0, 1), 0, 'round')
  assert.equal(bend(3.1, -3.1, 3.1, 0), 0, 'past the half turn it is the same way')
})

test('the lamp on that side blinks and the other does not', () => {
  let on = 0, turns = 0, was = false; for (let t = 0; t < 60; t += 0.02) { const b = blink(t, 3, 1); assert.ok(b.left < 1); if (b.right > 1) on++; if (b.right > 1 !== was) { was = !was; turns++ } }
  assert.ok(on / 3000 > 0.4 && on / 3000 < 0.6); assert.ok(turns / 2 > 70 && turns / 2 < 110, `${turns / 2} a minute`)
  assert.ok(blink(1, 0, 0).left < 1 && blink(1, 0, 0).right < 1)
})

test('the kinds are mixed, not in blocks', () => {
  const l = order({ taxi: 25, bus: 12, van: 10 }); assert.equal(l.length, 47); assert.equal(l.filter((k) => k === 'bus').length, 12)
  for (let i = 0; i + 8 <= l.length; i++) assert.ok(l.slice(i, i + 8).includes('bus'), `no bus from ${i}`)
})
