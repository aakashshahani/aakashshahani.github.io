import test from 'node:test'
import assert from 'node:assert/strict'
import { AGAIN, Bumps, recoil, REST, shove } from '../src/station/bump.ts'

const him = { x: 0, z: 0 }
test('walking into somebody is a bump, brushing past or standing by them is not', () => {
  const ahead = { x: 0.1, z: 0.5 }
  assert.equal(new Bumps().touch(ahead, him, 0, 1.5), true)
  assert.equal(new Bumps().touch(ahead, him, 0, 0.3), false, 'hardly moving')
  assert.equal(new Bumps().touch(ahead, him, 0, -1.5), false, 'walking away')
  assert.equal(new Bumps().touch(ahead, him, 1.5, 0), false, 'past them')
})
test('the shoulder that is hit is the one on their side', () => {
  const b = new Bumps(); b.touch({ x: 0.3, z: 0.4 }, him, 0, 1.5); assert.equal(b.him!.side, 1, 'facing +z, +x is his left')
  const c = new Bumps(); c.touch({ x: -0.3, z: 0.4 }, him, 0, 1.5); assert.equal(c.him!.side, -1)
})
test('never twice within a few seconds, and the same person not for a long time', () => {
  const b = new Bumps(), one = { x: 0, z: 0.5 }, two = { x: 0.1, z: 0.5 }, at: [number, string][] = []
  for (let t = 0; t < 60; t += 1 / 60) { b.step(1 / 60); if (b.touch(one, him, 0, 1.5)) at.push([t, 'one']); if (b.touch(two, him, 0, 1.5)) at.push([t, 'two']) }
  assert.ok(at.length > 3)
  at.slice(1).forEach(([t], i) => assert.ok(t - at[i][0] >= REST - 0.05, `${t - at[i][0]} s apart`))
  for (const n of ['one', 'two']) { const own = at.filter(([, m]) => m === n); own.slice(1).forEach(([t], i) => assert.ok(t - own[i][0] >= AGAIN - 0.05)) }
})
test('a shove comes and goes without a jump, and the step back is half a step', () => {
  let was = 0, most = 0, back = 0
  for (let t = 0; t < 1.5; t += 1 / 120) { const k = shove(t); assert.ok(Math.abs(k - was) < 0.12); was = k; most = Math.max(most, k); back += recoil(t) / 120 }
  assert.equal(was, 0); assert.ok(most > 0.98)
  assert.ok(back < -0.2 && back > -0.45, `${back} m`)
})
