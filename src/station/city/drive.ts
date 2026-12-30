import { reins } from '../reins.ts'
import * as THREE from 'three'
import { blow, HEAVY, Spring, touch, WIDE, type Box, type Kind, type Shove, type Touch } from './impact.ts'

/** The taxi that can be driven. It holds the road until the handbrake is pulled, and it can mount a kerb but not cross a square. */

const BASE = 2.785, TOP = 19, BACK = -5
/** the outline that must stay on the road: ahead of the middle, and to the side */
const RIM: [number, number][] = [[2.3, 0.8], [2.3, -0.8], [0, 0.85], [0, -0.85], [-2.3, 0.8], [-2.3, -0.8]]
export interface Town {
  road(x: number, z: number): boolean
  level(x: number, z: number): number
  /** lamp posts in the way go over; how many did */
  fell(x: number, z: number, a: number, vx: number, vz: number): number
  /** pulls the camera in front of whatever stands between it and the car */
  lens(cx: number, cz: number, x: number, z: number): [number, number, number]
  /** how high whatever stands there is; without it every edge counts as a kerb */
  tall?(x: number, z: number): number
  /** metres it can go that way before the ground is still on its way here, as far as anybody needs to know */
  known?(x: number, z: number, dx: number, dz: number): number
}
/** Something else on the road, as the traffic lists it. */
export interface Other { x: number; z: number; long: number; v?: number; ax?: number; az?: number; kind?: Kind }
/** One blow: where, which way it pushes the car, how fast that was, and what it ran into. */
export interface Blow { x: number; z: number; nx: number; nz: number; hard: number; what: 'wall' | 'kerb' | 'car' | 'post'; who: Other | null; shove: Shove }
export class Drive {
  /** where it waits to be taken, and which way it faces: the angle of its nose, 0 along +x, turning towards -z */
  x = -152; z = 21.2; y = 4.2; a = Math.PI
  vx = 0; vz = 0; steer = 0; rolled = 0; brake = 0; roll = 0; pitch = 0
  driven = false
  /** how much the back wheels slide, 0 to 1, and how wet the road is */
  slip = 0
  wet = 0
  /** a knock, for the camera and the ear, dying away */
  knock = 0
  onKnock: ((hard: number) => void) | null = null
  /** told of every real blow. The same object every time: read it at once */
  onBlow: ((b: Blow) => void) | null = null
  /** something it is scraping along now: where, and how fast */
  readonly rub = { v: 0, x: 0, z: 0, what: 'kerb' as Blow['what'] }
  /** nobody wants things to shake */
  still = false
  /** time runs slower for a moment after the hardest blows */
  private slow = 0
  /** turned by a blow rather than by the wheel */
  private spin = 0
  private dive = new Spring(95, 7.5, 0.11); private tip = new Spring(80, 6.5, 0.10); private lean = 0; private dip = 0
  private hush = 0
  private readonly me: Box = { x: 0, z: 0, ax: 1, az: 0, h: 2.35, w: 0.85 }
  private readonly it: Box = { x: 0, z: 0, ax: 1, az: 0, h: 2.35, w: 0.85 }
  private readonly t: Touch = { deep: 0, nx: 0, nz: 0, x: 0, z: 0 }
  private readonly shove: Shove = { vx: 0, vz: 0, spin: 0, hard: 0 }
  private readonly b: Blow = { x: 0, z: 0, nx: 0, nz: 0, hard: 0, what: 'wall', who: null, shove: { vx: 0, vz: 0, spin: 0, hard: 0 } }
  private town: Town
  private look = Math.PI
  private eye = new THREE.Vector3()
  private fresh = true
  private wide = 0
  constructor(town: Town) { this.town = town; this.y = town.level(this.x, this.z) }
  /** along its nose, in metres a second */
  /** how long he has been asking it to go */
  asked = 0
  get speed() { return this.vx * Math.cos(this.a) - this.vz * Math.sin(this.a) }
  /** how much of the car's outline would be in something */
  private caught(x: number, z: number, a: number) {
    const c = Math.cos(a), s = Math.sin(a); let n = 0
    for (const [f, r] of RIM) if (!this.town.road(x + c * f + s * r, z - s * f + c * r)) n++
    return n
  }
  /** is there room? A car that is caught on something already may go any way that does not catch it more, or it would never get free */
  private fits(x: number, z: number, a: number) { const n = this.caught(x, z, a); return !n || n <= this.caught(this.x, this.z, this.a) }
  /** how open the road is around a spot */
  private room(x: number, z: number) { let n = 0; for (const r of [2.4, 3.2, 4]) for (let k = 0; k < 12; k++) if (this.town.road(x + Math.cos(k * 0.524) * r, z + Math.sin(k * 0.524) * r)) n++; return n }
  /** for how long it has been told to go and could not, and the way out */
  private jam = 0
  private out: [number, number] | null = null
  high(x: number, z: number) { return this.town.level(x, z) }
  take() { this.driven = true; this.fresh = true; this.look = this.a }
  leave() { this.driven = false; this.vx = this.vz = 0; this.steer = this.slip = 0; this.spin = this.slow = this.knock = this.rub.v = 0; this.dive.still(); this.tip.still() }
  /** how deep it would be in another car there. One it is in already may only be left, not entered further */
  private deep(o: Other, x: number, z: number, a: number) {
    const q = this.it, m = this.me; q.x = o.x; q.z = o.z; q.ax = o.ax ?? 1; q.az = o.az ?? 0; q.h = o.long / 2; q.w = WIDE[o.kind ?? 'taxi']
    m.x = x; m.z = z; m.ax = Math.cos(a); m.az = -Math.sin(a); return touch(m, q, this.t) ? this.t.deep : 0
  }
  private struck(others: Other[], x: number, z: number, a: number): Other | null {
    for (const o of others) { const u = o.x - x, w = o.z - z, far = o.long / 2 + 2.6; if (u * u + w * w > far * far) continue; const d = this.deep(o, x, z, a); if (d > 0 && d > this.deep(o, this.x, this.z, this.a) + 1e-4) { this.deep(o, x, z, a); return o } }
    return null
  }
  /** Somebody in the way, measured against the car's own outline. */
  private person(thin: { x: number; z: number }[], x: number, z: number, a: number) { return this.among(thin, x, z, a) || this.among(this.crowd, x, z, a) }
  /** passers-by in the street, for him to brake for; whoever is on a bridge above does not count */
  crowd: readonly { x: number; z: number; y?: number }[] = []
  private among(all: readonly { x: number; z: number; y?: number }[], x: number, z: number, a: number) {
    const c = Math.cos(a), s = Math.sin(a)
    for (const o of all) { if (o.y !== undefined && Math.abs(o.y - this.y) > 2) continue; const u = o.x - x, w = o.z - z; if (Math.abs(c * u - s * w) < 2.5 && Math.abs(s * u + c * w) < 1.05 && Math.hypot(u, w) < Math.hypot(o.x - this.x, o.z - this.z)) return true }
    return false
  }
  /** is anybody close ahead? */
  private ahead(all: readonly { x: number; z: number; y?: number }[], far: number) {
    const c = Math.cos(this.a), s = Math.sin(this.a)
    for (const o of all) { const u = o.x - this.x, w = o.z - this.z, f = c * u - s * w; if (f > 0 && f < far && Math.abs(s * u + c * w) < 1.15 && (o.y === undefined || Math.abs(o.y - this.y) < 2)) return true }
    return false
  }
  /** Nobody stands in the car: puts them beside it, on the nearer side with room. */
  beside(o: { x: number; z: number }, free: (x: number, z: number) => boolean) {
    const c = Math.cos(this.a), s = Math.sin(this.a), u = o.x - this.x, w = o.z - this.z, f = c * u - s * w, r = s * u + c * w
    if (Math.abs(f) > 2.6 || Math.abs(r) > 1.12) return
    for (const side of r < 0 ? [-1, 1] : [1, -1]) { const x = this.x + c * f + s * side * 1.14, z = this.z - s * f + c * side * 1.14; if (free(x, z) || side === (r < 0 ? 1 : -1)) { o.x = x; o.z = z; return } }
  }
  /** What stops it at the edge of the road: where, which way back, and whether that is a wall or only a kerb. */
  private edge(x: number, z: number, a: number, vx: number, vz: number) {
    const c = Math.cos(a), s = Math.sin(a), t = this.t; let n = 0; t.x = t.z = t.nx = t.nz = 0
    for (const [f, r] of RIM) { const u = x + c * f + s * r, w = z - s * f + c * r; if (!this.town.road(u, w)) { t.x += u; t.z += w; n++ } }
    t.x = n ? t.x / n : x; t.z = n ? t.z / n : z
    return this.side(vx, vz)
  }
  /** the same for the spot in `t` */
  private side(vx: number, vz: number) {
    const t = this.t; t.nx = t.nz = 0
    for (const d of [0.7, 1.4]) for (let k = 0; k < 12; k++) { const u = Math.cos(k * 0.5236), w = Math.sin(k * 0.5236); if (this.town.road(t.x + u * d, t.z + w * d)) { t.nx += u; t.nz += w } }
    const l = Math.hypot(t.nx, t.nz), v = Math.hypot(vx, vz) || 1
    if (l > 0.8) { t.nx /= l; t.nz /= l } else { t.nx = -vx / v; t.nz = -vz / v }
    const up = this.town.tall, y = this.y + 0.7
    return up && (up.call(this.town, t.x - t.nx * 0.5, t.z - t.nz * 0.5) > y || up.call(this.town, t.x - t.nx * 1.2, t.z - t.nz * 1.2) > y) ? 'wall' as const : 'kerb' as const
  }
  /** Take a blow at `t`: it is thrown back, turned, dives and rocks, and whoever listens hears of it. */
  private take_(what: Blow['what'], who: Other | null) {
    const { t, shove, b } = this, m1 = HEAVY.taxi, m2 = who ? HEAVY[who.kind ?? 'taxi'] : 1e9, ov = who?.v ?? 0, ox = (who?.ax ?? 0) * ov, oz = (who?.az ?? 0) * ov
    blow(t.x - this.x, t.z - this.z, t.nx, t.nz, this.vx - ox, this.vz - oz, m2 / (m1 + m2), shove); if (!shove.hard) return
    if (what === 'kerb') { shove.spin *= 0.5 } // it only stops the wheels
    this.vx += shove.vx; this.vz += shove.vz; this.spin = THREE.MathUtils.clamp(this.spin + shove.spin, -2.6, 2.6)
    const c = Math.cos(this.a), s = Math.sin(this.a), f = shove.vx * c - shove.vz * s, r = shove.vx * s + shove.vz * c
    this.dive.kick(f * 0.13); this.tip.kick(-r * 0.16)
    if (this.hush > 0) return
    this.hush = 0.14; this.jar(shove.hard)
    b.x = t.x; b.z = t.z; b.nx = t.nx; b.nz = t.nz; b.hard = shove.hard; b.what = what; b.who = who
    b.shove.hard = shove.hard; b.shove.vx = b.shove.vz = b.shove.spin = 0
    if (who) blow(t.x - who.x, t.z - who.z, -t.nx, -t.nz, ox - this.vx + shove.vx, oz - this.vz + shove.vz, m1 / (m1 + m2), b.shove)
    this.onBlow?.(b)
  }
  private jar(v: number) { this.knock = Math.max(this.knock, Math.min(1, v / 12)); this.onKnock?.(this.knock); if (v > 9 && !this.still) this.slow = 0.26 }

  step(dt: number, keys: Set<string>, others: Other[], thin: { x: number; z: number }[]) {
    const gas = this.driven ? Number(keys.has('w')) - Number(keys.has('s')) || reins.gas : 0, turn = this.driven ? Number(keys.has('a')) - Number(keys.has('d')) || reins.turn : 0, hand = this.driven && keys.has('hand'); this.asked = gas ? this.asked + dt : 0
    if (this.slow > 0) { this.slow -= dt; dt *= 0.35 }
    this.hush -= dt; this.rub.v = 0
    // somebody is in the way and he sees them: the brakes go on by themselves
    let near = false; const go = this.speed; if (go > 2) { const far = 3.2 + (go * go) / 22; near = this.ahead(thin, far) || this.ahead(this.crowd, far) }
    // straight at the edge of a square, where cars may not go: he stands on the brakes rather than stop against nothing
    if (!near && go > 1.2 && Math.abs(this.steer) < 0.12) { const c = Math.cos(this.a), s = Math.sin(this.a); for (let d = 3; d < 3 + (go * go) / 24; d += 0.8) if (!this.town.road(this.x + c * d, this.z - s * d)) { this.t.x = this.x + c * d; this.t.z = this.z - s * d; near = this.side(c, -s) === 'kerb' && -(c * this.t.nx - s * this.t.nz) > 0.72; break } }
    // ground that has not come yet: he goes only as fast as he can still stop before it
    const way = Math.hypot(this.vx, this.vz), cap = way > 3 && this.town.known ? Math.sqrt(14 * Math.max(0, this.town.known(this.x, this.z, this.vx / way, this.vz / way) - 6)) : TOP * 2
    for (let left = Math.min(dt, 0.1); left > 0; left -= 0.016) {
      const h = Math.min(left, 0.016), c = Math.cos(this.a), s = Math.sin(this.a)
      let f = this.vx * c - this.vz * s, r = this.vx * s + this.vz * c
      const slow = near || (gas !== 0 && gas * f < -0.4) // the other way from the one it is going: that is the brake
      if (hand) f -= Math.sign(f) * Math.min(Math.abs(f), 5.5 * h)
      else if (slow) f = near ? Math.max(0, f - 12.5 * h) : f + gas * 11 * h
      else if (gas) f += gas * (gas > 0 ? 5.6 * (1 - Math.max(0, f) / TOP) : 3.2 * (1 - Math.min(0, f) / BACK)) * h
      if (Math.abs(f) > cap) f = Math.sign(f) * Math.max(cap, Math.abs(f) - 9 * h)
      f -= f * (gas ? 0.02 : 0.55) * h; if (!gas && Math.abs(f) < 0.12) f = 0
      r *= Math.exp(-(hand ? 1.7 - 0.7 * this.wet : 9.5 - 5.2 * this.wet) * h)
      const slides = Math.min(1, Math.max(Math.abs(r) / 3.2 - 0.22, hand ? Math.abs(f) / 7 - 0.15 : 0, slow && Math.abs(f) > 7 ? 0.5 : 0)); this.slip += (Math.max(0, slides) - this.slip) * Math.min(1, h * 14)
      // less lock at speed, and the wheel comes back by itself
      const most = 0.62 / (1 + Math.abs(f) * 0.115), aim = turn * most
      this.steer += (aim - this.steer) * Math.min(1, h * (turn ? 5.5 : 8))
      const a = this.a + ((f * Math.tan(this.steer)) / BASE) * h * (hand ? 1.45 : 1) + this.spin * h; let vx = f * c + r * s, vz = -f * s + r * c
      if (this.town.fell(this.x, this.z, a, vx, vz)) {
        const v = Math.hypot(vx, vz), g = f < 0 ? -1 : 1, t = this.t; f *= 0.72; t.nx = -vx / v; t.nz = -vz / v; t.x = this.x + c * 2.3 * g; t.z = this.z - s * 2.3 * g
        vx *= 0.72; vz *= 0.72; this.dive.kick(-g * v * 0.05); this.jar(Math.max(4.2, v * 0.6))
        const b = this.b; b.x = t.x; b.z = t.z; b.nx = t.nx; b.nz = t.nz; b.hard = Math.max(3, v * 0.55); b.what = 'post'; b.who = null; this.onBlow?.(b)
      }
      const x = this.x + vx * h, z = this.z + vz * h
      const who = this.struck(others, x, z, a), hits = (x: number, z: number, a: number) => !!this.struck(others, x, z, a) || this.person(thin, x, z, a)
      const hit = !!who || this.person(thin, x, z, a)
      if (!hit && this.fits(x, z, a)) { this.x = x; this.z = z; this.a = a; this.vx = vx; this.vz = vz }
      else {
        const now = Math.hypot(vx, vz); let slid = false, what: Blow['what'] = 'car', into = 0
        if (hit && !who) { this.vx = this.vz = this.spin = 0; if (now > 1) this.dive.kick(-Math.sign(f) * 0.25); f = 0 } // a person: it stands at once, and nobody is touched
        else {
          if (who) { this.deep(who, x, z, a); into = -((vx - (who.ax ?? 0) * (who.v ?? 0)) * this.t.nx + (vz - (who.az ?? 0) * (who.v ?? 0)) * this.t.nz) }
          else { what = this.edge(x, z, a, vx, vz); into = -(vx * this.t.nx + vz * this.t.nz) }
          if (into > 0.2 && now > 2.5) { const q = this.rub; q.v = now; q.x = this.t.x; q.z = this.t.z; q.what = what }
        }
        // hard: it is thrown back and turned
        if (into > (what === 'kerb' ? 3.4 : 2.2)) { this.vx = vx; this.vz = vz; this.take_(what, who); f = this.vx * c - this.vz * s; slid = true }
        // gently: along the kerb, if it can; otherwise it stops with a bump
        else if (f)
        for (const t of [0.06, -0.06, 0.14, -0.14, 0.26, -0.26, 0.45, -0.45, 0.7, -0.7, 1.1, -1.1]) {
          const b = this.a + t, k = f * (0.99 - Math.abs(t) * 0.08), ux = Math.cos(b) * k, uz = -Math.sin(b) * k
          if (Math.abs(f) > 0.02 && !hits(this.x + ux * h, this.z + uz * h, this.a + t * 0.12) && this.fits(this.x + ux * h, this.z + uz * h, this.a + t * 0.12)) { this.x += ux * h; this.z += uz * h; this.a += t * 0.12; this.vx = ux; this.vz = uz; slid = true; break }
        }
        if (!slid && f) { if (now > 2.5) { this.knock = Math.min(1, now / 12); this.onKnock?.(this.knock) } this.vx = -vx * 0.22; this.vz = -vz * 0.22 }
      }
      // stuck at a kerb with the pedal down: it eases itself towards the middle of the road, its nose the way the wheel is held
      if (gas && !hand && Math.abs(this.speed) < 0.7) this.jam += h; else if (Math.abs(this.speed) > 1.6 || !gas) { this.jam = 0; this.out = null }
      if (this.jam > 0.7) {
        if (!this.out || this.jam > 1) { this.jam = Math.min(this.jam, 0.75); let best = this.room(this.x, this.z); this.out = null; for (let k = 0; k < 16; k++) { const u = Math.cos(k * 0.393), v = Math.sin(k * 0.393), n = this.room(this.x + u * 0.8, this.z + v * 0.8); if (n > best) { best = n; this.out = [u, v] } } }
        const [u, v] = this.out ?? [0, 0], b = this.a + turn * gas * 0.8 * h, nx = this.x + u * 1.1 * h, nz = this.z + v * 1.1 * h
        for (const [p, q, w] of [[nx, nz, b], [nx, nz, this.a], [this.x, this.z, b]]) if (this.fits(p, q, w) && !hits(p, q, w)) { this.x = p; this.z = q; this.a = w; break }
      }
      this.spin *= Math.exp(-4.2 * h); this.rolled += f * h
      const stop = slow || hand ? 1 : 0; this.brake += (stop - this.brake) * Math.min(1, h * 12)
      // the body leans out of a bend and dips under the brakes
      this.lean += (THREE.MathUtils.clamp((f * f * Math.tan(this.steer)) / BASE / 160, -0.055, 0.055) - this.lean) * Math.min(1, h * 6)
      this.dip += ((slow || hand ? -0.022 * Math.min(1, Math.abs(f) / 6) : gas > 0 && f < 12 ? 0.013 : 0) - this.dip) * Math.min(1, h * 6)
      this.dive.step(h); this.tip.step(h); this.pitch = this.dip + this.dive.x; this.roll = this.lean + this.tip.x
    }
    this.knock *= Math.exp(-dt * 6)
    const c = Math.cos(this.a), s = Math.sin(this.a), up = (this.town.level(this.x + c * 1.4, this.z - s * 1.4) + this.town.level(this.x - c * 1.4, this.z + s * 1.4)) / 2
    this.y += (up - this.y) * Math.min(1, dt * 9)
  }
  /** Behind it and a little above; `orbit` turns the view by hand. */
  shot(dt: number, orbit: number, tilt: number) {
    const v = this.speed, back = v < -0.8 ? Math.PI : 0
    let t = this.a + back - this.look; t = Math.atan2(Math.sin(t), Math.cos(t)); this.look += this.fresh ? t : t * Math.min(1, dt * (back ? 1.6 : 3.4))
    const b = this.look - orbit, far = 6.3 + Math.max(0, v) * 0.045, cx = this.x - Math.cos(b) * far, cz = this.z + Math.sin(b) * far, [lx, lz] = this.town.lens(cx, cz, this.x, this.z)
    const to = new THREE.Vector3(lx, Math.max(this.town.level(lx, lz) + 0.8, this.y + 2.15 + Math.max(0, 5.5 - Math.hypot(lx - this.x, lz - this.z)) * 0.45 + tilt * 4), lz)
    if (this.fresh) this.eye.copy(to); else { this.eye.lerp(to, Math.min(1, dt * 14)) }
    this.wide += (THREE.MathUtils.clamp(v / TOP, 0, 1) - this.wide) * Math.min(1, dt * 3); this.fresh = false
    // a sharp jolt that rings out: small for a kerb, enough to feel for a wall
    const n = performance.now() * 0.001, w = this.still ? 0 : this.knock * (0.05 + 0.2 * this.knock), j = w * Math.sin(n * 61), q = w * 0.7 * Math.sin(n * 47 + 1.3)
    return { p: [this.eye.x + Math.sin(b) * q, this.eye.y + j, this.eye.z + Math.cos(b) * q] as [number, number, number], t: [this.x + Math.cos(b) * 3.2, this.y + 1.15 + j * 0.45, this.z - Math.sin(b) * 3.2] as [number, number, number], fov: 54 + 13 * this.wide * this.wide }
  }
}
