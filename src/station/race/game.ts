import { HEAVY, touch, WIDE, type Box, type Kind, type Touch } from '../city/impact.ts'
import { Car, none, TICK, type Keys } from './car.ts'
import { dice } from './dice.ts'
import { Pilot, type Nature } from './pilot.ts'
import { LINE, LONG, N, put, W, wrap } from './track.ts'

/** The race: two laps, four others, and the evening's traffic, all in fixed steps. Nothing here draws or makes a sound; it
 * says what happened, and whoever listens does that. */

export const LAPS = 2, OTHERS = 4
const DOT = LONG / N, STEEL = 1.35
const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v)
/** half as long */
export const HALF: Record<Kind, number> = { taxi: 2.3, minibus: 3.45, bus: 5.6 }

export interface Mover { kind: Kind; s: number; d: number; lane: number; v: number; pace: number; x: number; z: number; y: number; a: number; up: number; /** pushed out of its lane, and turned */ out: number; vo: number; yaw: number; vy: number; hurt: number; braking: number; ahead: number; px: number; pz: number; pa: number; near: number }
export type News =
  | { what: 'light'; n: number } | { what: 'go' } | { what: 'lap'; time: number } | { what: 'done' }
  | { what: 'hit'; hard: number; x: number; z: number; y: number; who: 'wall' | 'car' | 'mover'; mine: boolean; side: number }
  | { what: 'near'; points: number } | { what: 'bank'; points: number } | { what: 'lost' } | { what: 'pass'; place: number } | { what: 'kick' }

const NATURES: { nature: Nature; power: number; hold: number }[] = [
  { nature: { nerve: 1.08, slip: 0.10, show: 1, side: 1 }, power: 1.085, hold: 1.12 },
  { nature: { nerve: 1.06, slip: 0.14, show: 0, side: -1 }, power: 1.06, hold: 1.1 },
  { nature: { nerve: 1.0, slip: 0.2, show: 1, side: -1 }, power: 1.035, hold: 1.07 },
  { nature: { nerve: 0.94, slip: 0.26, show: 0, side: 1 }, power: 0.99, hold: 1.02 },
]
/** sixteen vehicles, mostly taxis */
const ROW: Kind[] = ['taxi', 'taxi', 'minibus', 'taxi', 'bus', 'taxi', 'minibus', 'taxi', 'taxi', 'bus', 'taxi', 'minibus', 'taxi', 'taxi', 'bus', 'taxi']
const LANES = [-4.7, 0, 4.7]

export class Game {
  me = new Car()
  /** the visitor first, then the others */
  cars: Car[] = [this.me]
  pilots: Pilot[] = []
  movers: Mover[] = []
  /** 'grid': waiting for the lights. 'count': they are coming on. 'run'. 'done': the visitor is over the line; the car drives itself on */
  phase: 'grid' | 'count' | 'run' | 'done' = 'grid'
  /** seconds since the lights went out, and since anything */
  time = 0; clock = 0
  lap = 1; private lapFrom = 0; laps: number[] = []
  place = OTHERS + 1
  /** the visitor's slide going on now: metres, and the best of the race; its steepest angle, in degrees */
  slide = 0; best = 0; steep = 0
  score = 0
  /** not yet safe: it is lost with a crash */
  pot = 0
  chain = 1; private grown = 0; private rest = 0
  nears = 0
  news: News[] = []
  /** x, z and the way it points, ten times a second, from the lights on */
  path: number[] = []
  private ticks = 0
  private left = 0
  private old = this.cars.map(() => ({ x: 0, z: 0, y: 0, a: 0 }))
  private auto = new Pilot({ nerve: 0.8, slip: 0, show: 0, side: 0 }, () => 1)
  private idle: Keys = none()
  private from: number[] = []
  readonly seed: number
  /** how much the road helps the visitor */
  help = 0.6
  constructor(seed = 7) {
    this.seed = seed
    const d = dice(seed)
    for (let i = 0; i < OTHERS; i++) { const c = new Car(), q = NATURES[i]; c.power = q.power; c.hold = q.hold; c.help = 0.3; this.cars.push(c); this.pilots.push(new Pilot(q.nature, dice(seed * 31 + i * 977))); this.old.push({ x: 0, z: 0, y: 0, a: 0 }) }
    this.cars.forEach((c, i) => { c.onHit = (h) => { this.news.push({ what: 'hit', hard: h.hard, x: h.x, z: h.z, y: c.y, who: 'wall', mine: !i, side: h.side }); if (!i && h.hard > 0.3) this.lose() } })
    // a grid of five, the visitor last
    this.cars.forEach((c, i) => { const row = i ? i - 1 : OTHERS, s = wrap(LINE - 9 - row * 8), side = row % 2 ? 2.9 : -2.9, p = put(s, side); c.place(s, p.x, p.z, p.y, p.a); this.from.push(9 + row * 8) })
    ROW.forEach((kind, i) => {
      const lane = LANES[(i * 2 + (d() < 0.4 ? 1 : 0)) % 3], pace = (kind === 'bus' ? 14.5 : 17) + d() * 3.5
      this.movers.push({ kind, s: wrap(LINE + 150 + ((i + d() * 0.45) / ROW.length) * (N - 260)), d: lane, lane, v: pace, pace, x: 0, z: 0, y: 0, a: 0, up: 0, out: 0, vo: 0, yaw: 0, vy: 0, hurt: 0, braking: 0, ahead: 0, px: 0, pz: 0, pa: 0, near: 9 })
    })
    for (const m of this.movers) this.lay(m)
    this.remember()
  }
  private remember() { this.cars.forEach((c, i) => { const o = this.old[i]; o.x = c.x; o.z = c.z; o.y = c.y; o.a = c.a }); for (const m of this.movers) { m.px = m.x; m.pz = m.z; m.pa = m.a } }
  private lay(m: Mover) { const p = put(m.s, m.d); m.x = p.x; m.z = p.z; m.y = p.y; m.a = p.a + m.yaw }
  /** metres since the line, for a car: less than 0 before it is first crossed */
  gone(i: number) { return this.cars[i].run * DOT - this.from[i] }
  start() { if (this.phase === 'grid') { this.phase = 'count'; this.clock = 0 } }

  /** Let so much time pass. The same keys at the same steps give the same race. */
  step(dt: number, keys: Keys) {
    this.left = Math.min(0.1, this.left + dt)
    while (this.left >= TICK) { this.left -= TICK; this.remember(); this.tick(keys) }
  }
  /** Where a car is between two steps, so that nothing stutters. */
  shown(i: number, o: { x: number; z: number; y: number; a: number }) {
    const k = this.left / TICK, p = this.old[i], c = this.cars[i]; o.x = p.x + (c.x - p.x) * k; o.z = p.z + (c.z - p.z) * k; o.y = p.y + (c.y - p.y) * k; o.a = p.a + Math.atan2(Math.sin(c.a - p.a), Math.cos(c.a - p.a)) * k; return o
  }
  seen(m: Mover, o: { x: number; z: number; y: number; a: number }) { const k = this.left / TICK; o.x = m.px + (m.x - m.px) * k; o.z = m.pz + (m.z - m.pz) * k; o.y = m.y; o.a = m.pa + Math.atan2(Math.sin(m.a - m.pa), Math.cos(m.a - m.pa)) * k; return o }

  tick(keys: Keys) {
    const h = TICK, me = this.me; this.clock += h; this.ticks++
    if (this.phase === 'count') {
      const n = Math.floor((this.clock - 0.6) / 0.85) + 1, was = Math.floor((this.clock - h - 0.6) / 0.85) + 1
      if (n !== was && n >= 1 && n <= 3) this.news.push({ what: 'light', n })
      if (this.clock > 0.6 + 0.85 * 3) { this.phase = 'run'; this.time = 0; this.news.push({ what: 'go' }) }
    }
    this.traffic(h)
    const off = this.phase === 'run' || this.phase === 'done'
    if (!off) { // on the grid the engine may be heard, the wheels stand
      me.revs += ((keys.gas ? 0.72 + 0.1 * Math.sin(this.clock * 23) : 0.2) - me.revs) * h * 7; me.steer += (keys.steer - me.steer) * h * 6; me.pitch += ((keys.gas ? 0.012 : 0) - me.pitch) * h * 8
      return
    }
    this.time += h
    // the visitor; once over the line the car goes on by itself, and slower
    me.help = this.phase === 'done' ? 0.5 : this.help
    me.step(this.phase === 'done' ? this.auto.step(me, h, this.blocks(0), 0.62) : keys, N)
    for (let i = 1; i < this.cars.length; i++) {
      const c = this.cars[i], ahead = this.gone(i) - this.gone(0)
      // nobody runs away for good, and nobody is left behind for good: a little less gas far ahead, a little more far behind
      c.power = NATURES[i - 1].power * (ahead > 60 ? 1 - Math.min(0.07, (ahead - 60) / 2600) : 1 + Math.min(0.05, Math.max(0, -ahead - 60) / 3000))
      c.step(this.time < 0.12 * i ? this.idle : this.pilots[i - 1].step(c, h, this.blocks(i)), N)
    }
    this.meet(h)
    this.count(h)
    if (this.phase === 'run' && this.ticks % 12 === 0) this.path.push(me.x, me.z, me.a)
  }

  private list: { gap: number; d: number; v: number; wide: number }[] = []
  /** what is ahead of a car */
  private blocks(i: number) {
    const l = this.list, c = this.cars[i]; l.length = 0
    const see = (s: number, d: number, v: number, wide: number, long: number) => { let g = s - c.at.s; if (g > N / 2) g -= N; else if (g < -N / 2) g += N; g = g * DOT - long; if (g > -8 && g < 110) l.push({ gap: g, d, v, wide }) }
    for (const m of this.movers) see(m.s, m.d, m.v, WIDE[m.kind] + 0.9, HALF[m.kind] + 1.5)
    this.cars.forEach((o, j) => { if (j !== i) see(o.at.s, o.at.d, o.v, 1.75, 3) })
    return l
  }
  private traffic(h: number) {
    for (const m of this.movers) {
      // room behind whoever goes slower in the same lane
      let gap = 1e9
      for (const o of this.movers) if (o !== m && Math.abs(o.d - m.d) < 2.2) { let g = o.s - m.s; if (g < 0) g += N; g = g * DOT - HALF[o.kind] - HALF[m.kind] - 5; if (g < gap) gap = g }
      const want = m.hurt > 0 ? m.pace * 0.5 : Math.min(m.pace, Math.max(0, gap) * 0.9), a = clamp((want - m.v) * 1.6, -7, 2.4)
      m.v = Math.max(0, m.v + a * h); m.braking += ((a < -0.6 ? 1 : 0) - m.braking) * Math.min(1, h * 8); m.hurt = Math.max(0, m.hurt - h)
      // back into its lane, and straight again
      const room = W[wrap(Math.floor(m.s))] - WIDE[m.kind] - 0.4, home = clamp(m.lane, -room, room)
      m.vo += ((home - m.d) * 1.1 - m.vo * 1.9) * h; m.d += m.vo * h; if (Math.abs(m.d) > room) { m.d = Math.sign(m.d) * room; m.vo *= -0.3 }
      m.vy += (-m.yaw * 9 - m.vy * 3.6) * h; m.yaw = clamp(m.yaw + m.vy * h, -0.7, 0.7)
      m.s = wrap(Math.floor(m.s + (m.v * h) / DOT)) + ((m.s + (m.v * h) / DOT) % 1); this.lay(m); m.near = Math.max(0, m.near - h)
    }
  }

  private p: Box = { x: 0, z: 0, ax: 1, az: 0, h: 2.2, w: 0.94 }
  private q: Box = { x: 0, z: 0, ax: 1, az: 0, h: 2.2, w: 0.94 }
  private t: Touch = { deep: 0, nx: 0, nz: 0, x: 0, z: 0 }
  private meet(h: number) {
    const { p, q, t, cars } = this
    for (let i = 0; i < cars.length; i++) {
      const c = cars[i]; p.x = c.x; p.z = c.z; p.ax = Math.cos(c.a); p.az = -Math.sin(c.a)
      let tow = 0
      for (let j = i + 1; j < cars.length; j++) {
        const o = cars[j]; if ((o.x - c.x) ** 2 + (o.z - c.z) ** 2 > 30) continue
        q.x = o.x; q.z = o.z; q.ax = Math.cos(o.a); q.az = -Math.sin(o.a); q.h = 2.2; q.w = 0.94
        if (!touch(p, q, t)) continue
        c.x += t.nx * t.deep * 0.5; c.z += t.nz * t.deep * 0.5; o.x -= t.nx * t.deep * 0.5; o.z -= t.nz * t.deep * 0.5
        const into = this.shove(c, o, t.nx, t.nz)
        if (into > 1.2) this.news.push({ what: 'hit', hard: Math.min(1, into / 14), x: t.x, z: t.z, y: c.y, who: 'car', mine: !i, side: 0 })
      }
      for (const o of cars) if (o !== c) { let g = o.at.s - c.at.s; if (g < -N / 2) g += N; g *= DOT; if (g > 4 && g < 30 && Math.abs(o.at.d - c.at.d) < 1.7) tow = Math.max(tow, 1 - g / 34) }
      c.tow += ((c.v > 25 ? tow : 0) - c.tow) * Math.min(1, h * 2)
      for (const m of this.movers) {
        if ((m.x - c.x) ** 2 + (m.z - c.z) ** 2 > 90) continue
        q.x = m.x; q.z = m.z; q.ax = Math.cos(m.a); q.az = -Math.sin(m.a); q.h = HALF[m.kind]; q.w = WIDE[m.kind] + 0.08
        if (!touch(p, q, t)) { if (!i) this.brush(m, c); continue }
        c.x += t.nx * t.deep; c.z += t.nz * t.deep
        const w = HEAVY[m.kind], mx = Math.cos(m.a) * m.v - Math.sin(m.a) * m.vo, mz = -Math.sin(m.a) * m.v - Math.cos(m.a) * m.vo
        let vx = Math.cos(c.way) * c.v, vz = -Math.sin(c.way) * c.v; const into = -((vx - mx) * t.nx + (vz - mz) * t.nz)
        if (into > 0) {
          const jolt = 1.18 * into, mine = (jolt * w) / (w + STEEL), his = (jolt * STEEL) / (w + STEEL); vx += t.nx * mine; vz += t.nz * mine; this.move(c, vx, vz)
          const c_ = Math.cos(m.a), s_ = Math.sin(m.a), fx = -t.nx * his, fz = -t.nz * his; m.v = Math.max(0, m.v + fx * c_ - fz * s_); m.vo += clamp(-fx * s_ - fz * c_, -5, 5)
          m.vy += clamp(((t.x - m.x) * fz - (t.z - m.z) * fx) * -0.10, -1.6, 1.6); if (into > 4) m.hurt = 1.6
          if (into > 1.2) { const hard = Math.min(1, into / 18); c.knock = Math.max(c.knock, hard); this.news.push({ what: 'hit', hard, x: t.x, z: t.z, y: c.y, who: 'mover', mine: !i, side: 0 }); if (!i && hard > 0.12) this.lose() }
        }
        if (!i) m.near = 2.5
      }
    }
  }
  /** close past a taxi, and nobody hurt */
  private brush(m: Mover, c: Car) {
    let g = m.s - c.at.s; if (g > N / 2) g -= N; else if (g < -N / 2) g += N; g *= DOT
    const was = m.ahead; m.ahead = g
    if (this.phase !== 'run' || m.near > 0 || !(was > 0 && g <= 0) || c.v - m.v < 9) return
    const air = Math.abs(m.d - c.at.d) - WIDE[m.kind] - 0.95 - 1.2 * Math.abs(Math.sin(c.a - m.a)); if (air > 1.5) return
    const points = Math.round((100 + 150 * (1 - Math.max(0, air) / 1.5)) / 10) * 10; m.near = 3; this.nears++; this.gain(points * this.chain); this.grow(1); this.news.push({ what: 'near', points })
  }
  private move(c: Car, vx: number, vz: number) {
    const v = Math.hypot(vx, vz), f = vx * Math.cos(c.a) - vz * Math.sin(c.a); if (v < 0.4 || f <= 0) { c.v = Math.max(0, f); c.way = c.a; return }
    c.v = v; const way = Math.atan2(-vz, vx), d = Math.atan2(Math.sin(way - c.a), Math.cos(way - c.a)); c.way = c.a + clamp(d, -0.9, 0.9)
  }
  private shove(c: Car, o: Car, nx: number, nz: number) {
    const ax = Math.cos(c.way) * c.v, az = -Math.sin(c.way) * c.v, bx = Math.cos(o.way) * o.v, bz = -Math.sin(o.way) * o.v, into = -((ax - bx) * nx + (az - bz) * nz); if (into <= 0) return 0
    const j = into * 0.62; this.move(c, ax + nx * j, az + nz * j); this.move(o, bx - nx * j, bz - nz * j); const hard = Math.min(0.7, into / 16); c.knock = Math.max(c.knock, hard); o.knock = Math.max(o.knock, hard); return into
  }

  private gain(p: number) { this.pot += p; this.rest = 2.6 }
  private grow(n: number) { this.chain = Math.min(8, this.chain + n); this.rest = 2.6 }
  private bank() { if (this.pot >= 1) { const p = Math.round(this.pot); this.score += p; this.news.push({ what: 'bank', points: p }) } this.pot = 0; this.chain = 1; this.grown = 0 }
  private lose() { if (this.phase !== 'run') return; if (this.pot > 50) this.news.push({ what: 'lost' }); this.pot = 0; this.chain = 1; this.grown = 0; this.slide = 0 }
  private count(h: number) {
    const me = this.me, m = Math.abs(me.drift), pushed = me.push
    if (this.phase === 'run') {
      if (m > 0.2 && me.loose > 0.3 && me.v > 9) {
        const d = me.v * h; this.slide += d; this.gain(d * (1 + 3 * Math.min(1, m / 0.9)) * this.chain); this.grown += d; if (this.grown > 45) { this.grown -= 45; this.grow(1) }
        if (this.slide > this.best) this.best = this.slide; if (this.slide > 12) this.steep = Math.max(this.steep, (m * 180) / Math.PI)
      } else if (this.slide && (this.rest -= 0) >= 0 && m < 0.12) { if (this.slide > 22 && pushed > 1) this.news.push({ what: 'kick' }); this.slide = 0 }
      if ((this.rest -= h) < 0 && (this.pot || this.chain > 1)) this.bank()
    }
    let place = 1; for (let i = 1; i < this.cars.length; i++) if (this.gone(i) > this.gone(0)) place++
    if (this.phase === 'run') { if (place < this.place && this.time > 3) this.news.push({ what: 'pass', place }); this.place = place }
    const far = this.gone(0), lap = clamp(Math.floor(far / LONG) + 1, 1, LAPS + 1)
    if (this.phase === 'run' && lap > this.lap) {
      const t = this.time - this.lapFrom; this.lapFrom = this.time; this.laps.push(t); this.lap = lap; this.news.push({ what: 'lap', time: t })
      if (lap > LAPS) { this.lap = LAPS; this.bank(); this.phase = 'done'; this.news.push({ what: 'done' }) }
    }
  }
}
export const clockText = (t: number) => `${Math.floor(t / 60)}:${(t % 60).toFixed(2).padStart(5, '0')}`
