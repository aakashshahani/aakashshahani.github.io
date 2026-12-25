// The typhoon (src/station/city/gale.ts, route.ts): its course, its signals, and the camera's way through the streets
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { gunzipSync } from 'node:zlib'
import { bytes, read } from './kit.mts'
import { course, drag, HOISTS, HURRICANE, SIGNALS, stage, STRIKES, SURGE, WHOLE } from '../src/station/city/gale.ts'
import { along } from '../src/station/city/route.ts'
import { FIELD } from '../src/station/city/light.ts'

const every = (step: number, f: (s: number) => void) => { for (let s = 0; s <= WHOLE + 1e-6; s += step) f(s) }

test('the storm begins and ends with everything as it was', () => {
  for (const s of [0, WHOLE]) { const q = course(s); for (const k of ['blow', 'eye', 'rise', 'crest', 'out', 'light'] as const) assert.equal(q[k], 0, `${k} at ${s} s`); assert.equal(q.rain, false); assert.equal(q.signal, '') }
  every(0.05, (s) => { const q = course(s); for (const k of ['hoist', 'blow', 'eye', 'rise', 'crest', 'out', 'light'] as const) assert.ok(q[k] >= 0 && q[k] <= 1, `${k} is ${q[k]} at ${s} s`) })
  assert.ok(Math.max(...Array.from({ length: 680 }, (_, i) => course(i / 10).blow)) > 0.99)
})

test('it never flashes more than three times within a second', () => {
  const rises: number[] = []; let was = 0, down = true
  every(0.01, (s) => { const { light } = course(s); if (light > was + 0.1 && down) { rises.push(s); down = false } if (light < was) down = true; was = light })
  assert.equal(rises.length, STRIKES.length * 2)
  for (const s of rises) assert.ok(rises.filter((r) => r >= s && r < s + 1).length <= 3, `flashes around ${s.toFixed(1)} s`)
})

test('the wind only turns while there is none', () => {
  let was = course(0).turned, turns = 0
  every(0.01, (s) => { const q = course(s); if (q.turned !== was) { turns++; assert.equal(q.blow, 0) } was = q.turned })
  assert.equal(turns, 1)
})

test('the signals go up in the order the Observatory issues them', () => {
  const up = HOISTS.map(([, id]) => id)
  assert.deepEqual(up, ['1', '3', '8ne', '9', '10', '8sw', '3', ''])
  for (const id of up) if (id) assert.match(SIGNALS[id].lamps, /^[wgr]{3}$/)
  assert.equal(SIGNALS[10].lamps, 'rgr')
  every(0.1, (s) => { if (stage(s) >= 1 && stage(s) <= 3) assert.equal(course(s).signal, '10', `at ${s.toFixed(1)} s`) })
})

test('the numbers on the card are the ones the water is worked out with', () => {
  assert.ok(Math.abs(HURRICANE * 3.6 - 118) < 1e-9)
  assert.ok(Math.abs(drag(HURRICANE) - (1.15 * 0.002 * HURRICANE ** 2) / 1025) < 1e-12, 'the drag is capped, as in highwater')
  assert.ok(Math.abs(drag(10) - (1.15 * 0.00142 * 100) / 1025) < 1e-12)
  assert.ok(Math.abs(1.25 + SURGE + 0.146 - 3.88) < 1e-9, 'the sea rises to the level of 16 September 2018')
  const card = read('src/station/Typhoon.tsx'); assert.match(card, /118 km\/h/); assert.match(card, /Quarry Bay in Typhoon Mangkhut in 2018/)
})

test('the camera goes round the buildings, not through them', () => {
  const raw = bytes('public/city/tall.gz'), b = raw[0] === 0x1f ? gunzipSync(raw) : raw, n = FIELD.w * FIELD.d, tall = new Float32Array(n)
  for (let z = 0; z < FIELD.d; z++) for (let x = 0, v = 0; x < FIELD.w; x++) { const i = z * FIELD.w + x; v = (v + (b[i] | (b[n + i] << 8))) & 0xffff; tall[i] = v / 50 }
  let was = along(0).p
  every(0.05, (s) => {
    const { p, t } = along(s)
    for (const a of [-2, 0, 2]) for (const c of [-2, 0, 2]) { const h = tall[Math.floor(p[2] + c - FIELD.z) * FIELD.w + Math.floor(p[0] + a - FIELD.x)]; assert.ok(p[1] > h + 0.6, `at ${s.toFixed(1)} s it is at ${p.map((v) => v.toFixed(0))}, where something ${h.toFixed(1)} m tall stands`) }
    assert.ok(Math.hypot(p[0] - was[0], p[1] - was[1], p[2] - was[2]) < 3.2, `it leaps at ${s.toFixed(1)} s`); was = p
    assert.ok(Math.hypot(t[0] - p[0], t[2] - p[2]) > 4, 'it looks somewhere')
  })
})
