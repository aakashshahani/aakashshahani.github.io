import * as THREE from 'three'
import { GRIP, Hand, HELD } from '../hands.ts'
import type { Person } from '../people'

/** What the people in the street do besides walking: chat, take a picture, pose for one, tai chi by the water. Like their
 * steps, each is worked out once with the full body and kept bone by bone; the graphics card goes from one moment to the next. */

export type Act = 'stand' | 'talk' | 'photo' | 'pose' | 'taichi' | 'slow' | 'run'
/** where each starts among the moments written down, how many there are, how long they last, and whether they go round
 * (or there and back again) */
export interface Part { at: number; n: number; secs: number; round: boolean }
const LIST: [Act, number, number, boolean][] = [['stand', 8, 2.6, false], ['talk', 32, 5, false], ['photo', 6, 2.6, false], ['pose', 6, 2.6, false], ['taichi', 28, 14, true], ['slow', 24, 0, true], ['run', 20, 0, true]]
export const MOMENTS = LIST.reduce((a, [, n]) => a + n, 0)
export function parts(from: number) {
  const o = {} as Record<Act, Part>; let at = from
  for (const [name, n, secs, round] of LIST) { o[name] = { at, n, secs, round }; at += n }
  return o
}
/** Which two moments lie on either side of this time, and how far it is from one to the other. */
export function between(p: Part, t: number, out: { a: number; b: number; k: number }) {
  const n = p.n, u = ((t % 1) + 1) % 1
  if (p.round) { const f = u * n, i = Math.floor(f) % n; out.a = p.at + i; out.b = p.at + ((i + 1) % n); out.k = f - Math.floor(f) }
  else { const f = (1 - Math.abs(u * 2 - 1)) * (n - 1), i = Math.min(n - 2, Math.floor(f)); out.a = p.at + i; out.b = p.at + i + 1; out.k = f - i }
  return out
}

const V = Array.from({ length: 8 }, () => new THREE.Vector3()), Q = Array.from({ length: 4 }, () => new THREE.Quaternion())
/** Turn a bone so that what hangs from it points somewhere else. */
function aim(o: THREE.Object3D, tip: THREE.Object3D, to: THREE.Vector3) {
  const [a, b, c] = V, [q, w, up] = Q
  o.getWorldPosition(a); tip.getWorldPosition(b)
  q.setFromUnitVectors(b.sub(a).normalize(), c.copy(to).sub(a).normalize())
  o.getWorldQuaternion(w); o.parent!.getWorldQuaternion(up)
  o.quaternion.copy(up.invert().multiply(q.multiply(w))); o.updateMatrixWorld(true)
}
/** Two bones that end at `to`, the joint between them towards `out`. */
function limb(top: THREE.Object3D, mid: THREE.Object3D, end: THREE.Object3D, to: THREE.Vector3, out: THREE.Vector3) {
  const [, , , from, m, e, dir, side] = V
  top.getWorldPosition(from); mid.getWorldPosition(m); end.getWorldPosition(e)
  const l1 = from.distanceTo(m), l2 = m.distanceTo(e), d = Math.min(l1 + l2 - 0.004, from.distanceTo(to)); dir.copy(to).sub(from).normalize()
  const along = (l1 * l1 - l2 * l2 + d * d) / (2 * d), off = Math.sqrt(Math.max(0, l1 * l1 - along * along))
  side.copy(out).addScaledVector(dir, -out.dot(dir)).normalize()
  aim(top, mid, side.multiplyScalar(off).addScaledVector(dir, along).add(from)); aim(mid, end, to)
}

const WAY = { men: { talk: 'talk', slow: 1.012 }, women: { talk: 'ftalk', slow: 0.88 } }
/** the phone while a picture is taken, as the one who takes it has it before them */
export const PHONE = new THREE.Matrix4().compose(new THREE.Vector3(0, 1.565, 0.43), new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.05, 0, 0)), new THREE.Vector3(1, 1, 1))

/** Go through all of it with this body; `write` keeps the pose it has each time. Returns metres for each pair of steps.
 * It stops after each part, so that a picture can be drawn in between. */
export function* perform(p: Person, to: Record<Act, Part>, write: (row: number) => void) {
  const m = p.move, bone = (n: string) => p.body.getObjectByName(`Bip01_${n}`)!, way = p.woman ? WAY.women : WAY.men
  const arm = (i: number) => { const s = i ? 'R' : 'L'; return [bone(`${s}_UpperArm`), bone(`${s}_Forearm`), bone(`${s}_Hand`)] as const }
  const still = (name: string) => { m.speed = 0; m.rest(name); for (let i = 0; i < 60; i++) m.animate(1 / 60) }
  const here = () => { p.place(); p.root.updateMatrixWorld(true) }, X = new THREE.Vector3(), Y = new THREE.Vector3(), idle = p.woman ? 'fidle' : 'idle'
  // whatever is laid over a recording comes off again, because the recording does not touch a bone that holds still
  const bones: THREE.Object3D[] = []; p.body.traverse((o) => { if (o instanceof THREE.Bone) bones.push(o) })
  const was = bones.map(() => [new THREE.Quaternion(), new THREE.Vector3()] as const)
  const each = (q: Part, name: string, more?: (i: number) => void) => { still(name); for (let i = 0; i < q.n; i++) { here(); if (more) { bones.forEach((b, j) => { was[j][0].copy(b.quaternion); was[j][1].copy(b.position) }); more(i) } write(q.at + i); if (more) bones.forEach((b, j) => { b.quaternion.copy(was[j][0]); b.position.copy(was[j][1]) }); m.animate(q.secs / (q.round ? q.n : q.n - 1)) } }
  each(to.stand, idle); yield
  each(to.talk, way.talk); yield
  const grips = [Hand.of(p.body, 0), Hand.of(p.body, 1)]
  each(to.photo, idle, () => { for (const i of [0, 1]) { const k = i ? -1 : 1; limb(...arm(i), X.set(k * HELD.out, HELD.up, HELD.ahead), Y.set(k * 0.75, -1, 0)); grips[i]?.close(X.set(-k * HELD.in, HELD.over, HELD.on), Y.set(-k, 0, 0), GRIP.phone) } })
  m.face.smile = 1.15
  // two fingers up beside the face, as everybody here does the moment a lens comes up
  each(to.pose, idle, () => {
    const i = p.woman ? 0 : 1, k = i ? -1 : 1, s = i ? 'R' : 'L'; limb(...arm(i), X.set(k * 0.25, 1.38, 0.16), Y.set(k * 0.6, -1, -0.15))
    // the palm to the front: fingers up, the index on the side of the face
    const f = (n: string) => bone(`${s}_Finger${n}`), hand = bone(`${s}_Hand`), [q, w, up] = Q, turn = (o: THREE.Object3D, by: THREE.Quaternion) => { o.getWorldQuaternion(w); o.parent!.getWorldQuaternion(up); o.quaternion.copy(up.invert().multiply(w.premultiply(by))); o.updateMatrixWorld(true) }
    aim(hand, f('2'), hand.getWorldPosition(X).add(Y.set(k * 0.03, 0.3, 0.02)))
    f('1').getWorldPosition(X).sub(f('4').getWorldPosition(Y)); turn(hand, q.setFromAxisAngle(Y.set(0, 1, 0), Math.atan2(X.z, X.x) + (k > 0 ? Math.PI : 0)))
    // ring finger and little finger down into the palm, the thumb over them
    for (const n of ['3', '4']) for (const [j, by] of [['', 1.35], ['1', 1.6], ['2', 1.0]] as const) { const o = f(n + j); if (o) turn(o, q.setFromAxisAngle(Y.set(1, 0, 0), by)) }
    for (const [n, by] of [['1', -k * 0.16], ['2', k * 0.12]] as const) turn(f(n), q.setFromAxisAngle(Y.set(0, 0, 1), -by))
    const thumb = f('0'), end = f('01') ?? thumb; if (end !== thumb) { f('3').getWorldPosition(X).add(Y.set(0, -0.012, 0.035)); aim(thumb, end, X); const last = f('02'); if (last) aim(end, last, X.add(Y.set(k * 0.03, 0, 0))) }
  })
  m.face.smile = 0; yield
  // tai chi, the cloud hands: the weight goes slowly from leg to leg, and the hands circle past the face one after the other
  const feet = (['L', 'R'] as const).map((s) => bone(`${s}_Foot`)), hips = bone('Pelvis'), sole = [new THREE.Quaternion(), new THREE.Quaternion()], at = [new THREE.Vector3(), new THREE.Vector3()]
  each(to.taichi, idle, (i) => {
    const a = (i / to.taichi.n) * Math.PI * 2, sway = Math.sin(a), [, , , , , , , v] = V, spine = bone('Spine1')
    feet.forEach((f, j) => { f.getWorldQuaternion(sole[j]); f.getWorldPosition(at[j]); at[j].x = j ? -0.25 : 0.25 })
    hips.getWorldPosition(v); v.x += sway * 0.105; v.y -= 0.115 + 0.02 * Math.cos(a * 2); hips.position.copy(hips.parent!.worldToLocal(v)); hips.updateMatrixWorld(true)
    const [q, w, up] = Q; q.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, sway * 0.42); spine.getWorldQuaternion(w); spine.parent!.getWorldQuaternion(up); spine.quaternion.copy(up.invert().multiply(q.multiply(w))); spine.updateMatrixWorld(true)
    ;(['L', 'R'] as const).forEach((s, j) => { limb(bone(`${s}_Thigh`), bone(`${s}_Calf`), feet[j], at[j], X.set(j ? -0.35 : 0.35, 0, 1)); feet[j].parent!.getWorldQuaternion(up); feet[j].quaternion.copy(up.invert().multiply(sole[j])); feet[j].updateMatrixWorld(true) })
    for (const j of [0, 1]) { const k = j ? -1 : 1, b = a * -k + (j ? Math.PI : 0); limb(...arm(j), X.set(sway * 0.17 + k * 0.10 + Math.sin(b) * 0.20, 1.10 - 0.24 * Math.cos(b), 0.43 + 0.04 * Math.sin(b)), Y.set(k, -0.8, -0.1)) }
  })
  yield
  // and two more ways to walk: in no hurry at all, and late for the ferry
  const gait = (q: Part, pace: number) => {
    m.speed = pace; for (let i = 0; i < 90; i++) m.animate(1 / 60)
    let was = m.stride, k = 0, time = 0
    for (let i = 0; i < 2000 && m.stride >= was - 0.5; i++) { was = m.stride; m.animate(0.002) }
    was = m.stride
    while (k < q.n && time < 4) { if (m.stride >= k / q.n || m.stride < was - 0.5) { here(); write(q.at + k++) } was = m.stride; m.animate(0.002); time += 0.002 }
    const from = m.stride; for (let i = 0; i < 2000 && m.stride >= from - 0.5; i++) { m.animate(0.002); time += 0.002 }
    return pace * time
  }
  const slow = gait(to.slow, way.slow); yield
  const run = gait(to.run, p.woman ? 1.6 : 2.5)
  still(idle)
  return { slow, run }
}

/** Somebody's place in a scene: where, facing which way, doing what. */
export interface Post { kind: number; x: number; z: number; face: number; act: Act; /** they talk among themselves, in turns */ set?: number; late?: number }
/** Scenes that stay where they are, near where he comes by. */
export const POSTS: Post[] = [
  // friends at the railing: one takes the picture, two put up two fingers
  { kind: 5, x: -155.6, z: 178.6, face: 0, act: 'photo' }, { kind: 2, x: -155.95, z: 182.0, face: Math.PI + 0.1, act: 'pose' }, { kind: 1, x: -155.3, z: 182.1, face: Math.PI - 0.1, act: 'pose', late: 0.4 },
  // three who have run into each other
  { kind: 7, x: -160.4, z: 151.0, face: 1.35, act: 'talk', set: 1 }, { kind: 6, x: -159.1, z: 151.5, face: -2.3, act: 'stand', set: 1 }, { kind: 3, x: -159.3, z: 150.1, face: -0.75, act: 'stand', set: 1 },
  // the evening class on the square, a teacher in front
  { kind: 4, x: -106.0, z: 154.2, face: 0, act: 'taichi' }, { kind: 1, x: -108.6, z: 156.9, face: Math.PI, act: 'taichi', late: 0.012 }, { kind: 3, x: -106.1, z: 157.1, face: Math.PI, act: 'taichi', late: 0.02 },
  { kind: 5, x: -103.7, z: 156.8, face: Math.PI, act: 'taichi', late: 0.031 }, { kind: 4, x: -107.4, z: 159.1, face: Math.PI, act: 'taichi', late: 0.026 }, { kind: 1, x: -104.9, z: 159.2, face: Math.PI, act: 'taichi', late: 0.043 },
  // and one who wants the skyline without anybody in it
  { kind: 0, x: -170.5, z: 182.2, face: 0.12, act: 'photo', late: 0.3 },
]
