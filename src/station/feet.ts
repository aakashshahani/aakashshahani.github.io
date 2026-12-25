import * as THREE from 'three'

/** Feet that stay where they were put. A foot is held to its spot in the room for as long as it carries weight, rolling
 * from the heel to the ball; between two spots it goes the way the recording has it. Each foot finds its own height on
 * steps, kerbs and slopes, and the hips come down as far as the lower one needs. Standing, whoever turns or was stopped in
 * the middle of a stride puts their feet right, one after the other. It is laid over the recording and taken off again
 * before the next picture, and somebody sitting, crouching or being carried does without. */

/** When each foot carries weight, in parts of a pair of steps: left on, left off, right on, right off. */
export type Gait = [number, number, number, number]
export const GAIT: Record<string, Gait> = {
  slow: [0.97, 0.66, 0.52, 0.155], walk: [0.01, 0.56, 0.5, 0.045], run: [0.07, 0.42, 0.65, 0.89],
  fslow: [0.98, 0.62, 0.48, 0.12], fwalk: [0, 0.53, 0.51, 0.06],
}
const round = (x: number) => x - Math.floor(x)
/** Is this foot (0 left, 1 right) down? Between two recordings, half way between the two. */
export function down(i: number, phase: number, gaits: Gait[], much: number[]) {
  const first = gaits[0]; let on = first[i * 2], off = first[i * 2 + 1], all = much[0]
  for (let j = 1; j < gaits.length; j++) if (much[j] > 0) { // round the clock by the shorter way
    const k = much[j] / (all += much[j]), near = (a: number, b: number) => a + (round(b - a + 0.5) - 0.5) * k
    on = near(on, gaits[j][i * 2]); off = near(off, gaits[j][i * 2 + 1])
  }
  return round(phase - on) < round(off - on)
}
/** How long the steps are against the recorded ones: short when slow and on stairs, and more of them. */
export const reachOf = (v: number, steep: number) => Math.min(1, Math.max(0.3, Math.sqrt(v / 0.95))) / (1 + 0.9 * Math.min(0.7, steep))
const wrap = (a: number) => a - Math.PI * 2 * Math.round(a / (Math.PI * 2))
const ease = (x: number) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x) }

type V = THREE.Vector3; type Q = THREE.Quaternion
interface Level { ground: number; rise: number } // how high the floor is, and how fast that changes
interface Foot extends Level {
  bones: THREE.Object3D[] // thigh, calf, foot
  toe: THREE.Object3D; heel: V // the heel, as the foot has it
  hip: V; knee: V; end: V; q: Q[] // as recorded, this picture: where the bones begin and end, and how they are turned
  ankle: V; ball: V; back: V // the same for the foot, with the length of the steps put right
  down: boolean; much: number // much: how long it has been down, 0 to 1
  roll: number; at: V; yaw: number // held by the ball, 0, or the heel, 1; where; and which way he faced
  off: V; twist: number // away from the recording
  t: number; long: number; from: V; was: number // a step in place
  most: number // how far hip and ankle may be apart: 97 in a hundred of the leg, or as far as in the recording
}
/** What it needs to know of whoever has the feet. */
export interface Gaiter { pos: V; heading: number; spin: number; speed: number; size: number; gait: { go: number; phase: number; gaits: Gait[]; much: number[]; reach: number } }

const UP = new THREE.Vector3(0, 1, 0), SOLE = 0.006, TWIST = 0.95
const v = Array.from({ length: 6 }, () => new THREE.Vector3()), q = Array.from({ length: 5 }, () => new THREE.Quaternion())

/** Up or down to there without a jerk. */
const settle = (f: Level, to: number, w: number, dt: number) => {
  const d = f.ground - to, g = (f.rise + w * d) * dt, e = Math.exp(-w * dt)
  f.ground = to + (d + g) * e; f.rise = (f.rise - w * g) * e
}

export class Feet {
  /** how steep the ground is, for the length of the steps */
  steep = 0
  private root: THREE.Object3D
  private stem: THREE.Object3D[] = [] // from below the root to whatever the legs hang from
  private pelvis!: THREE.Object3D
  private feet: Foot[] = []
  private was: [THREE.Object3D, Q][] = []
  private high = new THREE.Vector3()
  private laid = false
  private live = false
  private k = 1
  private dip = 0
  private rest = 0
  private walks = false
  private hips: Level = { ground: 0, rise: 0 }
  private last = new THREE.Vector3()

  /** `root` carries the body; its own parent is the room. */
  constructor(root: THREE.Object3D) {
    this.root = root
    let sk: THREE.Skeleton | undefined
    root.traverse((o) => { if (o instanceof THREE.SkinnedMesh) sk ??= o.skeleton })
    const bone = (n: string) => root.getObjectByName(`Bip01_${n}`), legs = ['L', 'R'].map((s) => ['Thigh', 'Calf', 'Foot', 'Toe0'].map((n) => bone(`${s}_${n}`)))
    const pelvis = bone('Pelvis')
    if (!sk || !pelvis || legs.some((l) => l.some((o) => !o))) return
    this.pelvis = pelvis
    for (let o = legs[0][0]!.parent; o && o !== root; o = o.parent) this.stem.unshift(o)
    if (!this.stem.includes(pelvis)) return
    for (const l of legs) {
      const [thigh, calf, foot, toe] = l as THREE.Object3D[], inv = (o: THREE.Object3D) => sk!.boneInverses[sk!.bones.indexOf(o as THREE.Bone)]
      const a = new THREE.Vector3().setFromMatrixPosition(inv(foot).clone().invert()), b = new THREE.Vector3().setFromMatrixPosition(inv(toe).clone().invert())
      const heel = a.clone().sub(b).setY(0).normalize().multiplyScalar(0.055).add(a).setY(b.y).applyMatrix4(inv(foot)) // as modelled he stands flat on the ground
      const n = () => new THREE.Vector3()
      this.feet.push({ bones: [thigh, calf, foot], toe, heel, hip: n(), knee: n(), end: n(), ankle: n(), ball: n(), back: n(), q: Array.from({ length: 4 }, () => new THREE.Quaternion()), down: true, much: 1, roll: 0, at: n(), yaw: 0, off: n(), twist: 0, ground: 0, rise: 0, t: -1, long: 0.2, from: n(), was: 0, most: 1 })
      for (const o of [thigh, calf, foot]) this.was.push([o, new THREE.Quaternion()])
    }
  }
  /** As the recording left them, for the recording to go on from. */
  off() {
    if (!this.laid) { this.live = false; return } // somebody else has had the legs meanwhile
    this.laid = false
    for (const [o, w] of this.was) o.quaternion.copy(w)
    this.pelvis.position.copy(this.high)
  }
  /** Which foot a walk begins with, 0 left or 1 right: the one on the side he turns to, or the one further back. */
  first(turn: number) {
    if (Math.abs(turn) > 0.35 || !this.live) return turn > 0 ? 0 : 1
    const s = Math.sin(this.rest), c = Math.cos(this.rest), ahead = this.feet.map((f) => (f.ankle.x + f.off.x) * s + (f.ankle.z + f.off.z) * c)
    return ahead[0] < ahead[1] ? 0 : 1
  }

  /** The ankles are there just now, put there by something else: from there on. */
  from(ankles: V[], m: Gaiter, high: ((x: number, z: number) => number) | null | undefined) { if (this.feet.length < 2) return; this.live = false; this.start = ankles; this.step(0, m, high); this.start = null }
  private start: V[] | null = null

  /** Where everything is as recorded, in the room. Not by way of the world matrices, which are a picture behind. */
  private read() {
    const [p, a] = v, [r] = q
    p.copy(this.root.position); r.copy(this.root.quaternion); let s = this.root.scale.x
    const on = (o: THREE.Object3D) => { p.add(a.copy(o.position).multiplyScalar(s).applyQuaternion(r)); r.multiply(o.quaternion); s *= o.scale.x }
    let hang = 1; const over = q[1]
    for (const o of this.stem) { if (o === this.pelvis) { over.copy(r); hang = s } on(o) }
    const sp = v[2].copy(p), sr = q[2].copy(r), ss = s
    for (const f of this.feet) {
      p.copy(sp); r.copy(sr); s = ss; f.q[0].copy(sr)
      on(f.bones[0]); f.hip.copy(p); f.q[1].copy(r)
      on(f.bones[1]); f.knee.copy(p); f.q[2].copy(r)
      on(f.bones[2]); f.end.copy(p); f.ankle.copy(p); f.q[3].copy(r)
      f.ball.copy(f.toe.position).multiplyScalar(s).applyQuaternion(r).add(p); f.back.copy(f.heel).multiplyScalar(s).applyQuaternion(r).add(p)
    }
    return hang
  }
  /** A spot of the sole (the ball, 0, or the heel, 1) with what has been changed so far. */
  private spot(f: Foot, roll: number, to: V) { return to.copy(roll ? f.back : f.ball).sub(f.ankle).applyAxisAngle(UP, f.twist).add(f.ankle).add(f.off) }
  private hold(f: Foot, heading: number) {
    f.roll = f.back.y < f.ball.y - 0.012 ? 1 : 0; this.spot(f, f.roll, f.at); f.yaw = heading + f.twist; f.t = -1; f.down = true
  }

  /** After the recording and wherever the body has been put. `on`: false for as long as something else moves the legs. */
  step(dt: number, m: Gaiter, high: ((x: number, z: number) => number) | null | undefined, on = true) {
    if (this.feet.length < 2) return
    if (this.live && this.last.distanceToSquared(m.pos) > 1) this.live = false // put somewhere else
    this.last.copy(m.pos)
    this.k = this.live ? THREE.MathUtils.clamp(this.k + (on ? dt : -dt) / 0.08, 0, 1) : on ? 1 : 0
    if (this.k <= 0) { this.live = false; return }
    const hang = this.read(), floor = m.pos.y, { go, phase, gaits, much, reach } = m.gait, walks = this.walks = go > (this.walks ? 0.5 : 0.001), size = m.size
    const s = Math.sin(m.heading), c = Math.cos(m.heading), [A, B] = v
    // the floor there; a parapet beside him or the quay's edge is no step, a stair has something half way
    const level = (x: number, z: number) => {
      if (!high) return floor
      const y = high(x, z), by = y - floor; if (Math.abs(by) < 0.22) return y
      const half = (high((x + m.pos.x) / 2, (z + m.pos.z) / 2) - floor) / by; return Math.abs(by) < Math.min(0.75, Math.hypot(x - m.pos.x, z - m.pos.z)) && half > 0.2 && half < 0.95 ? y : floor
    }
    this.rest = m.heading
    // shorter steps: both feet nearer to under him
    if (reach < 1) for (const f of this.feet) { const by = ((f.ankle.x - m.pos.x) * s + (f.ankle.z - m.pos.z) * c) * (reach - 1) * go; for (const p of [f.ankle, f.ball, f.back]) { p.x += s * by; p.z += c * by } }
    if (!this.live) { this.dip = 0; this.hips.ground = floor; this.hips.rise = 0; this.feet.forEach((f, i) => { f.off.set(0, 0, 0); if (this.start) f.off.copy(this.start[i]).sub(f.ankle).setY(0); f.twist = 0; f.ground = floor; f.rise = 0; f.much = 1; this.hold(f, m.heading) }) }
    this.live = true
    // standing: which of the two is further from where it belongs, the one on the side he turns to if neither is, and is that far enough to lift it
    const turning = Math.abs(m.spin) > 0.5, [l, r] = this.feet.map((g) => Math.hypot(g.off.x, g.off.z) / (turning ? 0.16 : 0.055) + Math.abs(g.twist) / (turning ? 0.17 : 0.13))
    const next = Math.max(l, r) < 1 || !this.feet.every((f) => f.down) ? -1 : Math.abs(l - r) < 0.5 && turning ? (m.spin > 0 ? 0 : 1) : l > r ? 0 : 1
    this.feet.forEach((f, i) => {
      if (walks) {
        const want = down(i, phase, gaits, much)
        if (!want || Math.hypot(f.off.x, f.off.z) > 0.36 * size) { f.down = false; f.t = -1 } else if (!f.down) this.hold(f, m.heading)
      } else if (!f.down && f.t < 0) { f.t = 0; f.long = 0.2; f.from.copy(f.off); f.was = f.twist } // stopped in the middle of a stride: down with it
      else if (i === next) {
        f.down = false; f.t = 0; f.long = turning ? THREE.MathUtils.clamp(0.75 / Math.abs(m.spin), 0.13, 0.24) : 0.24; f.from.copy(f.off); f.was = f.twist
      }
      if (f.down) {
        f.twist = wrap(f.yaw - m.heading)
        if (Math.abs(f.twist) > TWIST) { f.twist = Math.sign(f.twist) * TWIST; f.yaw = m.heading + f.twist } // as far as a leg turns; then it swivels on the ball
        const lower = f.back.y - f.ball.y, roll = lower < -0.012 ? 1 : lower > 0.004 ? 0 : f.roll
        const put = () => { const p = this.spot(f, f.roll, A); f.off.x += f.at.x - p.x; f.off.z += f.at.z - p.z }
        put()
        if (roll !== f.roll) { f.roll = roll; this.spot(f, roll, f.at) }
      } else if (f.t >= 0) {
        f.t += dt / f.long; const e = ease(f.t), to = turning ? m.spin * f.long * 0.7 : 0 // it lands where he will be facing by then
        A.copy(f.ankle).sub(m.pos).applyAxisAngle(UP, to).add(m.pos).sub(f.ankle)
        f.off.x = f.from.x + (A.x - f.from.x) * e; f.off.z = f.from.z + (A.z - f.from.z) * e; f.twist = f.was + wrap(to - f.was) * e
        if (f.t >= 1) this.hold(f, m.heading)
      } else { const e = Math.exp(-dt / 0.07); f.off.x *= e; f.off.z *= e; f.twist *= e }
      f.much = THREE.MathUtils.clamp(f.much + (f.down ? dt : -dt) / 0.08, 0, 1)
      // its own bit of floor; on the way there, over the edge of the next step
      const wide = ((f.ankle.x + f.off.x - m.pos.x) * c - (f.ankle.z + f.off.z - m.pos.z) * s) * 0.6 // looked up a little nearer to under him, away from the foot of a wall
      const x = f.ankle.x + f.off.x - c * wide, z = f.ankle.z + f.off.z + s * wide, a = m.heading + f.twist, ax = Math.sin(a), az = Math.cos(a)
      const under = f.down ? Math.max(level(x + ax * 0.12, z + az * 0.12), level(x - ax * 0.04, z - az * 0.04)) : Math.max(level(x, z), level(x + ax * 0.16, z + az * 0.16), level(x + ax * 0.32, z + az * 0.32))
      settle(f, under, f.down || under > f.ground ? 38 : 22, dt)
      if (Math.abs(f.ground - floor) > 0.7) { f.ground = floor; f.rise = 0 }
      const low = Math.min(f.ball.y, f.back.y) - floor - SOLE * size
      f.off.y = f.ground - floor - (low < 0 ? low : low * f.much) + (f.t >= 0 ? 0.055 * Math.sin(Math.PI * Math.min(1, f.t)) * Math.min(1, Math.hypot(f.from.x, f.from.z) / 0.1 + Math.abs(f.was) / 0.3 + (turning ? 1 : 0)) : 0)
    })
    // the hips: over uneven ground at the height of all of it together, standing at that of the lower foot, and low enough for both feet to reach
    let base = 0, need = 0
    if (high) {
      let sum = 0; for (const d of [-0.31, -0.17, -0.02, 0.13, 0.26]) { const y = level(m.pos.x + s * (d + m.speed * 0.125), m.pos.z + c * (d + m.speed * 0.125)); sum += y }
      settle(this.hips, THREE.MathUtils.lerp(Math.min(...this.feet.map((f) => f.ground)), sum / 5, Math.min(1, go * 2)), go < 0.5 ? 9 : 16, dt); if (Math.abs(this.hips.ground - floor) > 0.35) { this.hips.ground = floor; this.hips.rise = 0 }
      base = this.hips.ground - floor
      const rise = Math.abs(level(m.pos.x + s * 0.45, m.pos.z + c * 0.45) - level(m.pos.x - s * 0.45, m.pos.z - c * 0.45)) / 0.9
      this.steep += ((rise < 1 ? rise : 0) - this.steep) * Math.min(1, dt * 8)
    } else this.steep = 0
    for (const f of this.feet) {
      const long = f.hip.distanceTo(f.knee) + f.knee.distanceTo(f.end); f.most = Math.max(long * 0.97, Math.min(long * 0.992, f.hip.distanceTo(f.end)))
      const x = f.ankle.x + f.off.x - f.hip.x, z = f.ankle.z + f.off.z - f.hip.z, y = f.ankle.y + f.off.y
      const most = y + Math.sqrt(Math.max(0, f.most ** 2 - x * x - z * z)); need = Math.max(need, (f.hip.y + base - most) * f.much)
    }
    this.dip += (Math.min(need, 0.24) - this.dip) * (1 - Math.exp(-dt * (need > this.dip ? 26 : 12)))
    const by = (base - this.dip) * this.k
    this.high.copy(this.pelvis.position); this.was.forEach(([o, w]) => w.copy(o.quaternion)); this.laid = true
    this.pelvis.position.add(A.set(0, by / hang, 0).applyQuaternion(q[1].invert()))
    for (const f of this.feet) {
      const { hip, knee, end, ankle } = f, l1 = hip.distanceTo(knee), l2 = knee.distanceTo(end), way = v[2], out = v[3], want = v[4], [turn, inv, sole] = [q[2], q[3], q[4]]
      A.copy(knee).sub(hip); B.copy(end).sub(knee) // the two bones as recorded
      way.copy(end).sub(hip); const l = way.length(); way.divideScalar(l)
      out.copy(A).addScaledVector(way, -A.dot(way)); out.x += s * 0.035; out.z += c * 0.035; out.applyAxisAngle(UP, f.twist * 0.5 * this.k) // where the knee points
      want.copy(ankle).addScaledVector(f.off, this.k).sub(hip); want.y -= by
      const d = Math.min(want.length(), Math.max(f.most, l * (1 - this.k))); way.copy(want).normalize()
      out.addScaledVector(way, -out.dot(way)).normalize()
      const along = (l1 * l1 - l2 * l2 + d * d) / (2 * d), side = Math.sqrt(Math.max(0, l1 * l1 - along * along))
      out.multiplyScalar(side).addScaledVector(way, along) // the knee, from the hip
      way.multiplyScalar(d).sub(out).normalize(); out.normalize()
      turn.setFromUnitVectors(A.normalize(), out); f.q[1].premultiply(turn); f.bones[0].quaternion.copy(inv.copy(f.q[0]).invert().multiply(f.q[1]))
      B.applyQuaternion(turn).normalize(); f.q[2].premultiply(turn).premultiply(turn.setFromUnitVectors(B, way)); f.bones[1].quaternion.copy(inv.copy(f.q[1]).invert().multiply(f.q[2]))
      sole.setFromAxisAngle(UP, f.twist * this.k).multiply(f.q[3]); f.bones[2].quaternion.copy(inv.copy(f.q[2]).invert().multiply(sole))
    }
  }
}
