import { Spell } from '../breath.ts'
import * as THREE from 'three'
import { GRIP, Hand, HELD } from '../hands.ts'
import type { Person } from '../people'

/** What the people in the street do besides walking: chat, take a picture, pose for one, tai chi by the water. Like their
 * steps, each is worked out once with the full body and kept bone by bone; the graphics card goes from one moment to the next. */

export type Act = 'stand' | 'talk' | 'photo' | 'pose' | 'taichi' | 'slow' | 'run' | 'read' | 'cup' | Sudden
/** What somebody does all of a sudden, and is done with in a few seconds: the arms come up, do it, and go down again. */
export type Sudden = 'wave' | 'hail' | 'point' | 'gasp' | 'flinch' | 'nod'
/** where each starts among the moments written down, how many there are, how long they last, and whether they go round
 * (or there and back again). `up`: how many of them are the way there */
export interface Part { at: number; n: number; secs: number; round: boolean; up: number }
const LIST: [Act, number, number, boolean, number?][] = [['stand', 4, 2.6, false], ['talk', 24, 5, false], ['photo', 3, 2.6, false], ['pose', 3, 2.6, false], ['taichi', 26, 14, true], ['slow', 24, 0, true], ['run', 20, 0, true],
  ['wave', 5, 0.3, false, 2], ['hail', 5, 0.36, false, 2], ['point', 3, 1, false, 2], ['gasp', 3, 1, false, 2], ['flinch', 2, 1, false, 1], ['nod', 2, 1, false, 1], ['read', 2, 2.6, false], ['cup', 2, 2.6, false]]
export const MOMENTS = LIST.reduce((a, [, n]) => a + n, 0)
export function parts(from: number) {
  const o = {} as Record<Act, Part>; let at = from
  for (const [name, n, secs, round, up = 0] of LIST) { o[name] = { at, n, secs, round, up }; at += n }
  return o
}
/** Which two moments lie on either side of this time, and how far it is from one to the other. */
export function between(p: Part, t: number, out: { a: number; b: number; k: number }) {
  const n = p.n, u = ((t % 1) + 1) % 1
  if (p.round) { const f = u * n, i = Math.floor(f) % n; out.a = p.at + i; out.b = p.at + ((i + 1) % n); out.k = f - Math.floor(f) }
  else { const f = (1 - Math.abs(u * 2 - 1)) * (n - 1), i = Math.min(n - 2, Math.floor(f)); out.a = p.at + i; out.b = p.at + i + 1; out.k = f - i }
  return out
}
/** Seconds from arms down to there, and the same back. */
export const RISE: Record<Sudden, number> = { wave: 0.42, hail: 0.46, point: 0.48, gasp: 0.4, flinch: 0.17, nod: 0.26 }
/** How long such a thing takes from beginning to end, with so many swings of the hand: it always ends the way it began. */
export const whole = (name: Sudden, times: number) => { const p = LIST.find((q) => q[0] === name)!; return RISE[name] * 2 + (name === 'wave' || name === 'hail' ? p[2] * 2 * times : times) }
/** The same as `between` for these: `t` seconds after it began, with `left` seconds to go. */
export function sudden(p: Part, rise: number, t: number, left: number, out: { a: number; b: number; k: number }) {
  const g = Math.max(0, Math.min(1, Math.min(t, left) / rise))
  if (g < 1) { const f = g * g * (3 - 2 * g) * p.up, i = Math.min(p.up - 1, Math.floor(f)); out.a = p.at + i; out.b = p.at + i + 1; out.k = f - i; return out }
  const n = p.n - p.up; if (n < 2) { out.a = out.b = p.at + p.up; out.k = 0; return out }
  const f = (0.5 - 0.5 * Math.cos(((t - rise) / p.secs) * Math.PI)) * (n - 1), i = Math.min(n - 2, Math.floor(f)); out.a = p.at + p.up + i; out.b = out.a + 1; out.k = f - i
  return out
}

/** Where the hands go for it, for a body that looks along z with its left along x: the wrist, which way the fingers point, and the palm. */
export interface Arm { i: 0 | 1; at: THREE.Vector3; to: THREE.Vector3; palm: THREE.Vector3; grip: keyof typeof GRIP }
const ARM: [Arm, Arm] = ([0, 1] as const).map((i) => ({ i, at: new THREE.Vector3(), to: new THREE.Vector3(), palm: new THREE.Vector3(), grip: 'flat' as Arm['grip'] })) as [Arm, Arm]
/** `s`: where in its swing the hand is, from 0 to 1. Writes over what it returned last time. */
export function arms(name: Sudden | 'shy', s: number): Arm[] {
  const [l, r] = ARM, w = s * 2 - 1; l.grip = r.grip = 'flat'
  if (name === 'wave' || name === 'shy') { // beside the face; a shy one no higher than the chest
    const low = name === 'shy'; r.at.set(low ? -0.23 - 0.022 * w : -0.33 - 0.05 * w, low ? 1.33 : 1.5, low ? 0.27 : 0.2); r.to.set(-(low ? 0.2 : 0.3) * w, 1, 0.12); r.palm.set(0.1, 0, 1); return [r]
  }
  if (name === 'hail') { for (const a of ARM) { const k = a.i ? -1 : 1; a.at.set(k * 0.36 + 0.07 * w, 1.73, 0.13); a.to.set(k * 0.12 + 0.34 * w, 1, 0.02); a.palm.set(0, 0, 1) } return ARM }
  if (name === 'point') { r.at.set(-0.15, 1.44, 0.52); r.to.set(0.03, 0.1, 1); r.palm.set(0.4, -1, 0); r.grip = 'point'; return [r] }
  if (name === 'gasp') { r.at.set(-0.085, 1.385, 0.185); r.to.set(0.42, 0.9, -0.12); r.palm.set(0.1, 0, -1); r.grip = 'tray'; return [r] }
  if (name === 'flinch') { for (const a of ARM) { const k = a.i ? -1 : 1; a.at.set(k * 0.18, 1.19, 0.23); a.to.set(-k * 0.12, 1, 0.25); a.palm.set(-k * 0.9, 0, 0.75); a.grip = 'tray' } return ARM }
  return []
}

const SPOT = new THREE.Matrix4()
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

/** Something held before the chest in the right hand: where the wrist goes from the neck of somebody a metre and a half up to there, which way the fingers and the palm, and where
 * the thing lies: out of the palm, along the fingers. A telephone lies in the hand with its face up to theirs, a cup stands in it. */
const HOLD = {
  phone: { at: [-0.055, -0.27, 0.285], to: [0.30, 0.62, 0.62], palm: [0.22, 0.50, -0.80], off: 0.022, on: 0.098 },
  cup: { at: [-0.135, -0.33, 0.245], to: [0.42, 0.16, 0.90], palm: [0.93, 0.05, -0.36], off: 0.052, on: 0.080 },
} as const
/** Raise the right arm of this body to hold it, over whatever else it does; what comes back says where the thing is then. */
export function raise(p: Person, grip: Hand | null, what: keyof typeof HOLD, out: THREE.Matrix4) {
  const bone = (n: string) => p.body.getObjectByName(`Bip01_${n}`)!, h = HOLD[what], X = new THREE.Vector3(), to = new THREE.Vector3().fromArray(h.to).normalize(), palm = new THREE.Vector3().fromArray(h.palm), neck = bone('Neck').getWorldPosition(new THREE.Vector3()), k = neck.y / 1.5
  palm.addScaledVector(to, -palm.dot(to)).normalize()
  const hand = bone('R_Hand'); limb(bone('R_UpperArm'), bone('R_Forearm'), hand, X.fromArray(h.at).multiplyScalar(k).add(neck), new THREE.Vector3(-0.38, -1, -0.25)); grip?.close(to, palm, GRIP[what])
  hand.getWorldPosition(X).addScaledVector(palm, h.off).addScaledVector(to, h.on)
  if (what === 'cup') out.makeTranslation(X); else out.makeBasis(new THREE.Vector3().crossVectors(to, palm), to, palm).setPosition(X)
}
/** Those bones as they are now, to be put back afterwards. */
export function kept(p: Person) { const l: [THREE.Object3D, THREE.Quaternion][] = []; p.body.getObjectByName('Bip01_R_UpperArm')!.traverse((o) => { l.push([o, o.quaternion.clone()]) }); return () => { for (const [o, q] of l) o.quaternion.copy(q); p.root.updateMatrixWorld(true) } }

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
  const spell = new Spell()
  const each = function* (q: Part, name: string, more?: (i: number) => void) { still(name); for (let i = 0; i < q.n; i++) { if (spell.over) { yield; spell.start() } here(); if (more) { bones.forEach((b, j) => { was[j][0].copy(b.quaternion); was[j][1].copy(b.position) }); more(i) } write(q.at + i); if (more) bones.forEach((b, j) => { b.quaternion.copy(was[j][0]); b.position.copy(was[j][1]) }); m.animate(q.secs / (q.round ? q.n : q.n - 1)) } }
  yield* each(to.stand, idle); yield
  yield* each(to.talk, way.talk); yield
  const grips = [Hand.of(p.body, 0), Hand.of(p.body, 1)]
  yield* each(to.photo, idle, () => { for (const i of [0, 1]) { const k = i ? -1 : 1; limb(...arm(i), X.set(k * HELD.out, HELD.up, HELD.ahead), Y.set(k * 0.75, -1, 0)); grips[i]?.close(X.set(-k * HELD.in, HELD.over, HELD.on), Y.set(-k, 0, 0), GRIP.phone) } })
  for (const [q, what] of [[to.read, 'phone'], [to.cup, 'cup']] as const) yield* each(q, idle, () => raise(p, grips[1], what, SPOT))
  m.face.smile = 1.15
  // two fingers up beside the face, as everybody here does the moment a lens comes up
  yield* each(to.pose, idle, () => {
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
  // all of a sudden: the arms from where they hang, a little out on the way, to where they go
  const tilt = (o: THREE.Object3D, by: number) => { const [q, w, up] = Q; q.setFromAxisAngle(Y.set(1, 0, 0), by); o.getWorldQuaternion(w); o.parent!.getWorldQuaternion(up); o.quaternion.copy(up.invert().multiply(w.premultiply(q))); o.updateMatrixWorld(true) }
  for (const [name, smile] of [['wave', 1.15], ['hail', 1.3], ['nod', 0.9], ['point', 0], ['gasp', 0], ['flinch', 0]] as const) {
    const q = to[name]; m.face.smile = smile
    yield* each(q, idle, (i) => {
      const f = Math.min(1, name === 'nod' ? i : (i + 0.3) / (q.up + 0.3)), swing = i > q.up ? (i - q.up) / (q.n - 1 - q.up) : 0
      if (name === 'flinch') { tilt(bone('Spine1'), 0.13 * f); tilt(bone('Head'), 0.16 * f) }
      if (name === 'nod') tilt(bone('Head'), 0.3 * f)
      if (f > 0) for (const a of arms(name, swing)) {
        const k = a.i ? -1 : 1, own = arm(a.i), b = Math.sin(Math.PI * f); own[2].getWorldPosition(X).lerp(a.at, f); X.x += k * 0.05 * b; X.z += 0.13 * b
        limb(...own, X, Y.set(k * (name === 'gasp' ? 0.45 : 0.6), -1, -0.15)); if (f > 0.4) grips[a.i]?.close(a.to, a.palm, GRIP[a.grip], f)
      }
    })
  }
  m.face.smile = 0; yield
  // tai chi, the cloud hands: the weight goes slowly from leg to leg, and the hands circle past the face one after the other
  const feet = (['L', 'R'] as const).map((s) => bone(`${s}_Foot`)), hips = bone('Pelvis'), sole = [new THREE.Quaternion(), new THREE.Quaternion()], at = [new THREE.Vector3(), new THREE.Vector3()]
  yield* each(to.taichi, idle, (i) => {
    const a = (i / to.taichi.n) * Math.PI * 2, sway = Math.sin(a), [, , , , , , , v] = V, spine = bone('Spine1')
    feet.forEach((f, j) => { f.getWorldQuaternion(sole[j]); f.getWorldPosition(at[j]); at[j].x = j ? -0.25 : 0.25 })
    hips.getWorldPosition(v); v.x += sway * 0.105; v.y -= 0.115 + 0.02 * Math.cos(a * 2); hips.position.copy(hips.parent!.worldToLocal(v)); hips.updateMatrixWorld(true)
    const [q, w, up] = Q; q.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, sway * 0.42); spine.getWorldQuaternion(w); spine.parent!.getWorldQuaternion(up); spine.quaternion.copy(up.invert().multiply(q.multiply(w))); spine.updateMatrixWorld(true)
    ;(['L', 'R'] as const).forEach((s, j) => { limb(bone(`${s}_Thigh`), bone(`${s}_Calf`), feet[j], at[j], X.set(j ? -0.35 : 0.35, 0, 1)); feet[j].parent!.getWorldQuaternion(up); feet[j].quaternion.copy(up.invert().multiply(sole[j])); feet[j].updateMatrixWorld(true) })
    for (const j of [0, 1]) { const k = j ? -1 : 1, b = a * -k + (j ? Math.PI : 0); limb(...arm(j), X.set(sway * 0.17 + k * 0.10 + Math.sin(b) * 0.20, 1.10 - 0.24 * Math.cos(b), 0.43 + 0.04 * Math.sin(b)), Y.set(k, -0.8, -0.1)) }
  })
  yield
  // and two more ways to walk: in no hurry at all, and late for the ferry
  const gait = function* (q: Part, pace: number) {
    m.speed = pace; for (let i = 0; i < 90; i++) m.animate(1 / 60)
    let was = m.stride, k = 0, time = 0
    for (let i = 0; i < 2000 && m.stride >= was - 0.5; i++) { was = m.stride; m.animate(0.002); if (spell.over) { yield; spell.start() } }
    was = m.stride
    while (k < q.n && time < 4) { if (m.stride >= k / q.n || m.stride < was - 0.5) { here(); write(q.at + k++) } was = m.stride; m.animate(0.002); time += 0.002; if (spell.over) { yield; spell.start() } }
    const from = m.stride; for (let i = 0; i < 2000 && m.stride >= from - 0.5; i++) { m.animate(0.002); time += 0.002; if (spell.over) { yield; spell.start() } }
    return pace * time
  }
  const slow = yield* gait(to.slow, way.slow); yield
  const run = yield* gait(to.run, p.woman ? 1.6 : 2.5)
  still(idle)
  return { slow, run }
}

/** Somebody's place in a scene: where, facing which way, doing what. */
export interface Post { kind: number; x: number; z: number; face: number; act: Act; /** they talk among themselves, in turns */ set?: number; late?: number }
/** Scenes that stay where they are, near where he comes by. */
export const POSTS: Post[] = [
  // friends at the railing: one takes the picture, two put up two fingers
  { kind: 13, x: -155.6, z: 178.6, face: 0, act: 'photo' }, { kind: 3, x: -155.95, z: 182.0, face: Math.PI + 0.1, act: 'pose' }, { kind: 1, x: -155.3, z: 182.1, face: Math.PI - 0.1, act: 'pose', late: 0.4 },
  // three who have run into each other
  { kind: 9, x: -160.4, z: 151.0, face: 1.35, act: 'talk', set: 1 }, { kind: 6, x: -159.1, z: 151.5, face: -2.3, act: 'stand', set: 1 }, { kind: 12, x: -159.3, z: 150.1, face: -0.75, act: 'stand', set: 1 },
  // the evening class on the square, a teacher in front
  { kind: 2, x: -106.0, z: 154.2, face: 0, act: 'taichi' }, { kind: 5, x: -108.6, z: 156.9, face: Math.PI, act: 'taichi', late: 0.012 }, { kind: 11, x: -106.1, z: 157.1, face: Math.PI, act: 'taichi', late: 0.02 },
  { kind: 10, x: -103.7, z: 156.8, face: Math.PI, act: 'taichi', late: 0.031 }, { kind: 2, x: -107.4, z: 159.1, face: Math.PI, act: 'taichi', late: 0.026 }, { kind: 12, x: -104.9, z: 159.2, face: Math.PI, act: 'taichi', late: 0.043 },
  // and one who wants the skyline without anybody in it
  { kind: 1, x: -170.5, z: 182.2, face: 0.12, act: 'photo', late: 0.3 },
]
