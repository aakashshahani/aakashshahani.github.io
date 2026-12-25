import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { down, Feet, GAIT, reachOf, type Gaiter } from '../src/station/feet.ts'

/** Hips, two legs and nothing else, standing on the ground and looking along z. */
function body() {
  const root = new THREE.Group(), bone = (name: string, on: THREE.Object3D, x: number, y: number, z: number) => { const b = new THREE.Bone(); b.name = `Bip01_${name}`; b.position.set(x, y, z); on.add(b); return b }
  const bones = [bone('Pelvis', root, 0, 0.92, 0)], legs = [1, -1].map((s) => {
    const n = s > 0 ? 'L' : 'R', thigh = bone(`${n}_Thigh`, bones[0], 0.09 * s, 0, 0), calf = bone(`${n}_Calf`, thigh, 0, -0.41, 0), foot = bone(`${n}_Foot`, calf, 0, -0.404, 0), toe = bone(`${n}_Toe0`, foot, 0, -0.1, 0.138)
    bones.push(thigh, calf, foot, toe); return { thigh, calf, foot, toe }
  })
  root.updateMatrixWorld(true)
  const skin = new THREE.SkinnedMesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial()); root.add(skin); skin.bind(new THREE.Skeleton(bones))
  return { root, legs, at: (o: THREE.Object3D) => { root.updateMatrixWorld(true); return o.getWorldPosition(new THREE.Vector3()) } }
}
const still = (): Gaiter => ({ pos: new THREE.Vector3(), heading: 0, spin: 0, speed: 0, size: 1, gait: { go: 0, phase: 0, gaits: [GAIT.walk], much: [1], reach: 1 } })
const DT = 1 / 60
/** A plain walk: thighs that swing, a knee that bends on the way forward. `off`: how much too fast the legs are for the pace. */
function walk(b: ReturnType<typeof body>, m: Gaiter, feet: Feet, secs: number, off: number, high: (z: number) => number, each: (i: number, held: boolean) => void) {
  for (let t = 0; t < secs; t += DT) {
    feet.off()
    m.speed = 1.35; m.gait.go = 1; m.gait.phase = (m.gait.phase + DT / 1.07) % 1; m.pos.z += m.speed * DT; m.pos.y += (high(m.pos.z) - m.pos.y) * Math.min(1, DT * 14)
    b.legs.forEach((l, i) => {
      const at = (m.gait.phase - GAIT.walk[i * 2] + 2) % 1, held = at < 0.55, k = held ? 1 - (2 * at) / 0.55 : -Math.cos(((at - 0.55) / 0.45) * Math.PI)
      l.thigh.rotation.x = -k * 0.42 * off - (held ? 0 : 0.35 * Math.sin(((at - 0.55) / 0.45) * Math.PI)); l.calf.rotation.x = held ? 0.05 : 0.05 + 0.9 * Math.sin(((at - 0.55) / 0.45) * Math.PI); l.foot.rotation.x = -l.thigh.rotation.x - l.calf.rotation.x
    })
    b.root.position.copy(m.pos); feet.step(DT, m, (_x, z) => high(z)); [0, 1].forEach((i) => each(i, down(i, m.gait.phase, m.gait.gaits, m.gait.much)))
  }
}

test('walking there is always a foot down, running there is a moment with none', () => {
  for (const [n, g] of Object.entries(GAIT)) {
    let none = 0; for (let p = 0; p < 1; p += 0.005) if (!down(0, p, [g], [1]) && !down(1, p, [g], [1])) none++
    assert.equal(none > 0, n === 'run', n)
  }
  // half way from one gait to the other, across the turn of the clock as well
  assert.ok(down(0, 0.995, [GAIT.slow, GAIT.walk], [0.5, 0.5])); assert.ok(!down(0, 0.96, [GAIT.slow, GAIT.walk], [0.5, 0.5])); assert.ok(down(0, 0.6, [GAIT.slow, GAIT.walk], [0.5, 0.5]))
})
test('slow steps and steps on stairs are shorter, none longer than recorded', () => {
  let was = 0; for (let v = 0; v < 3; v += 0.05) { const r = reachOf(v, 0); assert.ok(r >= was && r <= 1 && r >= 0.3); assert.ok(reachOf(v, 0.5) < r); was = r }
})
for (const [name, high, most] of [['on the flat', () => 0, 0.015], ['on stairs', (z: number) => Math.max(0, Math.floor((z - 1) / 0.3) + 1) * 0.16, 0.02]] as const) test(`a foot that carries weight stays put ${name}, though the legs are a tenth too fast`, () => {
  const b = body(), m = still(), feet = new Feet(b.root), from: (THREE.Vector3 | null)[] = [null, null], since = [0, 0]; let n = 0
  walk(b, m, feet, 6, 1.1, high, (i, held) => {
    const l = b.legs[i], ball = b.at(l.toe), hip = b.at(l.thigh), knee = b.at(l.calf), ankle = b.at(l.foot)
    assert.ok(hip.distanceTo(ankle) < 0.993 * (hip.distanceTo(knee) + knee.distanceTo(ankle)), 'no knee is pulled straight')
    if (!held) { from[i] = null; since[i] = 0; return }
    if (++since[i] < 3) return
    from[i] ??= ball.clone(); n++
    if (since[i] < 28) assert.ok(Math.hypot(ball.x - from[i]!.x, ball.z - from[i]!.z) < most, `${name}: ${ball.z - from[i]!.z}`)
  })
  assert.ok(n > 200)
})
test('the legs are given back exactly as the recording had them', () => {
  const b = body(), m = still(), feet = new Feet(b.root), all = b.legs.flatMap((l) => [l.thigh, l.calf, l.foot])
  let was: number[][] = []; const now = () => [...all.map((o) => o.quaternion.toArray() as number[]), b.root.children[0].position.toArray()]
  walk(b, m, feet, 1.3, 1, () => 0, () => {}); const laid = now(); feet.off(); was = now(); assert.notDeepEqual(laid, was)
  b.legs.forEach((l) => { assert.equal(l.thigh.rotation.y, 0); assert.ok(Math.abs(l.thigh.rotation.x + l.calf.rotation.x + l.foot.rotation.x) < 1e-9) }); assert.deepEqual(was.at(-1), [0, 0.92, 0])
})
test('turning on the spot he lifts one foot at a time, soon, and ends with both where they belong', () => {
  const b = body(), m = still(), feet = new Feet(b.root); let first = -1, both = 0
  for (let i = 0; i < 90; i++) {
    feet.off(); m.spin = i < 30 ? 3.2 : 0; m.heading += m.spin * DT; b.root.rotation.y = m.heading; feet.step(DT, m, null)
    const up = b.legs.map((l) => b.at(l.toe).y > 0.02); if (up[0] && up[1]) both++; if (first < 0 && (up[0] || up[1])) first = up[0] ? i : 999
  }
  assert.equal(both, 0); assert.ok(first >= 0 && first < 9, `the left one first, after ${first} pictures`)
  for (const l of b.legs) { const a = b.at(l.foot), t = b.at(l.toe); assert.ok(Math.abs(Math.atan2(t.x - a.x, t.z - a.z) - m.heading) < 0.14) }
})
test('somebody else gets the legs within a tenth of a second', () => {
  const b = body(), m = still(), feet = new Feet(b.root); feet.step(DT, m, null)
  for (let i = 0; i < 12; i++) { feet.off(); m.heading += 0.03; b.root.rotation.y = m.heading; feet.step(DT, m, null) }
  for (let i = 0; i < 6; i++) { feet.off(); feet.step(DT, m, null, false) }
  for (const l of b.legs) assert.deepEqual(l.thigh.quaternion.toArray(), [0, 0, 0, 1])
})
