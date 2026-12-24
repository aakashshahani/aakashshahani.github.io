import * as THREE from 'three'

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
}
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
  take() { this.driven = true; this.fresh = true; this.look = this.a }
  leave() { this.driven = false; this.vx = this.vz = 0; this.steer = this.slip = 0 }

  step(dt: number, keys: Set<string>, others: { x: number; z: number; long: number }[], thin: { x: number; z: number }[]) {
    const gas = this.driven ? Number(keys.has('w')) - Number(keys.has('s')) : 0, turn = this.driven ? Number(keys.has('a')) - Number(keys.has('d')) : 0, hand = this.driven && keys.has('hand'); this.asked = gas ? this.asked + dt : 0
    for (let left = Math.min(dt, 0.1); left > 0; left -= 0.016) {
      const h = Math.min(left, 0.016), c = Math.cos(this.a), s = Math.sin(this.a)
      let f = this.vx * c - this.vz * s, r = this.vx * s + this.vz * c
      const slow = gas !== 0 && gas * f < -0.4 // the other way from the one it is going: that is the brake
      if (hand) f -= Math.sign(f) * Math.min(Math.abs(f), 5.5 * h)
      else if (slow) f += gas * 11 * h
      else if (gas) f += gas * (gas > 0 ? 5.6 * (1 - Math.max(0, f) / TOP) : 3.2 * (1 - Math.min(0, f) / BACK)) * h
      f -= f * (gas ? 0.02 : 0.55) * h; if (!gas && Math.abs(f) < 0.12) f = 0
      r *= Math.exp(-(hand ? 1.7 - 0.7 * this.wet : 9.5 - 5.2 * this.wet) * h)
      const slides = Math.min(1, Math.max(Math.abs(r) / 3.2 - 0.22, hand ? Math.abs(f) / 7 - 0.15 : 0, slow && Math.abs(f) > 7 ? 0.5 : 0)); this.slip += (Math.max(0, slides) - this.slip) * Math.min(1, h * 14)
      // less lock at speed, and the wheel comes back by itself
      const most = 0.62 / (1 + Math.abs(f) * 0.115), aim = turn * most
      this.steer += (aim - this.steer) * Math.min(1, h * (turn ? 5.5 : 8))
      const a = this.a + ((f * Math.tan(this.steer)) / BASE) * h * (hand ? 1.45 : 1), vx = f * c + r * s, vz = -f * s + r * c
      if (this.town.fell(this.x, this.z, a, vx, vz)) { f *= 0.72; this.knock = Math.min(1, Math.abs(f) / 9); this.onKnock?.(Math.max(0.35, this.knock)) }
      const x = this.x + vx * h, z = this.z + vz * h
      // closer to another car, or to a person measured against the car's own outline
      const hits = (x: number, z: number, a: number) => others.some((o) => { const d = Math.hypot(o.x - x, o.z - z); return d < o.long * 0.36 + 1.9 && d < Math.hypot(o.x - this.x, o.z - this.z) })
        || thin.some((o) => { const u = o.x - x, w = o.z - z; return Math.abs(Math.cos(a) * u - Math.sin(a) * w) < 2.5 && Math.abs(Math.sin(a) * u + Math.cos(a) * w) < 1.05 && Math.hypot(u, w) < Math.hypot(o.x - this.x, o.z - this.z) })
      const hit = hits(x, z, a)
      if (!hit && this.fits(x, z, a)) { this.x = x; this.z = z; this.a = a; this.vx = vx; this.vz = vz }
      else {
        // along the kerb, if it can; otherwise it stops with a bump
        const now = Math.hypot(vx, vz); let slid = false
        for (const t of [0.06, -0.06, 0.14, -0.14, 0.26, -0.26, 0.45, -0.45, 0.7, -0.7, 1.1, -1.1]) {
          const b = this.a + t, k = f * (0.99 - Math.abs(t) * 0.08), ux = Math.cos(b) * k, uz = -Math.sin(b) * k
          if (Math.abs(f) > 0.02 && !hits(this.x + ux * h, this.z + uz * h, this.a + t * 0.12) && this.fits(this.x + ux * h, this.z + uz * h, this.a + t * 0.12)) { this.x += ux * h; this.z += uz * h; this.a += t * 0.12; this.vx = ux; this.vz = uz; slid = true; break }
        }
        if (!slid) { if (now > 2.5) { this.knock = Math.min(1, now / 12); this.onKnock?.(this.knock) } this.vx = -vx * 0.22; this.vz = -vz * 0.22 }
      }
      // stuck at a kerb with the pedal down: it eases itself towards the middle of the road, its nose the way the wheel is held
      if (gas && !hand && Math.abs(this.speed) < 0.7) this.jam += h; else if (Math.abs(this.speed) > 1.6 || !gas) { this.jam = 0; this.out = null }
      if (this.jam > 0.7) {
        if (!this.out || this.jam > 1) { this.jam = Math.min(this.jam, 0.75); let best = this.room(this.x, this.z); this.out = null; for (let k = 0; k < 16; k++) { const u = Math.cos(k * 0.393), v = Math.sin(k * 0.393), n = this.room(this.x + u * 0.8, this.z + v * 0.8); if (n > best) { best = n; this.out = [u, v] } } }
        const [u, v] = this.out ?? [0, 0], b = this.a + turn * gas * 0.8 * h, nx = this.x + u * 1.1 * h, nz = this.z + v * 1.1 * h
        for (const [p, q, w] of [[nx, nz, b], [nx, nz, this.a], [this.x, this.z, b]]) if (this.fits(p, q, w) && !hits(p, q, w)) { this.x = p; this.z = q; this.a = w; break }
      }
      this.rolled += f * h
      const stop = slow || hand ? 1 : 0; this.brake += (stop - this.brake) * Math.min(1, h * 12)
      // the body leans out of a bend and dips under the brakes
      this.roll += (THREE.MathUtils.clamp((f * f * Math.tan(this.steer)) / BASE / 160, -0.055, 0.055) - this.roll) * Math.min(1, h * 6)
      this.pitch += ((slow || hand ? -0.022 * Math.min(1, Math.abs(f) / 6) : gas > 0 && f < 12 ? 0.013 : 0) - this.pitch) * Math.min(1, h * 6)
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
    const j = this.knock * 0.12 * Math.sin(performance.now() * 0.06)
    return { p: [this.eye.x, this.eye.y + j, this.eye.z] as [number, number, number], t: [this.x + Math.cos(b) * 3.2, this.y + 1.15 + j, this.z - Math.sin(b) * 3.2] as [number, number, number], fov: 54 + 13 * this.wide * this.wide }
  }
}
