import test from 'node:test'
import assert from 'node:assert/strict'
import { between, MOMENTS, parts, POSTS, type Act } from '../src/station/city/acts.ts'

test('every moment belongs to one thing somebody does, and none is missing', () => {
  const p = parts(128), all = Object.values(p).flatMap((q) => Array.from({ length: q.n }, (_, i) => q.at + i)).sort((a, b) => a - b)
  assert.deepEqual(all, Array.from({ length: MOMENTS }, (_, i) => 128 + i))
  assert.ok(MOMENTS <= 128, 'no more room on the graphics card than the walks took in full digits')
})

test('a pose never jumps, at the end of a round either', () => {
  const p = parts(0), at = { a: 0, b: 0, k: 0 }
  for (const [name, q] of Object.entries(p)) {
    let was: number | null = null
    for (let i = 0; i <= 2000; i++) {
      between(q, i / 1000, at)
      assert.ok(at.a >= q.at && at.a < q.at + q.n && at.b >= q.at && at.b < q.at + q.n && at.k >= 0 && at.k <= 1, name)
      const now = at.a - q.at + (at.b === q.at && at.a !== q.at ? at.k : (at.b - at.a) * at.k)
      if (was !== null) { const d = Math.abs(now - was), step = q.round ? Math.min(d, q.n - d) : d; assert.ok(step < 0.1, `${name} jumps by ${step}`) }
      was = now
    }
  }
})

test('people in a scene do not stand in each other', () => {
  POSTS.forEach((p, i) => POSTS.slice(i + 1).forEach((q) => assert.ok(Math.hypot(p.x - q.x, p.z - q.z) > 0.65, `${i}`)))
})

test('whoever takes a picture has somebody or the water before the lens', () => {
  const of = (act: Act) => POSTS.filter((p) => p.act === act)
  for (const p of of('photo')) {
    const to = of('pose').filter((q) => Math.hypot(p.x - q.x, p.z - q.z) < 5)
    for (const q of to) { const a = Math.atan2(q.x - p.x, q.z - p.z) - p.face; assert.ok(Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) < 0.3, 'they are in the picture'); assert.ok(Math.cos(q.face - p.face) < -0.9, 'and face it') }
    if (!to.length) assert.ok(Math.cos(p.face) > 0.8, 'the harbour lies towards +z')
  }
})
