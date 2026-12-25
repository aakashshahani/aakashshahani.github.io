import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { claps, Legs, rising, SEAT, SIGN, sitting, strength, type Sign } from '../src/station/poses.ts'

test('he sits down and gets up without a jump, and ends where the other begins', () => {
  for (const [way, long] of [[sitting, SEAT.down], [rising, SEAT.up]] as const) {
    let was = way(0)
    for (let t = 0; t <= long + 0.1; t += 1 / 60) { const h = way(t); assert.ok(Math.abs(h.back - was.back) < 0.04 && Math.abs(h.low - was.low) < 0.04 && Math.abs(h.bow - was.bow) < 0.04); was = h }
    assert.ok(was.over); assert.ok(was.bow < 0.001, 'the back is straight again')
  }
  const down = sitting(9), up = rising(0)
  assert.deepEqual([down.back, down.low, ...down.feet], [up.back, up.low, ...up.feet])
  assert.deepEqual([sitting(0).back, sitting(0).low, ...sitting(0).feet], [rising(9).back, rising(9).low, ...rising(9).feet])
  for (let t = 0; t < SEAT.down; t += 1 / 60) { const [l, r] = sitting(t).feet; assert.ok(!(l > 0.1 && l < 0.9 && r > 0.1 && r < 0.9), 'one foot is always on the ground') }
})
test('every gesture begins and ends with the arms where they were', () => {
  for (const s of Object.keys(SIGN) as Sign[]) {
    assert.equal(strength(s, 0), 0); assert.equal(strength(s, SIGN[s].long), 0); assert.equal(strength(s, SIGN[s].long / 2), 1)
    let was = 0; for (let t = 0; t < SIGN[s].long; t += 1 / 60) { const k = strength(s, t); assert.ok(Math.abs(k - was) < 0.07, s); was = k }
  }
  let n = 0; for (let t = 0; t < 2; t += 1 / 60) if (claps(t, t + 1 / 60)) n++
  assert.equal(n, 3)
})
test('the legs reach the ground from a lower hip, and are given back as they were', () => {
  const body = new THREE.Group(), feet: THREE.Object3D[] = []
  for (const [s, x] of [['L', 0.1], ['R', -0.1]] as const) {
    let on: THREE.Object3D = body
    for (const [n, y] of [['Thigh', 0.9], ['Calf', -0.42], ['Foot', -0.4]] as const) { const o = new THREE.Object3D(); o.name = `Bip01_${s}_${n}`; o.position.set(n === 'Thigh' ? x : 0, y, 0); on.add(o); on = o }
    feet.push(on)
  }
  body.updateMatrixWorld(true)
  const legs = new Legs(body), to = [0, 1].map((i) => legs.ankle(i, new THREE.Vector3())), was = feet.map((f) => f.getWorldQuaternion(new THREE.Quaternion()))
  body.position.y = -0.45; body.updateMatrixWorld(true)
  legs.step(to, new THREE.Vector3(0, 0, 1), new THREE.Vector3(1, 0, 0), [0, 0])
  feet.forEach((f, i) => { const p = f.getWorldPosition(new THREE.Vector3()); assert.ok(p.distanceTo(to[i]) < 0.005); assert.ok(f.getWorldQuaternion(new THREE.Quaternion()).angleTo(was[i]) < 0.01, 'soles stay flat'); assert.ok(f.parent!.getWorldPosition(p).z > 0.2, 'knees bend forward') })
  legs.off(); feet.forEach((f) => assert.ok(f.parent!.quaternion.angleTo(new THREE.Quaternion()) < 1e-6))
})
