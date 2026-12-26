import { find, RAMPS, rise, spot, type Spot } from './track.ts'

/** How the car goes. A fixed step, numbers only, nothing by chance: the same keys give the same run.
 * The nose and the way it travels are two things; the angle between them is the drift. While it grips, the way follows
 * the nose. Once the back is loose the nose is steered to an angle, the angle pulls the car round, and the wheel turned
 * the other way brings it back. It never goes past sixty degrees: nobody is spun out for trying. */

export const TICK = 1 / 120
export interface Keys { gas: number; brake: number; steer: number; hand: boolean; nitro?: boolean }
export const none = (): Keys => ({ gas: 0, brake: 0, steer: 0, hand: false })

/** metres a second */
export const TOP = 64
const GRIP = 16.5, LOOSE = 26, MOST = 1.05
/** a full bottle lasts so many seconds, and makes it so much faster; how fast things fall here (quicker than they do outside, so that a jump is over soon) */
const BURN = 2.8, MORE = 12, DOWN = 15
const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v)
const turn = (d: number) => Math.atan2(Math.sin(d), Math.cos(d))
/** the speeds the gears are changed at; it is an automatic */
const GEARS = [0, 14, 25, 37, 49, 66]

export interface Hit { hard: number; side: number; x: number; z: number }

export class Car {
  x = 0; z = 0; y = 0
  /** where the nose points, where it is going, and how fast */
  a = 0; way = 0; v = 0
  /** how fast the nose turns, and how loose the back is, 0 to 1 */
  yaw = 0; loose = 0
  steer = 0; braking = 0; gas = 0
  /** the body on its springs: out of the bend, and under the brakes; what the picture shows */
  roll = 0; pitch = 0; private rv = 0; private pv = 0
  /** wheels along the wall now: how hard, and on which side (left is 1) */
  rub = 0; rubSide = 0
  /** a blow, dying away */
  knock = 0
  /** the bottle: 1 while it is open, dying away after; and how high it is off the road */
  boost = 0; high = 0
  /** how full it is, 0 to 1. Drifts, close passes and jumps fill it (game.ts) */
  bottle = 0; private open = false
  /** in the air: metres a second upwards, and for how long now */
  vy = 0; aloft = 0; private climb = 0; private tilt = 0
  onLand: ((secs: number) => void) | null = null
  onHit: ((h: Hit) => void) | null = null
  gear = 1; revs = 0.2; private shift = 0
  /** metres a second it still gets from a good drift, or from the air behind another car */
  push = 0; tow = 0
  /** the road helps those who ask for it: 0 not at all, 1 a lot */
  help = 0.6
  /** how good the engine and the tyres are; the others differ in it */
  power = 1; hold = 1
  at: Spot = spot()
  /** laps are counted by how far it has come, in dots, from where it stood */
  run = 0
  /** metres of the slide so far; a long one gives a push when the tyres bite again */
  slid = 0
  private was = 0
  /** the angle between nose and way: left is more than 0 */
  get drift() { return this.loose > 0.05 || Math.abs(turn(this.a - this.way)) > 0.02 ? turn(this.a - this.way) : 0 }

  place(s: number, x: number, z: number, y: number, a: number) {
    this.x = x; this.z = z; this.y = y; this.a = this.way = a; this.v = this.yaw = this.slid = this.loose = this.steer = this.push = this.knock = this.rub = this.roll = this.pitch = this.rv = this.pv = this.boost = this.high = this.vy = this.aloft = this.climb = this.tilt = 0; this.open = false
    this.gear = 1; this.revs = 0.2; find(x, z, Math.floor(s), this.at); this.was = this.at.s
  }

  /** one tick */
  step(k: Keys, n: number, h = TICK) {
    const at = this.at, off = Math.min(1, this.v / 6)
    // the bottle: it takes a little to open it, and then it lasts until it is empty or the key is let go
    if (!k.nitro || this.bottle <= 0) this.open = false; else if (this.bottle > 0.1 && k.brake < 0.5) this.open = true
    if (this.open) this.bottle = Math.max(0, this.bottle - h / BURN)
    this.boost += ((this.open ? 1 : 0) - this.boost) * Math.min(1, h * (this.open ? 9 : 4))
    if (this.aloft > 0) { this.fly(n, h); return }
    // the wheel: quick to turn, quicker to come back, and quickest when it catches a slide
    const catching = this.steer * k.steer < 0 || (Math.abs(this.drift) > 0.2 && k.steer * this.drift < 0)
    this.steer += clamp(k.steer - this.steer, -h * (catching ? 9 : k.steer ? 4.6 : 7), h * (catching ? 9 : k.steer ? 4.6 : 7))
    this.gas += (k.gas - this.gas) * Math.min(1, h * 12); this.braking += ((k.hand ? 0.35 : 0) + k.brake * 0.65 > 0.1 ? 1 - this.braking : -this.braking) * Math.min(1, h * 14)
    const s = this.steer, b = turn(this.a - this.way), v = this.v, m = Math.abs(b)

    // what makes the back loose: the handbrake, or a stab at the brake with the wheel turned
    if (k.hand && v > 7) this.loose = Math.min(1, this.loose + h * 7)
    else if (k.brake > 0.5 && Math.abs(s) > 0.55 && v > 17) this.loose = Math.min(1, this.loose + h * 3.2)
    else if (this.loose > 0) {
      // the gas keeps it going while there is an angle; without one, or without gas, the tyres bite
      const keep = m > 0.17 && k.gas > 0.4 && v > 9
      this.loose = Math.max(0, this.loose - h * (keep ? 0 : m > 0.17 ? 1.1 : 2.6))
    }
    if (this.loose > 0.35 && m > 0.2) this.slid += v * h
    else if (this.loose < 0.1 && this.slid) { if (this.slid > 22 && this.rub < 0.1) this.push = Math.min(7, 1.5 + this.slid * 0.045); this.slid = 0 }
    const l = this.loose > 0.35 ? 1 : this.loose / 0.35, side = m > 0.03 ? Math.sign(b) : Math.sign(s) || 1

    // holding the road: the nose goes where the wheels point, as far as the tyres allow
    const grip = GRIP * this.hold * (k.brake > 0.5 ? 0.86 : 1), most = Math.min(v / 8.5, grip / Math.max(v, 1))
    let want = s * most
    // the road's own bend is given for nothing, more to those who steer the right way, and the nose is drawn along the road
    const lean = turn(at.a - this.way), bend = v * at.k
    if (this.help > 0 && v > 5) {
      const asks = s === 0 ? 0.55 : s * at.k > 0 ? 0.45 : 0.1
      want += clamp(bend * asks + lean * (s === 0 ? 1.5 : 0.35), -most * 0.62, most * 0.62) * this.help * (1 - l)
      want = clamp(want, -most * 1.12, most * 1.12)
    }
    // sliding: the wheel asks for an angle. Into the bend is more of it, the other way is less, and hands off lets it settle and straighten with the road
    // the first angle is small, and opens the longer the slide goes on
    const wide = 0.62 + 0.32 * Math.min(1, this.slid / 60), into = s * side, rest = 0.36 * clamp((bend * side) / 0.35, 1 - this.help, 1), to = side * clamp(into > 0 ? rest + (wide - rest) * into : rest + 0.7 * into, -0.12, MOST) * (0.35 + 0.65 * Math.min(1, v / 20)) * (k.gas > 0.4 || k.hand ? 1 : 0.55)
    // the angle pulls it round
    const pull = (LOOSE * this.hold * clamp(Math.sin(b) * 1.55, -1, 1) * (0.82 + 0.18 * k.gas)) / Math.max(v, 6)
    // and the road takes a share of it: a slide the right way round is carried along the bend, as far as the tyres can, wider or tighter as the wheel asks
    const most_ = (LOOSE * 1.55 * this.hold) / Math.max(v, 6), led = clamp(bend + lean * 1.2 - at.d * 0.03 + s * 0.10, -most_, most_), round = pull + (led - pull) * Math.min(1, this.help * (Math.sign(bend) === side && Math.abs(bend) > 0.1 ? 1.45 : 0.3))
    const loose = clamp(round + (to - b) * 3.1 + (k.hand ? s * 0.55 : 0), -2.7, 2.7)
    const aim = want * (1 - l) + loose * l
    this.yaw += (aim - this.yaw) * Math.min(1, h * (l > 0.5 ? 7.5 : 10)) * (off * 0.9 + 0.1)
    this.a = turn(this.a + this.yaw * h * off)
    // where it is going comes after where it points
    const bites = 9.5 - 4 * clamp((v - 20) / 40, 0, 1), follow = clamp(b * bites, -grip * 1.15 / Math.max(v, 3), grip * 1.15 / Math.max(v, 3))
    this.way = turn(this.way + (follow * (1 - l) + round * l) * h)

    // along the road: the engine, the air, the brakes, and what sliding costs
    const top = TOP * this.power + this.tow * 6 + this.boost * MORE, air = v / top, pulls = 15.5 * this.power * (1 - air * air) * (0.55 + 0.45 * Math.min(1, v / 9) + 0.12 * (1 - air)) * (this.shift > 0 ? 0.35 : 1)
    let go = k.gas * (pulls + this.boost * 8.5 * (1 - 0.35 * l)) * (1 - 0.10 * l) - (k.gas ? 0 : 2.2 + v * 0.03) - 9.8 * at.up * Math.cos(this.way - at.a)
    go -= k.brake * (v > 0.5 ? 23 : 0) * (1 - 0.72 * l) + (k.hand ? 6.5 : 0) + l * Math.sin(Math.min(m, 1.2)) * (2.6 + v * 0.085)
    go -= l * this.help * Math.max(0, Math.abs(v * bend) - LOOSE * 1.15 * this.hold) * 1.5 // too fast for this bend: the slide itself takes the speed off
    if (this.push > 0) { const p = Math.min(this.push, h * 9); this.push -= p; if (v < top * 1.06) this.v += p }
    this.v = Math.max(0, this.v + go * h)
    if (this.v < 0.3 && !k.gas) this.v = 0

    this.x += Math.cos(this.way) * this.v * h; this.z -= Math.sin(this.way) * this.v * h
    find(this.x, this.z, at.i, at)
    this.wall(h); this.ramp(h)
    const past = turn(this.a - this.way); if (Math.abs(past) > 1.15 && this.v > 1) this.a = turn(this.way + Math.sign(past) * 1.15)
    this.y = at.y
    const d = at.s - this.was; this.run += d > n / 2 ? d - n : d < -n / 2 ? d + n : d; this.was = at.s

    // gears, for the ear and the dial
    if (this.shift > 0) this.shift -= h
    const g = this.gear; if (g < 5 && v > GEARS[g] * 1.02 && this.shift <= 0) { this.gear++; this.shift = 0.16; this.pv -= 0.25 } else if (g > 1 && v < GEARS[g - 1] * 0.86) this.gear--
    const lo = GEARS[this.gear - 1] * 0.55, hi = GEARS[this.gear], r = clamp((v - lo) / (hi - lo), 0, 1.05) * 0.78 + 0.2 + l * 0.12 * Math.min(1, m * 2)
    this.revs += (Math.min(1.04, r) - this.revs) * Math.min(1, h * 16)
    // the body on its springs
    const side_ = this.yaw * v * (1 - l) + round * v * l, sr = clamp(side_ * 0.0042, -0.085, 0.085), sp = clamp(-go * 0.0021, -0.03, 0.045) + this.tilt
    this.rv += ((sr - this.roll) * 95 - this.rv * 9.5) * h; this.roll += this.rv * h
    this.pv += ((sp - this.pitch) * 120 - this.pv * 10) * h; this.pitch += this.pv * h
    this.knock *= Math.exp(-5.5 * h); this.rub *= Math.exp(-14 * h)
  }

  /** Over a ramp: up it, off its end, or against its side. */
  private ramp(h: number) {
    const at = this.at, g = rise(at.s, at.d)
    if (g > this.high + 0.45) { // from the side it is a wall
      let r = RAMPS[0]; for (const q of RAMPS) if (Math.abs(at.d - q.d) < q.wide && Math.abs(at.s - q.s) < 30) r = q
      const side = Math.sign(at.d - r.d) || 1, to = r.d + side * (r.wide + 0.02), by = to - at.d; this.x -= Math.sin(at.a) * by; this.z -= Math.cos(at.a) * by; at.d = to; this.way = this.a = turn(at.a + side * 0.02); this.loose *= 0.3
      if (this.knock < 0.3) { this.knock = 0.3; this.onHit?.({ hard: 0.3, side: -side, x: this.x, z: this.z }) } this.v *= 0.97; return
    }
    if (g > 0) { this.climb = (g - this.high) / h; this.high = g; this.tilt = this.v > 1 ? clamp(this.climb / this.v, 0, 0.16) : 0 }
    else if (this.high > 0.05) { this.vy = clamp(this.climb, 0, 9); this.aloft = h; this.loose = 0; this.climb = 0 } else { this.high = 0; this.tilt = 0; this.climb = 0 }
  }
  /** Nobody steers up there: it goes the way it went, and the road's own bend is given to it, or a long jump would end in the wall. */
  private fly(n: number, h: number) {
    const at = this.at, along = turn(at.a - this.way); this.aloft += h; this.vy -= DOWN * h; this.high += this.vy * h
    this.way = turn(this.way + (at.k * this.v + clamp(along * 0.8, -0.2, 0.2)) * h); this.yaw *= Math.exp(-2 * h); this.a = turn(this.a + this.yaw * h + turn(this.way - this.a) * h * 2.2); this.v *= 1 - 0.02 * h; this.steer *= Math.exp(-3 * h)
    this.x += Math.cos(this.way) * this.v * h; this.z -= Math.sin(this.way) * this.v * h; find(this.x, this.z, at.i, at); this.wall(h); this.y = at.y; const d = at.s - this.was; this.run += d > n / 2 ? d - n : d < -n / 2 ? d + n : d; this.was = at.s
    this.tilt = clamp(this.vy * 0.011, -0.075, 0.10); this.pv += ((this.tilt - this.pitch) * 60 - this.pv * 9) * h; this.pitch += this.pv * h; this.rv += (-this.roll * 40 - this.rv * 6) * h; this.roll += this.rv * h; this.revs += (0.97 - this.revs) * h * 6; this.knock *= Math.exp(-5.5 * h); this.rub *= Math.exp(-14 * h)
    const g = rise(at.s, at.d); if (this.high <= g && this.vy < 0) { const t = this.aloft; this.high = g; this.aloft = 0; this.tilt = 0; this.pv += this.vy * 0.05; this.knock = Math.max(this.knock, Math.min(0.5, -this.vy * 0.05)); this.vy = 0; this.climb = 0; this.onLand?.(t) }
  }

  /** The wall takes the part of the speed that goes into it and a little of the rest, and the nose is laid along it. It stops nobody. */
  private wall(h: number) {
    const at = this.at, nose = turn(this.a - at.a), wide = 0.92 + 1.25 * Math.abs(Math.sin(nose)), room = at.w - wide
    if (Math.abs(at.d) <= room) return
    const side = Math.sign(at.d), deep = Math.abs(at.d) - room, off = turn(this.way - at.a), into = Math.sin(off) * side * this.v
    this.x += Math.sin(at.a) * side * deep; this.z += Math.cos(at.a) * side * deep; at.d = side * room
    this.rub = Math.min(1, 0.35 + this.v / 45); this.rubSide = side
    if (into > 0) {
      const along = Math.cos(off) * this.v
      this.way = turn(at.a + (Math.cos(off) < 0 ? Math.PI : 0) - side * 0.035 * Math.min(1, into / 4)); this.v = Math.max(0, Math.abs(along) - into * 1.25)
      if (into > 2.4) { const hard = Math.min(1, into / 16); if (this.knock < hard) { this.knock = hard; this.onHit?.({ hard, side, x: this.x, z: this.z }) } this.rv += side * into * 0.05; this.loose *= 0.4; this.push = this.slid = 0 }
    }
    // the nose is pushed off the wall
    const past = nose * side; if (past > -0.03) { this.a = turn(this.a - side * (past + 0.05) * Math.min(1, h * 9)); this.yaw *= 1 - Math.min(1, h * 12) }
    this.v = Math.max(0, this.v - (6 + this.v * 0.26) * h)
  }
}

