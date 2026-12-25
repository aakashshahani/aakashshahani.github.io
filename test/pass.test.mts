import test from 'node:test'
import assert from 'node:assert/strict'
import { APART, pass, type Body } from '../src/station/aside.ts'

/** Both walk towards the far end of their own line, minding the other. Returns how near they came. */
function meet(a: { x: number; z: number; h: number; go: number }, b: { x: number; z: number; h: number; go: number }, secs = 9) {
  const w = [a, b].map((q) => ({ ...q, u: Math.sin(q.h) * q.go, v: Math.cos(q.h) * q.go })) as (Body & { h: number; go: number })[]
  let near = 9
  for (let t = 0; t < secs; t += 1 / 30) {
    const next = w.map((q, i) => {
      const out = { left: 0, keep: 1 }, fx = Math.sin(q.h), fz = Math.cos(q.h)
      if (q.go > 0) pass(q.x, q.z, fx, fz, q.go, w[1 - i], out)
      const g = q.go * out.keep
      return { u: fx * g + fz * out.left, v: fz * g - fx * out.left }
    })
    w.forEach((q, i) => { q.u = next[i].u; q.v = next[i].v; q.x += q.u / 30; q.z += q.v / 30 })
    near = Math.min(near, Math.hypot(w[0].x - w[1].x, w[0].z - w[1].z))
  }
  return { near, w }
}

test('two who come head on pass each other', () => {
  for (const off of [-0.6, -0.3, -0.05, 0, 0.05, 0.3, 0.6]) {
    const { near, w } = meet({ x: 0, z: 0, h: 0, go: 1.3 }, { x: off, z: 9, h: Math.PI, go: 1.2 })
    assert.ok(near > 0.55, `${near.toFixed(2)} m apart, ${off} off the line`)
    assert.ok(w[0].z > 7, 'and get to where they were going')
  }
})

test('a quicker one goes round a slower one', () => {
  const { near, w } = meet({ x: 0, z: 0, h: 0, go: 1.7 }, { x: 0.05, z: 2, h: 0, go: 1 })
  assert.ok(near > 0.5, near.toFixed(2)); assert.ok(w[0].z > w[1].z)
})

test('somebody standing is walked round', () => {
  for (const off of [-0.4, 0, 0.4]) { const { near } = meet({ x: 0, z: 0, h: 0.4, go: 1.3 }, { x: Math.sin(0.4) * 5 + off, z: Math.cos(0.4) * 5, h: 0, go: 0 }); assert.ok(near > 0.55, near.toFixed(2)) }
})

test('paths that cross do not meet', () => {
  for (const z of [3, 4, 5]) { const { near } = meet({ x: 0, z: 0, h: 0, go: 1.3 }, { x: -4, z, h: Math.PI / 2, go: 1.3 }); assert.ok(near > 0.42, `${near.toFixed(2)} at ${z}`) }
})

test('whoever is well to the side, behind, or walking away changes nothing', () => {
  for (const o of [{ x: 1.2, z: 2, u: 0, v: 0 }, { x: 0, z: -1, u: 0, v: 1.6 }, { x: 0, z: 2, u: 0, v: 1.5 }]) {
    const out = { left: 0, keep: 1 }; pass(0, 0, 0, 1, 1.3, o, out); assert.deepEqual(out, { left: 0, keep: 1 })
  }
  assert.ok(APART < 0.9)
})
