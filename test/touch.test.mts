// The walls that answer (src/station/city/touch.ts), and the order book on the towers against the engine's own ladder
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { read } from './kit.mts'
import { sky } from '../src/station/city/light.ts'
import { ALONG, depth, hush, homes, Ledger, LEVELS, LIFE, PRESSES, quiet, REACH, slow, tap, told, touched, UP } from '../src/station/city/touch.ts'
import { engine } from '../src/station/tickforge/duel.ts'
import type { Market } from '../src/station/tickforge/market.ts'

const showing = () => touched.uPress.value.x

test('without a press nothing is asked of the graphics card, and after one it is over in time', () => {
  quiet(); sky.t.value = 100; assert.equal(showing(), 0)
  let heard = 0; told.press = () => { heard++ }
  for (let i = 0; i < PRESSES + 3; i++) { tap({ x: i, y: 10, z: -i }); sky.t.value += 0.5; assert.equal(showing(), Math.min(i + 1, PRESSES)) }
  told.press = null; assert.equal(heard, PRESSES + 3)
  const list = [...touched.uTouch.value]; for (let i = 0; i < PRESSES; i++) assert.equal(list[4 * i], PRESSES + 2 - i, 'the newest comes first')
  sky.t.value += LIFE; assert.equal(showing(), 0)
  // the last lamp anywhere: as far as it gets, all of it upwards, the latest start and the longest stay that the shader gives
  const glsl = read('src/station/city/touch.ts'); assert.match(glsl, /way = far \+ up \* 1\.1/); assert.match(glsl, /0\.35 \* k2 \+ 0\.5 \*/); assert.match(glsl, /stay = 1\.1 \+ 1\.5 \*/)
  assert.ok(Math.max(REACH / 1.1 / UP, REACH / ALONG) + 0.85 + 2.6 < LIFE); assert.ok(4.5 / 1.1 / UP + 0.35 + 2.6 + 6.2 < LIFE)
})

test('less movement, phones and slow cards', () => {
  hush(true); assert.equal(touched.uPress.value.z, 0); hush(false); assert.equal(touched.uPress.value.z, 1)
  homes(false); assert.equal(touched.uPress.value.y, 0); homes(true); slow(true); assert.equal(touched.uPress.value.y, 0); slow(false); assert.equal(touched.uPress.value.y, 1)
})

test('the towers show the ladder of the engine, level by level, for ten minutes of the market', async () => {
  const m = await engine(); m._tf_init(20261225); let looked = 0, changed = 0, was = ''
  const market = { ladder: new Float64Array(4 * LEVELS), trades: 0, recent: [] as object[], step() {}, trade() {} }, l = new Ledger()
  await l.show(market as unknown as Market); assert.ok(l.shown)
  for (let i = 0; i < 2400; i++) {
    m._tf_advance(250); m._tf_frame(); const p = m._tf_ladder() / 8, own = m.HEAPF64.slice(p, p + 4 * LEVELS), { out, most } = depth(own); market.ladder.set(own)
    for (let side = 0; side < 2; side++) for (let k = 0; k < LEVELS; k++) {
      const before = k ? out[side * LEVELS + k - 1] : 0, price = own[side * 2 * LEVELS + 2 * k], size = own[side * 2 * LEVELS + 2 * k + 1]
      assert.equal(out[side * LEVELS + k] - before, size); assert.ok(size >= 0); looked++
      if (k && price) assert.ok(side ? price > own[side * 2 * LEVELS + 2 * k - 2] : price < own[2 * k - 2], 'the best price is not first')
    }
    assert.ok(own[0] < own[2 * LEVELS], 'buyers on the first half, sellers on the second'); assert.equal(most, Math.max(out[LEVELS - 1], out[2 * LEVELS - 1]))
    const now = own.join(); if (now !== was) changed++; was = now
    if (i % 400) continue
    // held still, the lit heights settle on the ladder: each is to the others as the sums are
    for (let j = 0; j < 400; j++) l.step(0.05)
    const h = touched.uBook.value; for (let k = 0; k < 2 * LEVELS; k++) assert.ok(Math.abs(h[4 * k] / 175 - out[k] / most) < 1e-3, `level ${k}: ${h[4 * k] / 175} for ${out[k] / most}`)
  }
  assert.ok(looked === 48000 && changed > 500, `${changed} different ladders`)
})

test('a trade flashes on its own side at its own price, yours in white, and the book can be put away', async () => {
  const ladder = new Float64Array(4 * LEVELS); for (let k = 0; k < LEVELS; k++) { ladder[2 * k] = 100 - 0.01 * k; ladder[2 * k + 1] = 100; ladder[20 + 2 * k] = 100.02 + 0.01 * k; ladder[21 + 2 * k] = 200 }
  const market = { ladder, trades: 7, recent: [] as object[], step() {}, trade() {} }, l = new Ledger(), h = touched.uBook.value; await l.show(market as unknown as Market)
  for (let i = 0; i < 200; i++) l.step(0.05)
  assert.ok(h.every((v, i) => i % 4 === 0 || v < 1e-6), 'nothing flashes without a trade')
  market.recent = [{ price: 100.03, qty: 5, sell: false, maker: 1, taker: 0 }, { price: 99.98, qty: 5, sell: true, maker: 1, taker: 2 }]; market.trades = 9; l.step(0.016)
  assert.deepEqual([...h].flatMap((v, i) => (i % 4 && v > 0.5 ? [[i >> 2, i % 4]] : [])), [[2, 1], [LEVELS + 1, 2]])
  assert.equal(touched.uDeal.value.z, 1); l.hide(); for (let i = 0; i < 60; i++) l.step(0.05); assert.equal(touched.uDeal.value.z, 0)
})
