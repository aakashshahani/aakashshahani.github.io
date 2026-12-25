// People keep out of the space between the camera and him, and nobody near by wears the same
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { aside, blocks, double, outfit, WEAR, type Dressed, type View } from '../src/station/aside.ts'

/** One walker against him, small step by small step: how long they stood in the picture, and how near the lens they came. */
function meet(x: number, z: number, u: number, v: number, him: number) {
  const q: View = { cx: 0.3, cz: -3, hx: 0, hz: 0, vx: 0, vz: him }, out = { x: 0, z: 0, side: 0 }, dt = 1 / 60
  let bad = 0, near = 99, a = Math.atan2(u, v)
  for (let t = 0; t < 14; t += dt) {
    let gx = u, gz = v
    if (aside(x, z, u, v, q, out)) { gx = out.x; gz = out.z }
    const want = Math.atan2(gx, gz), turn = Math.atan2(Math.sin(want - a), Math.cos(want - a)), s = Math.hypot(gx, gz) * (0.45 + 0.55 * Math.max(0, Math.cos(turn)))
    a += Math.max(-4.5 * dt, Math.min(4.5 * dt, turn)); x += Math.sin(a) * s * dt; z += Math.cos(a) * s * dt
    q.cz += him * dt; q.hz += him * dt
    if (blocks(x, z, q)) bad += dt
    near = Math.min(near, Math.hypot(x - q.cx, z - q.cz))
  }
  return { bad, near }
}

test('whoever comes towards him, from behind or across keeps out of the picture', () => {
  let n = 0
  for (const him of [0, 1.52]) for (const x of [-1.2, -0.5, 0, 0.2, 0.7, 1.4]) for (const [z, u, v] of [[12, 0, -1.3], [9, 0.3, -1.2], [-12, 0, 1.45], [16, 0, 0.6]]) {
    const { bad, near } = meet(x, z, u, v, him); n++
    assert.equal(bad, 0, `in the picture for ${bad.toFixed(2)} s from ${x}, ${z}, he goes ${him}`)
    assert.ok(near > 1.5, `${near.toFixed(2)} m from the lens from ${x}, ${z}, he goes ${him}`)
  }
  for (const him of [0, 1.52]) for (const z of [-6, -3, -1.5, 0, 2, 5]) for (const s of [-1, 1]) {
    const { bad } = meet(s * 7, z, -s * 1.3, 0, him); n++
    assert.ok(bad < 0.05, `crossing, ${bad.toFixed(2)} s in the picture from ${s * 7}, ${z}, he goes ${him}`)
  }
  assert.equal(n, 72)
})

test('nobody who is out of the picture comes back on its very edge', () => {
  const q: View = { cx: 0, cz: -3, hx: 0, hz: 0, vx: 0, vz: 0 }
  assert.ok(blocks(0.3, -1.5, q)); assert.ok(!blocks(0.6, -1.0, q)); assert.ok(blocks(0.6, -1.0, q, true)); assert.ok(!blocks(1.8, -2, q, true))
})

test('a street of 120 people has no two alike near each other', () => {
  let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647, all: Dressed[] = []
  for (let i = 0; i < 120; i++) { const w = { kind: i % 8, dye: 0, x: r() * 120, z: r() * 80 }; w.dye = outfit(w, all, i); all.push(w) }
  assert.equal(all.filter((w) => double(w, all, 25)).length, 0)
  assert.ok(new Set(all.map((w) => w.dye)).size === WEAR.length, 'every colour is worn')
})
