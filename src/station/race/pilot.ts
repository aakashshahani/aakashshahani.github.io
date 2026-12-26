import { K, LONG, N, RAMPS, W, wrap, A } from './track.ts'
import { type Car, type Keys } from './car.ts'

/** Whoever drives one of the other cars. They see the road ahead, brake for what is coming, slide through the tight bends, and
 * now and then one of them gets it wrong. They use the same car and the same keys as the visitor. */

const DOT = LONG / N, clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v)
const turn = (d: number) => Math.atan2(Math.sin(d), Math.cos(d))

/** The line through the bends, evened out: towards the inside, more so the tighter it is. How far to the left of the middle, at every dot. */
export const LINE_ = (() => {
  let d = new Float64Array(N)
  for (let i = 0; i < N; i++) d[i] = clamp(K[i] * 34, -0.62, 0.62) * (W[i] - 2)
  for (let pass = 0; pass < 3; pass++) { const o = new Float64Array(N), r = 22; let s = 0; for (let j = -r; j <= r; j++) s += d[wrap(j)]; for (let i = 0; i < N; i++) { o[i] = s / (2 * r + 1); s += d[wrap(i + r + 1)] - d[wrap(i - r)] } d = o }
  return d
})()

export interface Nature { /** how fast through a bend, 1 is as fast as it goes */ nerve: number; /** how often they get it wrong, per bend */ slip: number; /** slides where others brake */ show: number; /** which side they like to pass on */ side: number; /** moves over in front of whoever is about to pass, 0 to 1 */ guard?: number; /** opens the bottle as soon as there is something in it, 0 to 1 */ greed?: number }

export class Pilot {
  keys: Keys = { gas: 1, brake: 0, steer: 0, hand: false }
  /** where they would rather be, to the left of the line: what is in the way moves it */
  shift = 0
  private goal = 0
  private wrong = 0
  private bend = -1
  /** seconds it has been in somebody's way: nobody may do that for long */
  private held = 0
  private dice: () => number
  readonly nature: Nature
  constructor(nature: Nature, dice: () => number) { this.nature = nature; this.dice = dice }
  /** `block`: what is ahead in the road, by how far (metres) and how far to the left of the middle. `pace`: 1 is flat out. */
  step(c: Car, h: number, block: { gap: number; d: number; v: number; wide: number; /** another racer */ car?: boolean }[], pace = 1) {
    const { nature, keys } = this, at = c.at, i = at.i, v = c.v
    // the tightest thing coming up, and the speed it allows
    let slow = 99, tight = 0, near = 999
    for (let j = 0; j < 150; j += 3) { const q = wrap(i + j), k = Math.abs(K[q]); if (k > 0.0045) { const most = Math.sqrt(((nature.show > 0.4 && k > 0.013 ? 25 : 18) * nature.nerve * nature.nerve) / k), may = Math.sqrt(most * most + 2 * 19 * Math.max(0, j * DOT - v * 0.1)); if (may < slow) slow = may; if (k > tight) { tight = k; near = j } } }
    // a new bend: does this one go wrong?
    const id = tight > 0.012 ? Math.round(wrap(i + near) / 120) : -1
    if (id !== this.bend) { this.bend = id; if (id >= 0) this.wrong = this.dice() < nature.slip ? 1 : 0 }
    if (this.wrong && near < 40) slow *= 1.2
    slow *= pace
    // round whatever is in the way, on the side with more room
    this.goal = 0
    let stop = 0
    for (const b of block) {
      if (b.gap < -5 || b.gap > 14 + Math.max(0, v - b.v) * 2.6) continue
      const line = LINE_[wrap(i + Math.round(b.gap))], room = at.w - 1.3, need = b.wide + 1.5
      if (Math.abs(line + this.shift - b.d) < need || Math.abs(at.d - b.d) < need) {
        const left = room - (b.d + b.wide), right = b.d - b.wide + room, to = left > right + nature.side * 0.6 ? b.d + need : b.d - need
        this.goal = clamp(to, -room, room) - line
        if (b.gap < 9 && b.gap > 0 && Math.abs(at.d - b.d) < b.wide + 0.7 && v > b.v) stop = 1
      }
    }
    // somebody behind is about to come past: one move over, for three seconds at most, and then the way is free for a while
    let guard = 0
    if (nature.guard && !this.goal && tight < 0.012) for (const b of block) if (b.car && b.gap < -1 && b.gap > -15 && b.v > v - 1.5) guard = clamp(b.d - LINE_[i], -3.6, 3.6) * nature.guard
    this.held = clamp(this.held + (guard ? h : -h * 0.6), 0, 5); if (guard && this.held < 3) this.goal = guard; else if (guard) this.held = 5
    // those who like a show take the ramp
    if (nature.show > 0.4 && !this.goal) for (const r of RAMPS) { let u = r.s - at.s; if (u < -N / 2) u += N; if (u > -r.long && u < 95) this.goal = r.d - LINE_[i] }
    else if (nature.show <= 0.4) for (const r of RAMPS) { let u = r.s - at.s; if (u < -N / 2) u += N; if (u > -r.long - 4 && u < 60 && Math.abs(LINE_[i] + this.goal - r.d) < r.wide + 1.3) this.goal = r.d - Math.sign(r.d) * (r.wide + 1.5) - LINE_[i] }
    this.shift += clamp(this.goal - this.shift, -h * 8.5, h * 8.5)
    // aim at a place on the line some way ahead
    const far = Math.round((7 + v * 0.42) / DOT), q = wrap(i + far), d = clamp(LINE_[q] + this.shift, -at.w + 1.4, at.w - 1.4), look = far * DOT
    const lean = turn(A[q] - at.a) * 0.5 + (d - at.d) / look, off = turn(at.a + lean - c.way), sliding = Math.abs(c.drift) > 0.2 && c.loose > 0.3
    let steer = clamp(off * 3.4, -1, 1)
    if (sliding) steer = clamp(Math.sign(c.drift) * ((off * 3 - c.yaw * 0.1) * Math.sign(c.drift) - 0.1), -1, 1)
    // the tight ones go sideways, for those who like to
    const flick = nature.show > 0.4 && tight > 0.02 && near < 22 && v > 19 && Math.abs(c.drift) < 0.32 && Math.abs(steer) > 0.35
    keys.hand = flick; keys.brake = stop || v > slow + 1.2 ? 1 : 0; keys.steer = keys.brake && !flick ? clamp(steer, -0.5, 0.5) : steer; keys.gas = v < slow && !stop ? 1 : 0
    if (sliding && v < slow + 5) { keys.gas = 1; keys.brake = 0 }
    // the bottle, on a straight only
    keys.nitro = !!nature.greed && !keys.brake && near > 70 && (keys.nitro ? c.bottle > 0.02 : c.bottle > 1.05 - nature.greed)
    return keys
  }
}
