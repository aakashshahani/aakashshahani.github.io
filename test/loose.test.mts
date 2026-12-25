import test from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { Hung, pick, ware } from '../src/station/loose.ts'

test('what hangs swings when pushed, comes back, and then is left alone', () => {
  const q = new Hung(0, 4, 0, 0.26, 0.66)
  assert.ok(!q.moving)
  q.push(1)
  let far = 0, t = 0
  while (q.moving && t < 30) { far = Math.max(far, Math.abs(q.step(1 / 60))); t += 1 / 60 }
  assert.ok(far > 0.2 && far < 0.55, `${far}`); assert.ok(t > 2 && t < 10, `${t} s`); assert.equal(q.angle, 0)
  for (let i = 0; i < 20; i++) q.push(1)
  for (let i = 0; i < 600; i++) assert.ok(Math.abs(q.step(1 / 60)) <= 0.55)
})
test('a press finds the nearest thing it passes through, or nothing', () => {
  const near = new Hung(0, 0, 3, 0.3, 0.5), far = new Hung(0, 0, 6, 0.3, 0.5), eye = { x: 0, y: 0, z: 0 }
  assert.equal(pick([far, near], eye, { x: 0, y: 0, z: 1 }), near)
  assert.equal(pick([far, near], eye, { x: 0, y: 1, z: 0 }), null)
})
test('there is less of each of the new things after some of it has gone', () => {
  const mat = (c: string) => new THREE.MeshStandardMaterial({ color: c })
  const some = (all: THREE.Object3D[]) => (much: number) => all.forEach((o, i) => { o.visible = i < Math.ceil(all.length * much - 0.001) })
  const seen: number[] = []
  const bitten = () => (much: number) => { seen.push(much) }
  for (const what of ['lemon', 'toast', 'noodles'] as const) {
    const g = new THREE.Group(), left = ware(what, g, mat, bitten, some), count = () => g.children.filter((o) => o.visible).length, all = count()
    assert.ok(all > 3, what)
    left(0.5); left(0)
    if (what === 'noodles') assert.equal(count(), all - 6)
    for (const o of g.children) o.traverse((m) => { if (m instanceof THREE.Mesh && m.geometry.getAttribute('position')) assert.ok([...m.geometry.getAttribute('position').array].every(Number.isFinite), what) })
  }
  assert.deepEqual(seen, [0.5, 0])
})
