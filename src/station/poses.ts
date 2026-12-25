import * as THREE from 'three'

/** Sitting down, getting up, and the few things he does with his hands and knees that no recording exists for: when what happens, and
 * legs that reach from wherever the hips are to feet that stay on the ground. */

const ease = (x: number, a: number, b: number) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k) }

/** A seat. `heading`: which way somebody on it faces; `height`: of the seat above the floor; `in`: where to come in from, for a bench
 * behind a table; `view`: which way the camera looks, against `heading`, if the best way is known. */
export interface Chair { x: number; z: number; heading: number; height?: number; in?: [number, number]; view?: number }
/** How far in front of the seat he stands before he sits, where the ankles are once he does (to his left, ahead), and how high the
 * seats are that the recordings were made on. */
export const SEAT = { before: 0.43, feet: [[0.11, 0.43], [-0.13, 0.43]] as const, ankle: 0.095, height: 0.45, down: 1.3, up: 1.15 }

/** `t` seconds into sitting down: how far back and how far down the hips are, how bent the back is, and how far each foot has come. */
export const sitting = (t: number) => ({ back: ease(t, 0.12, 1.0), low: ease(t, 0.2, 1.25), bow: 0.55 * ease(t, 0, 0.5) * (1 - ease(t, 0.75, 1.3)), feet: [ease(t, 0.4, 0.85), ease(t, 0.05, 0.5)] as [number, number], over: t >= SEAT.down })
/** And getting up again: the weight goes forward first. */
export const rising = (t: number) => ({ back: 1 - ease(t, 0.2, 0.95), low: 1 - ease(t, 0.25, 1.05), bow: 0.6 * ease(t, 0, 0.4) * (1 - ease(t, 0.55, 1.15)), feet: [1 - ease(t, 0.15, 0.55), 1 - ease(t, 0.6, 1.05)] as [number, number], over: t >= SEAT.up })

export type Sign = 'wave' | 'clap' | 'point' | 'pray' | 'crouch' | 'stroke'
/** How long each lasts, how long it takes to get there, and how many hands have to be free. */
export const SIGN: Record<Sign, { long: number; in: number; hands: 0 | 1 | 2; low?: boolean }> = {
  wave: { long: 2.6, in: 0.45, hands: 1 }, clap: { long: 3, in: 0.4, hands: 2 }, point: { long: 2.4, in: 0.45, hands: 1 },
  pray: { long: 4.2, in: 0.8, hands: 2 }, crouch: { long: 5, in: 0.8, hands: 0, low: true }, stroke: { long: 6.5, in: 0.8, hands: 1, low: true },
}
/** How much of it there is `t` seconds after it began. */
export const strength = (s: Sign, t: number) => ease(t, 0, SIGN[s].in) * (1 - ease(t, SIGN[s].long - SIGN[s].in, SIGN[s].long))
/** How far apart the hands are while clapping, 0 to 1, about three and a half times a second. */
export const apart = (t: number) => Math.pow(Math.abs(Math.sin(t * Math.PI * 1.75)), 0.8)
/** Did they meet between these two moments? */
export const claps = (t0: number, t1: number) => Math.floor(t0 * 1.75) !== Math.floor(t1 * 1.75)

export class Legs {
  private b: THREE.Object3D[][] = []
  private was: THREE.Quaternion[] = []
  private on = false
  private static v = Array.from({ length: 8 }, () => new THREE.Vector3())
  private static q = Array.from({ length: 5 }, () => new THREE.Quaternion())
  constructor(body: THREE.Object3D) {
    for (const s of ['L', 'R']) { const l = ['Thigh', 'Calf', 'Foot'].map((n) => body.getObjectByName(`Bip01_${s}_${n}`)).filter((o) => !!o); if (l.length === 3) { this.b.push(l); for (let i = 0; i < 3; i++) this.was.push(new THREE.Quaternion()) } }
  }
  /** Where an ankle is now: 0 left, 1 right. */
  ankle(i: number, v: THREE.Vector3) { const o = this.b[i]?.[2]; if (o) { o.updateWorldMatrix(true, false); v.setFromMatrixPosition(o.matrixWorld) } return v }
  /** As the recording left them. */
  off() { if (!this.on) return; this.on = false; let n = 0; for (const l of this.b) for (const o of l) o.quaternion.copy(this.was[n++]) }
  private turn(o: THREE.Object3D, by: THREE.Quaternion) { const [, p, i] = Legs.q; o.parent!.getWorldQuaternion(p); i.copy(p).invert(); o.quaternion.premultiply(by.premultiply(i).multiply(p)); o.updateMatrixWorld(true) }
  /** Put the ankles there, the knees `ahead`; `heel`: how far each foot is tipped onto its toes. */
  step(to: THREE.Vector3[], ahead: THREE.Vector3, side: THREE.Vector3, heel: [number, number], k = 1) {
    if (this.b.length < 2) return
    this.on = true; let n = 0; for (const l of this.b) for (const o of l) this.was[n++].copy(o.quaternion)
    const [hip, knee, foot, down, out, goal, a, b] = Legs.v, [q, , , sole, up] = Legs.q
    this.b.forEach(([thigh, calf, end], i) => {
      thigh.updateWorldMatrix(true, true); end.getWorldQuaternion(sole)
      hip.setFromMatrixPosition(thigh.matrixWorld); knee.setFromMatrixPosition(calf.matrixWorld); foot.setFromMatrixPosition(end.matrixWorld)
      goal.copy(foot).lerp(to[i], k)
      const l1 = hip.distanceTo(knee), l2 = knee.distanceTo(foot), d = Math.min(l1 + l2 - 0.001, hip.distanceTo(goal))
      down.copy(goal).sub(hip).normalize(); goal.copy(hip).addScaledVector(down, d)
      out.copy(knee).sub(hip).multiplyScalar(1 - k).addScaledVector(ahead, 0.3 * k + 0.02).addScaledVector(side, (i ? -0.07 : 0.07) * k); out.addScaledVector(down, -out.dot(down)).normalize()
      const along = (l1 * l1 - l2 * l2 + d * d) / (2 * d), off = Math.sqrt(Math.max(0, l1 * l1 - along * along))
      out.multiplyScalar(off).add(hip).addScaledVector(down, along)
      this.turn(thigh, q.setFromUnitVectors(a.copy(knee).sub(hip).normalize(), b.copy(out).sub(hip).normalize()))
      knee.setFromMatrixPosition(calf.matrixWorld); foot.setFromMatrixPosition(end.matrixWorld)
      this.turn(calf, q.setFromUnitVectors(a.copy(foot).sub(knee).normalize(), b.copy(goal).sub(knee).normalize()))
      sole.premultiply(q.setFromAxisAngle(side, heel[i] * k)); end.parent!.getWorldQuaternion(up).invert(); end.quaternion.copy(up.multiply(sole)); end.updateMatrixWorld(true)
    })
  }
}
