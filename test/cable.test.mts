import { gunzipSync } from 'node:zlib'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { along, BUDDHA, cabin, heading, LEGS, LENGTH, look, MARKS, off, POSTS, read, RIDE, rope, SUN, veil } from '../src/station/cableway.ts'

test('the line is as long as the real one, 5.7 km', () => { assert.ok(Math.abs(LENGTH - 5700) < 100, String(LENGTH)) })
test('the rope passes over every tower at its height, and hangs lower between them', () => {
  POSTS.forEach((p, i) => { if (p.kind === 'tower') assert.ok(Math.abs(rope(MARKS[i]) - p.y) < 4, `${i}: ${rope(MARKS[i])}`) })
  const a = MARKS[4], b = MARKS[5], mid = rope((a + b) / 2)
  assert.ok(mid < (POSTS[4].y + POSTS[5].y) / 2 - 20 && mid > POSTS[4].y)
})
test('the ride goes forwards only, never jumps outside a cloud, and lasts less than a minute', () => {
  assert.ok(RIDE >= 45 && RIDE <= 60)
  for (let t = 0; t < RIDE - 0.05; t += 0.05) {
    const d = along(t + 0.05) - along(t)
    assert.ok(d >= 0, `back at ${t}`)
    if (d > 6) assert.equal(veil(t + 0.05), 1, `seen to jump at ${t}`)
  }
  assert.ok(veil(0) === 0 && veil(RIDE) === 0)
})
test('nothing turns with a jerk: the cabin, or the view', () => {
  const turn = (a: number, b: number) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)))
  for (let s = 640; s < LENGTH - 2; s++) assert.ok(turn(heading(s + 1), heading(s)) < 0.12, `at ${s}`)
  for (let t = 0; t < RIDE; t += 0.05) { const a = look(t), b = look(t + 0.05); assert.ok(Math.abs(a.yaw - b.yaw) < 0.06 && Math.abs(a.pitch - b.pitch) < 0.06 && Math.abs(a.fov - b.fov) < 1.2, `at ${t}`) }
})
test('the sun is down over the bay and up above the cloud', () => { assert.ok(read(SUN, 5) < 0 && read(SUN, 14) > 0.04 && read(SUN, RIDE) < 0.2) })
test('the two ropes run side by side, and off() finds the line again', () => {
  const u = cabin(3000), d = cabin(3000, false), [e, s] = off(u.x, u.z)
  assert.ok(Math.abs(Math.hypot(u.x - d.x, u.z - d.z) - 8.4) < 0.01 && Math.abs(e - 4.2) < 0.01 && Math.abs(s - 3000) < 0.1)
})
test('the Buddha is ahead and to the left on the last two stretches', () => {
  for (const t of [36, 40, 50]) { const c = cabin(along(t)), b = Math.atan2(BUDDHA.x - c.x, BUDDHA.z - 52 - c.z), a = Math.atan2(Math.sin(b - c.a), Math.cos(b - c.a)); assert.ok(a > 0 && a < 1.3, `${t}: ${a}`) }
  assert.equal(LEGS[0].t, 0)
})

/** The finest of the three height grids, read back the way the page reads it. */
const near = (() => {
  const b = gunzipSync(readFileSync('public/station/cable/land.bin')), w = 561, h = 541, n = w * h, y = new Float32Array(n); let v = 0, first = 0
  for (let i = 0; i < n; i++) { const z = b[i] | (b[n + i] << 8), d = (z >>> 1) ^ -(z & 1); if (i % w === 0) { first += d; v = first } else v += d; y[i] = v / 20 }
  return (x: number, z: number) => { const i = Math.round((2800 - x) / 10), j = Math.round((2600 - z) / 10); return i < 0 || j < 0 || i >= w || j >= h ? NaN : y[j * w + i] }
})()

test('the cabin clears the real ground all the way', () => {
  let low = Infinity, at = 0, n = 0
  for (let s = MARKS[3] + 30; s < LENGTH - 40; s += 5) for (const up of [true, false]) {
    if (Math.abs(s - MARKS[8]) < 30) continue // through the hall at the top of the hill
    const c = cabin(s, up), g = near(c.x, c.z); if (Number.isNaN(g)) continue
    n++; if (c.y - g < low) { low = c.y - g; at = s }
  }
  assert.ok(n > 1000, `only ${n} places looked at`)
  assert.ok(low > 4, `only ${low.toFixed(1)} m of air at ${at}`)
})
test('what the ride downloads stays small', () => {
  const all = readdirSync('public/station/cable').reduce((a, f) => a + statSync(`public/station/cable/${f}`).size, 0)
  assert.ok(all < 2e6, `${all} bytes`)
})
