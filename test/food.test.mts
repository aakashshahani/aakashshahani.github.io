import test from 'node:test'
import assert from 'node:assert/strict'
import { away, Bites, FOOD, handing, Meal, piece, TAKEN, type Food } from '../src/station/food.ts'

test('it changes hands only while both hands are out', () => {
  const at = handing(TAKEN)
  assert.ok(at.his && at.give > 0.97 && at.take > 0.97, JSON.stringify(at))
  assert.ok(!handing(TAKEN - 0.02).his)
  let was = handing(0); assert.equal(was.give + was.take, 0)
  for (let t = 0; t < 3; t += 1 / 60) { const h = handing(t); assert.ok(Math.abs(h.give - was.give) < 0.06 && Math.abs(h.take - was.take) < 0.06); was = h }
  assert.ok(was.over && was.give === 0 && was.take === 0)
})
test('a bite now and then, none while running, and it comes down smoothly when he sets off', () => {
  const b = new Bites(() => 0.5); let n = 0, was = 0
  for (let t = 0; t < 120; t += 1 / 60) { if (b.step(1 / 60, true)) n++; assert.ok(Math.abs(b.k - was) < 0.06); was = b.k }
  assert.ok(n >= 8 && n <= 16, `${n} bites in two minutes`)
  while (b.k < 0.9) b.step(1 / 60, true)
  was = b.k
  for (let t = 0; t < 30; t += 1 / 60) { assert.equal(b.step(1 / 60, false), false); assert.ok(b.k <= was && was - b.k < 0.06); was = b.k }
  assert.equal(b.k, 0)
})
test('a piece is held only on its way from the cup to the mouth', () => {
  for (let t = 0; t < 2; t += 0.01) { const p = piece(t); if (p.holds) assert.ok(p.dip > 0 || p.up > 0); if (t < 0.5) assert.ok(!p.holds) }
  assert.ok(piece(0.53).dip > 0.99 && piece(1.05).up > 0.99)
  assert.deepEqual(piece(-1), { dip: 0, up: 0, holds: false })
})
test('everything that is sold is eaten up, by itself and on a button', () => {
  for (const kind of Object.keys(FOOD) as Food[]) {
    const alone = new Meal(kind, false, () => 0.5); let secs = 0, bites = 0
    while (alone.gone <= 0 && secs < 300) { if (alone.step(1 / 60, true)) bites++; secs += 1 / 60 }
    assert.equal(bites, FOOD[kind].of, kind); assert.equal(alone.left, 0); assert.ok(secs > 20 && secs < 120, `${kind} took ${secs} s`)
    const asked = new Meal(kind, false, () => 0.5); secs = 0
    while (asked.gone <= 0 && secs < 300) { asked.ask(); asked.step(1 / 60, true); secs += 1 / 60 }
    assert.equal(asked.left, 0); assert.ok(secs < 17, `${kind} on the button took ${secs} s`); assert.equal(asked.ask(), false)
  }
})
test('a bite that was asked for waits while he runs, the rest can go at once, and nobody else runs out', () => {
  const m = new Meal('bun', false, () => 0.5)
  assert.ok(m.ask()); assert.ok(!m.ask(), 'one in waiting is enough')
  for (let t = 0; t < 20; t += 1 / 60) m.step(1 / 60, false)
  assert.equal(m.left, m.of)
  for (let t = 0; t < 1; t += 1 / 60) m.step(1 / 60, true)
  assert.equal(m.left, m.of - 1)
  m.ask(true); for (let t = 0; t < 4; t += 1 / 60) m.step(1 / 60, true)
  assert.equal(m.left, 0); assert.ok(m.gone > 0)
  const other = new Meal('tea', true); for (let t = 0; t < 200; t += 1 / 30) other.step(1 / 30, true)
  assert.equal(other.left, other.of)
})
test('the empty bag goes into a bin or a pocket without a jump', () => {
  for (const bin of [true, false]) { let was = away(0, bin); for (let t = 0; t < 1.5; t += 1 / 60) { const h = away(t, bin); assert.ok(Math.abs(h.k - was.k) < 0.09 && h.crush >= was.crush && h.fly >= was.fly); if (h.gone && bin) assert.equal(h.fly, 1); was = h } assert.ok(was.over && was.gone && was.k === 0) }
})
