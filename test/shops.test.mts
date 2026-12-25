// The shops of the streets (city/shops.ts, city/touch.ts) and the neon signs one can press (switches.ts)
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { read } from './kit.mts'
import { closed, hush, inside, knock, SHUTTERS, touched, visit } from '../src/station/city/touch.ts'
import { sky } from '../src/station/city/light.ts'
import { BUSY, level, PIECES, Switches, WHOLE } from '../src/station/switches.ts'

const shut = () => touched.uShut.value, run = (secs: number, who: { x: number; z: number } | null) => { for (let i = 0; i < secs * 60; i++) visit(who, 1 / 60) }

test('a shutter goes up when pressed, stays while he is about, and comes down after he has left', () => {
  closed(); hush(false); const him = { x: 3, z: 1 }
  assert.ok(knock({ x: 0, y: 2, z: 0 })); run(0.5, him); const half = shut()[3]; assert.ok(half > 0.1 && half < 0.9); run(3, him); assert.equal(shut()[3], 1)
  run(15, him); assert.equal(shut()[3], 1, 'he is still there'); run(6, { x: 40, z: 1 }); assert.equal(shut()[3], 0)
  knock({ x: 0, y: 2, z: 0 }); run(4, him); assert.equal(knock({ x: 0.5, y: 1, z: 0 }), false); run(5, him); assert.equal(shut()[3], 0, 'a second press brings it down')
  knock({ x: 0, y: 2, z: 0 }); run(50, him); assert.equal(shut()[3], 0, 'nobody keeps it open for ever')
})

test('more shutters than there are places: the one that has been open longest makes room, and nothing goes past its end', () => {
  closed(); for (let i = 0; i < SHUTTERS + 2; i++) { knock({ x: 10 * i, y: 2, z: 0 }); run(1, { x: 10 * i, z: 2 }) }
  const xs = Array.from({ length: SHUTTERS }, (_, i) => shut()[4 * i]).sort((a, b) => a - b); assert.deepEqual(xs, Array.from({ length: SHUTTERS }, (_, i) => 10 * (i + 2)))
  for (let i = 0; i < 6000; i++) { visit({ x: 20, z: 2 }, 1 / 60); for (let k = 0; k < SHUTTERS; k++) assert.ok(shut()[4 * k + 3] >= 0 && shut()[4 * k + 3] <= 1) }
})

test('doors see him a moment late, at once after a jump, and nobody when he is not there', () => {
  closed(); visit({ x: 5, z: 5 }, 1 / 60); const g = touched.uGuest.value; assert.ok(Math.abs(g.x - 5) < 1e-6)
  visit({ x: 6, z: 5 }, 1 / 60); assert.ok(touched.uGuest.value.x > 5 && touched.uGuest.value.x < 5.2); run(2, { x: 6, z: 5 }); assert.ok(Math.abs(touched.uGuest.value.x - 6) < 0.01)
  visit(null, 1 / 60); assert.ok(touched.uGuest.value.x > 1e5)
  sky.t.value = 10; assert.equal(touched.uGuest.value.w, 0); inside.from = 9.4; assert.ok(Math.abs(touched.uGuest.value.w - 0.5) < 1e-6); inside.from = 1e9
})

test('the sheet: nothing lies over anything else, and it is there at the size the shader reads', () => {
  const src = read('src/station/city/shops.ts'), py = read('station/city/shops_pack.py'), at = JSON.parse(`[${/tops: \[([^\]]+)\]/.exec(src)![1]}]`) as number[], across = JSON.parse(`[${/across: \[([^\]]+)\]/.exec(src)![1]}]`) as number[]
  const size = ['room', 'window', 'mid', 'body'].map((k) => JSON.parse(`[${new RegExp(`${k}: \\[([^\\]]+)\\]`).exec(src)![1]}]`) as number[]), n = [16, 16, 16, 32]
  size.forEach(([w, h], i) => { const end = at[i] + Math.ceil(n[i] / across[i]) * h; assert.ok(end <= (at[i + 1] ?? 4096) && w * across[i] <= 4096); assert.match(py, new RegExp(`\\(${w}, ${h}, ${at[i]}, ${across[i]}, ${n[i]}\\)`)) })
  const f = readFileSync('public/city/shops.ktx2'), v = new DataView(f.buffer, f.byteOffset); assert.equal(v.getUint32(20, true), 4096); assert.equal(v.getUint32(24, true), 4096); assert.equal(v.getUint32(40, true), 13, 'with smaller copies, or it glitters far away'); assert.ok(f.length < 2e6)
})

test('a pressed sign never flashes more than three times in a second, whatever part one looks at', () => {
  const flashes = (at: (t: number) => number) => { let worst = 0; const turns: number[] = []; let was = at(0), top = was, low = was, up = 0; for (let t = 0; t < WHOLE + 1; t += 1 / 120) { const v = at(t); top = Math.max(top, v); low = Math.min(low, v); if (up !== -1 && top - v > 0.1) { turns.push(t); up = -1; low = v } else if (up !== 1 && v - low > 0.1) { turns.push(t); up = 1; top = v } was = v; worst = Math.max(worst, turns.filter((q) => t - q < 1).length) } return worst / 2 }
  for (let j = 0; j < PIECES; j++) { assert.ok(flashes((t) => level(j, t)) <= 2); assert.ok(flashes((t) => level(j, t, true)) <= 1); for (let t = 0; t < 7; t += 0.01) assert.ok(level(j, t) >= 0 && level(j, t) < 1.2); assert.ok(Math.abs(level(j, WHOLE) - 1) < 0.001); assert.equal(level(j, 2.2), 0) }
  assert.ok(flashes((t) => [0, 1, 2, 3].reduce((a, j) => a + level(j, t), 0) / 4) <= 3)
  for (let t = 0.02; t < 7; t += 0.01) assert.ok(Math.abs(level(0, t, true) - level(0, t - 0.01, true)) < 0.03, 'without a jump for those who asked for less movement')
})

test('three in a row put the street out, it comes back from one end, and all is as it was', () => {
  const s = new Switches(); assert.equal(s.step(0.1), false); assert.equal(s.press(4), 'sign'); assert.equal(s.press(4), null); s.step(0.5); assert.equal(s.press(5), 'sign'); s.step(0.5); assert.equal(s.press(6), 'street'); assert.equal(s.press(7), null)
  let dark = 0, last = -1e9; for (let i = 0; i < 600; i++) { s.step(1 / 60); if (s.front < -1e5) dark += 1 / 60; else if (dark && s.front < 1e5 && s.front > -1e5) { assert.ok(s.front >= last); last = s.front } }
  assert.ok(dark > 1.5 && dark < 2.2); assert.equal(s.front, 1e6); assert.equal(s.busy.length, 0); assert.equal(s.step(0.1), false); assert.equal(s.press(4), 'sign')
  s.reset(); assert.equal(s.step(0.1), true, 'once more, to put the light back'); assert.equal(s.step(0.1), false)
  const slow = new Switches(); for (let i = 0; i < 9; i++) { assert.equal(slow.press(i), 'sign'); for (let k = 0; k < 80; k++) slow.step(0.1); assert.ok(slow.busy.length < BUSY) }
})
