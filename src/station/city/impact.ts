/** What happens when things run into each other: plain sums, no pictures. Lengths in metres, weights in tonnes, seconds. */

/** Something on wheels seen from above: its middle, the way it points, half its length and half its width. */
export interface Box { x: number; z: number; ax: number; az: number; h: number; w: number }
export const WIDE = { taxi: 0.85, minibus: 1.0, bus: 1.25 } as const, HEAVY = { taxi: 1.4, minibus: 3.6, bus: 11 } as const
export type Kind = keyof typeof WIDE

export interface Touch { deep: number; nx: number; nz: number; x: number; z: number }
/** How far two boxes are in each other. The push that parts them points towards the first. Nothing when they are apart. */
export function touch(a: Box, b: Box, o: Touch): boolean {
  const dx = a.x - b.x, dz = a.z - b.z; o.deep = 1e9
  for (let i = 0; i < 4; i++) {
    const q = i < 2 ? a : b, ux = i % 2 ? -q.az : q.ax, uz = i % 2 ? q.ax : q.az
    const ra = a.h * Math.abs(a.ax * ux + a.az * uz) + a.w * Math.abs(-a.az * ux + a.ax * uz), rb = b.h * Math.abs(b.ax * ux + b.az * uz) + b.w * Math.abs(-b.az * ux + b.ax * uz)
    const d = dx * ux + dz * uz, deep = ra + rb - Math.abs(d); if (deep <= 0) { o.deep = 0; return false }
    if (deep < o.deep) { const s = d < 0 ? -1 : 1; o.deep = deep; o.nx = ux * s; o.nz = uz * s }
  }
  // where: the middle of the corners of each that are in the other
  let x = 0, z = 0, n = 0
  for (let i = 0; i < 8; i++) {
    const q = i < 4 ? a : b, r = i < 4 ? b : a, f = i & 1 ? q.h : -q.h, s = i & 2 ? q.w : -q.w, px = q.x + q.ax * f - q.az * s, pz = q.z + q.az * f + q.ax * s, u = px - r.x, v = pz - r.z
    if (Math.abs(u * r.ax + v * r.az) <= r.h + 1e-6 && Math.abs(-u * r.az + v * r.ax) <= r.w + 1e-6) { x += px; z += pz; n++ }
  }
  if (n) { o.x = x / n; o.z = z / n } else { o.x = (a.x + b.x) / 2; o.z = (a.z + b.z) / 2 }
  return true
}

/** What a blow does to whoever takes it: change of speed along and across, and how fast it is turned. */
export interface Shove { vx: number; vz: number; spin: number; hard: number }
/** `rx, rz`: from its middle to where it was hit; `n`: the way it is pushed; `v`: how it moves past what it hits.
 * `much`: how much of the blow it takes itself, 1 against a wall. Turning is towards -z, like the angle of a car's nose. */
export function blow(rx: number, rz: number, nx: number, nz: number, vx: number, vz: number, much: number, o: Shove) {
  const into = -(vx * nx + vz * nz); o.hard = Math.max(0, into); o.vx = o.vz = o.spin = 0
  if (into <= 0) return o
  // steel folds rather than springs: the harder, the less comes back. Off its middle some of it goes into turning
  const back = 0.28 / (1 + into * 0.12), arm = rz * nx - rx * nz, turn = 2.08, j = ((1 + back) * into * much) / (1 + (arm * arm) / (turn * 2.2))
  const tx = -nz, tz = nx, along = vx * tx + vz * tz, rub = Math.max(-0.22 * j, Math.min(0.22 * j, -along * 0.5))
  o.vx = nx * j + tx * rub; o.vz = nz * j + tz * rub
  o.spin = ((rz * o.vx - rx * o.vz) / turn) * 0.55
  return o
}

/** Something that gives and comes back. */
export class Spring {
  x = 0; v = 0
  private k: number; private c: number; private most: number
  constructor(k: number, c: number, most: number) { this.k = k; this.c = c; this.most = most }
  kick(v: number) { this.v += v }
  step(h: number) { if (this.x === 0 && this.v === 0) return; this.v += (-this.k * this.x - this.c * this.v) * h; this.x += this.v * h; if (Math.abs(this.x) > this.most) { this.x = Math.sign(this.x) * this.most; this.v *= -0.2 } if (Math.abs(this.x) < 1e-5 && Math.abs(this.v) < 1e-4) this.x = this.v = 0 }
  still() { this.x = this.v = 0 }
}

/** Where the body is pressed in, each at one place, so deep, so wide. A blow beside an old one makes that one deeper. */
export const DENTS = 6
export class Dents {
  /** x y z depth, and the way in x y z with how wide, on the car itself: x ahead, z to the right */
  readonly at = new Float32Array(DENTS * 4)
  readonly dir = new Float32Array(DENTS * 4)
  /** lamps that are broken: front left, front right, back left, back right */
  readonly dark = [0, 0, 0, 0]
  /** everything it has taken, 1 is a good knock */
  sum = 0
  private n = 0
  add(x: number, y: number, z: number, dx: number, dy: number, dz: number, deep: number, wide: number) {
    const { at, dir } = this; this.sum += deep * 4; let i = -1
    for (let k = 0; k < Math.min(this.n, DENTS); k++) if (Math.hypot(at[k * 4] - x, at[k * 4 + 2] - z) < 0.42) { i = k; break }
    if (i < 0) { i = this.n++ % DENTS; at.set([x, y, z, 0], i * 4) }
    const l = Math.hypot(dx, dy, dz) || 1, now = Math.min(0.36, Math.hypot(at[i * 4 + 3], deep)), broad = Math.min(1.15, Math.max(wide, dir[i * 4 + 3] * (at[i * 4 + 3] ? 1 : 0)))
    at[i * 4 + 3] = now; dir.set([dx / l, dy / l, dz / l, broad], i * 4)
  }
  mend() { this.at.fill(0); this.dir.fill(0); this.dark.fill(0); this.sum = 0; this.n = 0 }
}

/** Small loose things that fly, bounce and lie still. Always the same few hundred: a new one takes the place of the oldest. */
export interface Stuff { fall: number; drag: number; back: number; grip: number }
export class Bits {
  readonly most: number
  readonly p: Float32Array; readonly v: Float32Array
  /** its age, how long it lasts, how big, which kind */
  readonly q: Float32Array
  /** how it is turned: around which way, so far, and how fast */
  readonly r: Float32Array
  /** how many of them there are at all; which are alive is in `q` */
  used = 0
  live = 0
  private next = 0
  private kinds: Stuff[]
  constructor(most: number, kinds: Stuff[]) { this.most = most; this.kinds = kinds; this.p = new Float32Array(most * 3); this.v = new Float32Array(most * 3); this.q = new Float32Array(most * 4); this.r = new Float32Array(most * 5) }
  put(kind: number, x: number, y: number, z: number, vx: number, vy: number, vz: number, long: number, big: number, rnd: () => number) {
    const i = this.next; this.next = (i + 1) % this.most; this.used = Math.max(this.used, i + 1)
    this.p[i * 3] = x; this.p[i * 3 + 1] = y; this.p[i * 3 + 2] = z; this.v[i * 3] = vx; this.v[i * 3 + 1] = vy; this.v[i * 3 + 2] = vz
    this.q[i * 4] = 0; this.q[i * 4 + 1] = long; this.q[i * 4 + 2] = big; this.q[i * 4 + 3] = kind
    const a = rnd() * 6.283, b = rnd() * 2 - 1, c = Math.sqrt(1 - b * b); this.r[i * 5] = Math.cos(a) * c; this.r[i * 5 + 1] = b; this.r[i * 5 + 2] = Math.sin(a) * c; this.r[i * 5 + 3] = rnd() * 6.283; this.r[i * 5 + 4] = (rnd() - 0.5) * 30
    this.live++
  }
  step(dt: number, floor: (x: number, z: number, y: number) => number, wind = 0) {
    if (!this.live) return
    let n = 0; const { p, v, q, r } = this
    for (let i = 0; i < this.used; i++) {
      const k = i * 4; if (q[k + 1] <= 0) continue
      q[k] += dt; if (q[k] >= q[k + 1]) { q[k + 1] = 0; continue }
      n++; const s = this.kinds[q[k + 3]], j = i * 3, slow = Math.exp(-s.drag * dt)
      if (r[i * 5 + 4] === 0 && s.back > 0) continue // it lies there
      v[j + 1] -= s.fall * dt; v[j] = v[j] * slow + wind * dt * s.drag; v[j + 1] *= slow; v[j + 2] *= slow
      p[j] += v[j] * dt; p[j + 1] += v[j + 1] * dt; p[j + 2] += v[j + 2] * dt; r[i * 5 + 3] += r[i * 5 + 4] * dt
      if (s.fall <= 0) continue
      const y = floor(p[j], p[j + 2], p[j + 1]) + 0.012
      if (p[j + 1] < y) {
        p[j + 1] = y; const hit = -v[j + 1]
        v[j + 1] = hit > 0.6 ? hit * s.back : 0; v[j] *= s.grip; v[j + 2] *= s.grip; r[i * 5 + 4] *= 0.5
        if (hit <= 0.6 && Math.hypot(v[j], v[j + 2]) < 0.25) { v[j] = v[j + 1] = v[j + 2] = 0; if (s.back > 0) { r[i * 5 + 4] = 0; r[i * 5] = r[i * 5 + 2] = 0.02; r[i * 5 + 1] = 1 } } // flat on the ground
      }
    }
    this.live = n; if (!n) this.used = this.next = 0
  }
  clear() { this.q.fill(0); this.live = this.used = this.next = 0 }
}

/** A cone, a bin, a box: the points it can stand or lie on, measured from its middle, and how light it is. */
export interface Form { rim: readonly (readonly [number, number, number])[]; gyr: number; kg: number; back: number; r: number }
const ring = (n: number, y: number, r: number) => Array.from({ length: n }, (_, i) => [Math.cos((i / n) * 6.2832) * r, y, Math.sin((i / n) * 6.2832) * r] as const)
const box = (a: number, b: number, c: number) => [-1, 1].flatMap((i) => [-1, 1].flatMap((j) => [-1, 1].map((k) => [i * a, j * b, k * c] as const)))
/** cone, bin, white foam box, crate, bundle of newspapers */
export const FORMS: readonly Form[] = [
  { rim: [...box(0.17, 0, 0.17).filter((_, i) => !(i & 2)).map(([x, , z]) => [x, -0.2, z] as const), [0.03, 0.5, 0], [-0.03, 0.5, 0]], gyr: 0.05, kg: 2, back: 0.35, r: 0.22 },
  { rim: [...ring(8, -0.46, 0.21), ...ring(8, 0.44, 0.24)], gyr: 0.1, kg: 9, back: 0.25, r: 0.26 },
  { rim: box(0.3, 0.16, 0.2), gyr: 0.05, kg: 0.6, back: 0.3, r: 0.3 },
  { rim: box(0.27, 0.15, 0.19), gyr: 0.045, kg: 2, back: 0.4, r: 0.28 },
  { rim: box(0.2, 0.13, 0.15), gyr: 0.02, kg: 8, back: 0.08, r: 0.22 },
]
/** One of them, with its own weight and turn. It costs nothing until it is touched. */
export class Loose {
  form: number
  x: number; y: number; z: number
  readonly home: readonly [number, number, number, number]
  /** how it is turned: a quaternion */
  a = 0; b = 0; c = 0; d = 1
  vx = 0; vy = 0; vz = 0; wx = 0; wy = 0; wz = 0
  awake = false; moved = false
  /** since when it has lain still, or been left alone */
  since = 0
  private calm = 0
  constructor(form: number, x: number, ground: number, z: number, turn: number) {
    this.form = form; let low = 0; for (const p of FORMS[form].rim) low = Math.min(low, p[1])
    this.x = x; this.y = ground - low; this.z = z; this.home = [x, this.y, z, turn]; this.b = Math.sin(turn / 2); this.d = Math.cos(turn / 2)
  }
  back() { [this.x, this.y, this.z] = this.home; this.a = this.c = 0; this.b = Math.sin(this.home[3] / 2); this.d = Math.cos(this.home[3] / 2); this.vx = this.vy = this.vz = this.wx = this.wy = this.wz = 0; this.awake = this.moved = false; this.since = 0 }
  /** `up`: how high above its middle it is struck: below it, it flies up and topples backwards */
  kick(vx: number, vy: number, vz: number, up: number) {
    this.vx += vx; this.vy += vy; this.vz += vz; const g = FORMS[this.form].gyr
    this.wx += (up * vz * 0.35) / Math.sqrt(g) ; this.wz -= (up * vx * 0.35) / Math.sqrt(g); this.wy += (vx - vz) * 0.25
    this.awake = this.moved = true; this.calm = this.since = 0
  }
  step(dt: number, floor: (x: number, z: number) => number, shut: (x: number, z: number) => boolean) {
    this.since += dt; if (!this.awake) return
    const f = FORMS[this.form]
    for (let left = Math.min(dt, 0.1); left > 1e-6; left -= 1 / 120) {
      const h = Math.min(left, 1 / 120); this.vy -= 9.8 * h
      const nx = this.x + this.vx * h, nz = this.z + this.vz * h
      if (shut(nx, this.z)) this.vx *= -0.3; else this.x = nx
      if (shut(this.x, nz)) this.vz *= -0.3; else this.z = nz
      this.y += this.vy * h
      const { a, b, c, d, wx, wy, wz } = this, k = h / 2
      this.a += (wx * d + wy * c - wz * b) * k; this.b += (wy * d + wz * a - wx * c) * k; this.c += (wz * d + wx * b - wy * a) * k; this.d += (-wx * a - wy * b - wz * c) * k
      const l = 1 / Math.hypot(this.a, this.b, this.c, this.d); this.a *= l; this.b *= l; this.c *= l; this.d *= l
      const y0 = floor(this.x, this.z); let deep = 0
      if (this.y - y0 < 0.75) {
        let on = 0; for (const p of f.rim) if (this.y + this.high(p) < y0) on++
        for (const p of f.rim) {
          const [px, py, pz] = this.turned(p), under = y0 - (this.y + py); if (under <= 0) continue
          deep = Math.max(deep, under)
          const ux = this.vx + this.wy * pz - this.wz * py, uy = this.vy + this.wz * px - this.wx * pz, uz = this.vz + this.wx * py - this.wy * px
          if (uy >= 0) continue
          // up from the ground, and held back along it
          const j = (-(1 + (uy < -0.8 ? f.back : 0)) * uy) / (1 + (px * px + pz * pz) / f.gyr) / Math.max(1, on * 0.6), s = Math.hypot(ux, uz), g = s > 1e-4 ? Math.min(0.55 * j, s * 0.4) / s : 0, jx = -ux * g, jz = -uz * g
          this.vx += jx; this.vy += j; this.vz += jz
          this.wx += (py * jz - pz * j) / f.gyr; this.wy += (pz * jx - px * jz) / f.gyr; this.wz += (px * j - py * jx) / f.gyr
        }
        if (deep) { this.y += deep * 0.4; const q = Math.exp(-h * 3); this.wx *= q; this.wy *= q; this.wz *= q }
      }
      const w = Math.hypot(this.wx, this.wy, this.wz); if (w > 22) { const q = 22 / w; this.wx *= q; this.wy *= q; this.wz *= q }
      this.calm = Math.hypot(this.vx, this.vy, this.vz) < 0.22 && w < 0.7 && deep < 0.02 && this.y - y0 < 0.75 ? this.calm + h : 0
      if (this.calm > 0.35) { this.awake = false; this.vx = this.vy = this.vz = this.wx = this.wy = this.wz = 0; break }
    }
  }
  private o: [number, number, number] = [0, 0, 0]
  private high(p: readonly [number, number, number]) { return this.turned(p)[1] }
  private turned([x, y, z]: readonly [number, number, number]) {
    const { a, b, c, d } = this, u = 2 * (b * z - c * y), v = 2 * (c * x - a * z), w = 2 * (a * y - b * x)
    this.o[0] = x + d * u + b * w - c * v; this.o[1] = y + d * v + c * u - a * w; this.o[2] = z + d * w + a * v - b * u; return this.o
  }
}

/** A car of the traffic that has been hit: how far it was pushed off its lane, how it rocks, and how long it stands there. */
export class Jolt {
  x = 0; z = 0; vx = 0; vz = 0; turn = 0; spin = 0
  readonly dive = new Spring(85, 7, 0.09); readonly tip = new Spring(70, 6, 0.09)
  hold = 0; age = 0
  /** its lights blink while it stands, and for a while after */
  hazard = 0
  hit(s: Shove, ax: number, az: number, heavy: number) {
    this.vx += s.vx; this.vz += s.vz; this.spin += s.spin; const f = s.vx * ax + s.vz * az, r = -s.vx * az + s.vz * ax
    this.dive.kick(f * 0.22 / Math.sqrt(heavy)); this.tip.kick(-r * 0.3 / Math.sqrt(heavy)); this.hold = Math.max(this.hold, 2.6 + Math.min(2.4, s.hard * 0.3)); this.hazard = this.hold + 5; this.age = 0
  }
  /** `v`: how fast it drives again. True once nothing is left of it. */
  step(dt: number, v: number) {
    this.age += dt; this.hold -= dt; this.hazard -= dt
    for (let left = Math.min(dt, 0.1); left > 0; left -= 0.016) { const h = Math.min(left, 0.016); this.dive.step(h); this.tip.step(h) }
    const l = Math.hypot(this.vx, this.vz), k = l > 0 ? Math.max(0, l - 7.5 * dt) / l : 0; this.vx *= k; this.vz *= k; this.spin *= Math.exp(-dt * 5)
    this.x += this.vx * dt; this.z += this.vz * dt; this.turn += this.spin * dt
    const far = Math.hypot(this.x, this.z); if (far > 1.2) { this.x *= 1.2 / far; this.z *= 1.2 / far } // the lanes are close together
    this.turn = Math.max(-0.4, Math.min(0.4, this.turn))
    // it steers back into its lane as it drives on
    if (this.hold < 0) { const q = Math.exp(-Math.min(v, 9) * dt * 0.28); this.x *= q; this.z *= q; this.turn *= q }
    return this.hazard < 0 && Math.hypot(this.x, this.z) < 0.02 && Math.abs(this.turn) < 0.01
  }
}
