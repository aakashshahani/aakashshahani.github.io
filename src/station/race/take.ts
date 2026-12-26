import type { Kind } from '../city/impact.ts'
import type { Game } from './game.ts'
import { N, wrap } from './track.ts'

/** The best moment of a run, kept to be shown again at the end: where everything on wheels was, thirty times a second. The last twelve seconds are
 * always there; when a slide turns out to be the best so far, its piece is copied out. Runs in node. */
const RATE = 30, KEPT = 12 * RATE, CAR = 16, MOVER = 10
export interface Clip { what: 'drift' | 'jump' | 'end'; /** metres, or seconds in the air */ much: number; frames: Float32Array; n: number; wide: number }
interface At { x: number; z: number; y: number; a: number }
const turn = (d: number) => Math.atan2(Math.sin(d), Math.cos(d))

export class Takes {
  private ring: Float32Array; private wide: number
  private n = 0; private due = 0; private o = { x: 0, z: 0, y: 0, a: 0 }
  private from = 0; private slid = 0
  private wants: { what: Clip['what']; much: number; from: number; to: number } | null = null
  clip: Clip | null = null
  constructor(g: Game) { this.wide = g.cars.length * CAR + g.movers.length * MOVER; this.ring = new Float32Array(this.wide * KEPT) }
  private cut(what: Clip['what'], much: number, from: number, to: number) {
    const first = Math.max(from, this.n - KEPT, 0), n = to - first; if (n < 15) return
    const frames = new Float32Array(n * this.wide); for (let i = 0; i < n; i++) { const k = ((first + i) % KEPT) * this.wide; frames.set(this.ring.subarray(k, k + this.wide), i * this.wide) } this.clip = { what, much, frames, n, wide: this.wide }
  }
  /** After each step of the race. */
  step(g: Game, dt: number) {
    if (g.phase === 'grid' || g.phase === 'count') return
    // a slide that has just ended, and is the longest yet
    if (g.slide > 0 && this.slid === 0) this.from = this.n
    if (g.slide === 0 && this.slid > 24 && this.slid >= g.best - 0.5 && g.phase === 'run') this.wants = { what: 'drift', much: this.slid, from: this.from - 24, to: this.n + 34 }
    this.slid = g.slide
    for (this.due += dt; this.due > 1 / RATE; this.due -= 1 / RATE) { this.keep(g); this.n++ }
    const w = this.wants; if (w && this.n >= w.to) { this.wants = null; this.cut(w.what, w.much, w.from, w.to) }
  }
  /** a jump counts while there is no slide to show */
  jump(secs: number) { if (secs > 0.6 && !this.wants && (!this.clip || (this.clip.what === 'jump' && this.clip.much < secs))) this.wants = { what: 'jump', much: secs, from: this.n - Math.round((secs + 1.4) * RATE), to: this.n + 30 } }
  /** The race is over: with nothing better to show, its last seconds. */
  end() { const w = this.wants; if (w) { this.wants = null; this.cut(w.what, w.much, w.from, this.n) } if (!this.clip) this.cut('end', 0, this.n - 5 * RATE, this.n) }
  private keep(g: Game) {
    const { ring, o } = this; let k = (this.n % KEPT) * this.wide
    g.cars.forEach((c, i) => { g.shown(i, o); ring.set([o.x, o.z, o.y, o.a, c.v, c.loose, c.steer, c.drift, c.roll, c.pitch, c.braking, c.boost, c.high, c.at.s, c.at.a, c.at.up], k); k += CAR })
    g.movers.forEach((m, i) => { g.seen(i, o); ring.set([o.x, o.z, o.y, o.a, m.s, m.v, m.vo, m.braking, m.hurt, m.blink], k); k += MOVER })
  }
}
/** The clip played back: it can be drawn just like the race (see Cast in fleet.ts). */
export class Again {
  phase = 'run'
  cars: { v: number; loose: number; steer: number; drift: number; roll: number; pitch: number; braking: number; boost: number; high: number; at: { s: number; i: number; a: number; up: number } }[]
  movers: { kind: Kind; s: number; v: number; vo: number; braking: number; hurt: number; blink: number }[]
  private at: At[]; private clip: Clip
  readonly secs: number
  constructor(clip: Clip, kinds: Kind[]) {
    this.clip = clip; this.secs = (clip.n - 1) / RATE; const cars = (clip.wide - kinds.length * MOVER) / CAR; this.at = Array.from({ length: cars + kinds.length }, () => ({ x: 0, z: 0, y: 0, a: 0 }))
    this.cars = Array.from({ length: cars }, () => ({ v: 0, loose: 0, steer: 0, drift: 0, roll: 0, pitch: 0, braking: 0, boost: 0, high: 0, at: { s: 0, i: 0, a: 0, up: 0 } })); this.movers = kinds.map((kind) => ({ kind, s: 0, v: 0, vo: 0, braking: 0, hurt: 0, blink: 0 })); this.seek(0)
  }
  seek(t: number) {
    const f = Math.max(0, Math.min(this.clip.n - 1.001, t * RATE)), i = Math.floor(f), u = f - i, p = this.clip.frames, w = this.clip.wide; let k = i * w
    const l = (j: number) => p[k + j] + (p[k + w + j] - p[k + j]) * u, r = (j: number) => p[k + j] + turn(p[k + w + j] - p[k + j]) * u, s = (j: number) => { let d = p[k + w + j] - p[k + j]; if (d > N / 2) d -= N; else if (d < -N / 2) d += N; const v = p[k + j] + d * u; return wrap(Math.floor(v)) + (v - Math.floor(v)) }
    this.cars.forEach((c, n) => { const o = this.at[n]; o.x = l(0); o.z = l(1); o.y = l(2); o.a = r(3); c.v = l(4); c.loose = l(5); c.steer = l(6); c.drift = l(7); c.roll = l(8); c.pitch = l(9); c.braking = l(10); c.boost = l(11); c.high = l(12); c.at.s = s(13); c.at.i = wrap(Math.round(c.at.s)); c.at.a = r(14); c.at.up = l(15); k += CAR })
    this.movers.forEach((m, n) => { const o = this.at[this.cars.length + n]; o.x = l(0); o.z = l(1); o.y = l(2); o.a = r(3); m.s = s(4); m.v = l(5); m.vo = l(6); m.braking = l(7); m.hurt = l(8); m.blink = p[k + 9]; k += MOVER })
  }
  shown(i: number, o: At) { return Object.assign(o, this.at[i]) }
  seen(i: number, o: At) { return Object.assign(o, this.at[this.cars.length + i]) }
}
