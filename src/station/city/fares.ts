import * as THREE from 'three'
import type { Pose } from '../engine'
import type { Person } from '../people'
import { sky } from './light'

/** Fares for the taxi. Somebody waits at a kerb and says where to; the ride ends in front of one of the big walls. */

const S = 2, X0 = -420, Z0 = -100, W = 420, H = 170 // the roads, in squares of two metres
export interface Goal { id: string; x: number; z: number; at: THREE.Vector3 }
interface Town { road(x: number, z: number): boolean; paved(x: number, z: number): boolean; free(x: number, z: number): boolean; level(x: number, z: number): number; tall(x: number, z: number): number }
interface Car { x: number; z: number; a: number; speed: number; asked: number }
/** where on the road each wall is seen well, and how high the camera goes up there to look over the trees */
const SEATS: Record<string, [x: number, z: number, up: number]> = { chess: [-203, 99, 12.5], prices: [-217, 59, 12.5], tides: [145, 19, 12.5], oldfilm: [131, 5, 15], racing: [-135, 1, 12.5], lesson: [-79, -23, 12.5] }
/** the clips and the words: what they ask for, and what they say on the way out */
const ASK: Record<string, string> = {
  prices: 'The old stock exchange, please. I am late for the opening bell.', chess: 'The chess table by the water, please. I feel lucky tonight.', racing: 'The big screen with the horses, please. And turn the meter on.',
  oldfilm: 'The square with the old lorry, please. My film is starting.', lesson: 'The language school, please. Class starts at seven.', tides: 'The sea wall, please. Before it floods.',
}
/** what the driver is told in writing */
const TO: Record<string, string> = { prices: 'the old exchange', chess: 'the chess table', racing: 'the racing screen', oldfilm: 'the old lorry', lesson: 'the language school', tides: 'the sea wall' }
/** What the fare in the back says when he hits something: `w` a woman, `m` a man. The last word is always about the thing that was hit. */
export const SHAKEN: Record<'wall' | 'car' | 'post', { id: string; yue: string; en: string }[]> = {
  wall: [
    { id: 'shaken-tea', yue: '我杯奶茶呀！', en: 'My milk tea!' },
    { id: 'shaken-licence', yue: '師傅，你個車牌邊度嚟㗎？', en: 'Driver, where did you get that licence?' },
    { id: 'shaken-rush', yue: '慢慢嚟，我唔趕時間㗎！', en: 'Take it easy, I am in no hurry!' },
    { id: 'shaken-discount', yue: '咁樣有冇得打折呀？', en: 'Do I get a discount for this?' },
  ],
  car: [
    { id: 'shaken-bumper', yue: '呢度唔係碰碰車呀！', en: 'These are not bumper cars!' },
    { id: 'shaken-sorry', yue: '快啲同人講聲唔好意思啦！', en: 'Go on, say sorry to them!' },
  ],
  post: [
    { id: 'shaken-post', yue: '支燈柱企咗喺度好耐㗎喇！', en: 'That lamp post has been there for years!' },
    { id: 'shaken-dark', yue: '好喇，而家黑媽媽喇。', en: 'Great, now it is dark.' },
  ],
}
export interface Said { id: string; en: string; yue: string; woman: boolean }

export class Fares {
  root = new THREE.Group()
  on = false
  /** nobody yet; at the kerb; walking to the car; aboard */
  state: 'none' | 'waits' | 'comes' | 'rides' = 'none'
  goal: Goal | null = null
  /** where a ride has just ended: its wall is being shown */
  shown: Goal | null = null
  done = 0
  /** the way there, for the map */
  route: [number, number][] = []
  /** how far it is still to drive */
  left = 0
  onSay: ((line: Said, from: { x: number; z: number }) => void) | null = null
  onDoor: (() => void) | null = null
  private town: Town
  private goals: Goal[]
  private ok: Uint8Array | null = null
  private far = new Int32Array(W * H)
  private who: Person[]
  private n = 0
  private kerb = new THREE.Vector3()
  private stop: [number, number] = [0, 0]
  private rest = 0
  private tick = 0
  private beam: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>
  private ring: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>

  constructor(town: Town, goals: Goal[], who: Person[]) {
    this.town = town; this.goals = goals; this.who = who
    for (const p of who) { p.root.visible = false; this.root.add(p.root) }
    const look = { transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: 'varying vec3 p; varying vec2 v; void main() { p = position; v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }' }
    this.beam = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 48, 1, true).translate(0, 0.5, 0), new THREE.ShaderMaterial({ ...look, uniforms: { t: sky.t, uDusk: sky.uDusk },
      fragmentShader: 'uniform float t, uDusk; varying vec3 p; varying vec2 v; void main() { float up = 1.0 - v.y, band = 0.75 + 0.25 * sin( v.y * 26.0 - t * 3.0 ); gl_FragColor = vec4( vec3( 1.0, 0.62, 0.16 ) * up * up * up * band * mix( 0.85, 0.42, uDusk ), 1.0 ); }' }))
    this.ring = new THREE.Mesh(new THREE.CircleGeometry(1, 64).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ ...look, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8, uniforms: { t: sky.t, uDusk: sky.uDusk },
      fragmentShader: 'uniform float t, uDusk; varying vec3 p; void main() { float r = length( p.xz ), w = fwidth( r ), edge = smoothstep( 0.90 - w, 0.90, r ) * smoothstep( 1.0, 1.0 - w, r ), out_ = fract( t * 0.45 ), wave = exp( -pow( ( r - out_ * 0.9 ) * 14.0, 2.0 ) ) * ( 1.0 - out_ ); gl_FragColor = vec4( vec3( 1.0, 0.62, 0.16 ) * ( edge * 1.1 + wave * 0.35 + 0.05 ) * mix( 1.0, 0.55, uDusk ), 1.0 ); }' }))
    this.beam.frustumCulled = this.ring.frustumCulled = false; this.ring.renderOrder = 6; this.beam.renderOrder = 7
    this.beam.visible = this.ring.visible = false; this.root.add(this.beam, this.ring)
  }
  /** seen: the walls that need no ride any more, unless there are no others */
  start(car: Car, seen: string[]) { this.on = true; this.done = 0; this.quiet = 0; this.rest = 0.6; this.seen = [...seen]; this.state = 'none'; this.shown = null; this.lift = 0; this.near(car) }
  stopped() { this.on = false; this.state = 'none'; this.goal = this.shown = null; this.route = []; this.gone = null; this.beam.visible = this.ring.visible = false; for (const p of this.who) p.root.visible = false }
  private seen: string[] = []

  private spot(k: number): [number, number] { return [X0 + ((k % W) + 0.5) * S, Z0 + (Math.floor(k / W) + 0.5) * S] }
  /** the square of road closest to here */
  private near({ x, z }: { x: number; z: number }) {
    if (!this.ok) {
      const ok = (this.ok = new Uint8Array(W * H))
      for (let j = 1; j < H - 1; j++) for (let i = 1; i < W - 1; i++) { const [u, v] = this.spot(j * W + i); ok[j * W + i] = [[0, 0], [1.4, 0], [-1.4, 0], [0, 1.4], [0, -1.4]].every(([a, b]) => this.town.road(u + a, v + b)) ? 1 : 0 }
    }
    let best = -1, d = 1e9
    for (let k = 0; k < W * H; k++) if (this.ok[k]) { const [u, v] = this.spot(k), l = Math.hypot(u - x, v - z); if (l < d) { d = l; best = k } }
    return best
  }
  /** how far every square of road is from this one, along the road */
  private flood(from: number) {
    const d = this.far.fill(-1), q = [from], ok = this.ok!; d[from] = 0
    for (let i = 0; i < q.length; i++) for (const s of [1, -1, W, -W]) { const k = q[i] + s; if (ok[k] && d[k] < 0) { d[k] = d[q[i]] + 1; q.push(k) } }
    return q
  }
  /** Somebody a little way down the road, ahead of the car if there is anybody. */
  private hail(car: Car) {
    const all = this.flood(this.near(car)), c = Math.cos(car.a), s = Math.sin(car.a); let best = -1e9, at: [number, number] | null = null
    for (const k of all) {
      const run = this.far[k] * S; if (run < 36 || run > 120) continue
      const [x, z] = this.spot(k), l = Math.hypot(x - car.x, z - car.z), ahead = ((x - car.x) * c - (z - car.z) * s) / l, worth = ahead * 1.6 - Math.abs(run - 64) / 50 + Math.random() * 0.5
      if (worth <= best) continue
      for (let a = 0; a < 6.28; a += 0.524) {
        const u = x + Math.cos(a) * 3.4, v = z + Math.sin(a) * 3.4
        if (this.town.paved(u, v) || !this.town.free(u, v) || !this.town.free(u + Math.cos(a) * 0.6, v + Math.sin(a) * 0.6) || Math.abs(this.town.level(u, v) - this.town.level(x, z)) > 0.5) continue
        best = worth; at = [x, z]; this.kerb.set(u, this.town.level(u, v), v); break
      }
    }
    if (!at) { this.rest = 2; return }
    this.stop = at; this.n++; this.state = 'waits'; this.aim(...at)
    const p = this.p, m = p.move; if (this.gone?.p === p) this.gone = null; m.pos.copy(this.kerb); m.speed = 0; m.heading = Math.atan2(at[0] - this.kerb.x, at[1] - this.kerb.z); m.rest(p.woman ? 'fidle' : 'idle'); p.root.visible = true; p.place(); this.wave = 1; this.tick = 0; this.plan(car)
    // where to: a wall not seen yet, not just round the corner
    const open = this.goals.filter((g) => !this.seen.includes(g.id)), list = (open.length ? open : this.goals).filter((g) => g.id !== this.shown?.id || open.length === 1)
    this.goal = list.map((g) => ({ g, w: Math.abs(Math.hypot(SEATS[g.id][0] - at[0], SEATS[g.id][1] - at[1]) - 110) + Math.random() * 60 })).sort((a, b) => a.w - b.w)[0]?.g ?? this.goals[0]
  }
  private quiet = 0
  private told = 0
  /** He hit something: whoever sits in the back has a word to say, but not every time. */
  shaken(what: 'wall' | 'car' | 'post', hard: number, car: Car) {
    if (this.state !== 'rides' || this.quiet > 0 || hard < 3.4) return
    const list = SHAKEN[what], l = list[this.told++ % list.length], woman = this.p.woman; this.quiet = 8
    this.onSay?.({ ...l, id: `${l.id}-${woman ? 'w' : 'm'}`, woman }, car)
  }
  /** Whoever waits at the kerb steps back when the car comes at them. */
  private clear(dt: number, car: Car) {
    const m = this.p.move, c = Math.cos(car.a), s = Math.sin(car.a), u = m.pos.x - car.x, w = m.pos.z - car.z, g = car.speed < 0 ? -1 : 1, f = (c * u - s * w) * g, r = s * u + c * w
    if (Math.abs(car.speed) < 2.6 || f < -2.6 || f > 3 + Math.abs(car.speed) * 0.9 || Math.abs(r) > 1.75) return false
    const by = 4.6 * dt, d = Math.sign(r) || 1
    for (const k of [d, -d]) { const x = m.pos.x + s * k * by, z = m.pos.z + c * k * by; if (this.town.free(x, z) && Math.abs(this.town.level(x, z) - m.pos.y) < 0.5) { m.pos.x = x; m.pos.z = z; m.pos.y = this.town.level(x, z); return true } }
    return true
  }
  /** whoever has just got out, and how long ago */
  private gone: { p: Person; t: number; way: number } | null = null
  /** Out by the back door, on the side away from the traffic if there is room. */
  private out(p: Person, car: Car) {
    const c = Math.cos(car.a), s = Math.sin(car.a), m = p.move, at = (k: number, d: number): [number, number] => [car.x - c * 0.7 + s * d * k, car.z + s * 0.7 + c * d * k]
    const room = (k: number) => { const [x, z] = at(k, 1.3), [u, v] = at(k, 3.6); return (this.town.free(x, z) ? 1 : 0) + (this.town.free(u, v) ? 1 : 0) + (this.town.paved(u, v) ? 0 : 1) }
    const k = room(-1) >= room(1) ? -1 : 1, [x, z] = at(k, 1.3); if (!this.town.free(x, z)) return
    m.pos.set(x, this.town.level(x, z), z); m.speed = 0; m.heading = Math.atan2(s * k, c * k); m.rest(p.woman ? 'fidle' : 'idle'); p.root.visible = true; p.place(); this.gone = { p, t: 0, way: m.heading }
  }
  /** A step away from the car, a wave, and off. */
  private off(dt: number, car: Car) {
    const g = this.gone!, m = g.p.move, was = g.t, away = Math.hypot(m.pos.x - car.x, m.pos.z - car.z); g.t += dt
    if (away > 45 || (g.t > 25 && away > 22)) { g.p.root.visible = false; this.gone = null; return }
    const stands = g.t > 1.2 && g.t < 3; if (was < 1.4 && g.t >= 1.4) m.gesture('wave')
    const open = (a: number, d: number) => { const x = m.pos.x + Math.sin(a) * d, z = m.pos.z + Math.cos(a) * d; return this.town.free(x, z) && !this.town.paved(x, z) && Math.abs(this.town.level(x, z) - m.pos.y) < 0.5 }
    let go = !stands
    if (go && g.t > 3) { const a = [0, 0.5, -0.5, 1, -1, 1.6, -1.6, 2.4, -2.4].find((a) => open(g.way + a, 1.4) && open(g.way + a, 0.5)); if (a === undefined) go = false; else g.way += a }
    m.steer(dt, stands ? Math.atan2(car.x - m.pos.x, car.z - m.pos.z) : g.way, go ? 1.35 : 0, 0.8); m.pos.x += Math.sin(m.heading) * m.speed * dt; m.pos.z += Math.cos(m.heading) * m.speed * dt; m.pos.y = this.town.level(m.pos.x, m.pos.z)
    m.animate(dt || 0.01); g.p.place()
  }
  private wave = 0
  get p() { return this.who[this.n % this.who.length] }
  private aim(x: number, z: number) { const k = this.near({ x, z }); this.stop = this.spot(k); this.flood(k) }
  /** from the car along the road to where it is wanted */
  private plan(car: Car) {
    let k = this.near(car); const out: [number, number][] = [], d = this.far, ok = this.ok!
    const [u, v] = this.spot(k), off = Math.hypot(u - car.x, v - car.z); this.left = Math.max(0, d[k]) * S + (off > 8 ? off : 0) // out on the open map these squares end, and he is some way from the nearest
    for (let i = 0; i < 500 && d[k] > 0; i++) {
      out.push(this.spot(k)); let to = k
      for (const s of [1, -1, W, -W, W + 1, W - 1, -W + 1, -W - 1]) { const q = k + s; if (ok[q] && d[q] >= 0 && d[q] < d[to]) to = q }
      if (to === k) break; k = to
    }
    out.push(this.stop)
    this.route = out.map((_, i) => { let x = 0, z = 0, n = 0; for (let j = Math.max(0, i - 3); j <= Math.min(out.length - 1, i + 3); j++) { x += out[j][0]; z += out[j][1]; n++ } return [x / n, z / n] })
    this.route[this.route.length - 1] = this.stop
  }
  /** what to do now, in words */
  get job() {
    const m = `${Math.max(5, Math.round(this.left / 5) * 5)} m`
    const n = this.done, sum = n ? `${n} ${n === 1 ? 'fare' : 'fares'} so far` : ''
    return this.state === 'waits' ? `Pick up the passenger, ${m}${sum && ` (${sum})`}` : this.state === 'comes' ? 'Wait for them to get in' : this.state === 'rides' ? `Drive to ${TO[this.goal!.id]}, ${m}` : sum
  }

  step(dt: number, car: Car) {
    if (!this.on) return
    const slow = Math.abs(car.speed) < 1.6, off = (x: number, z: number) => Math.hypot(x - car.x, z - car.z)
    if (this.shown && (off(...this.ended) > 16)) this.shown = null
    if (this.state === 'none') { if ((this.rest -= dt * (this.shown ? 1 : 3)) < 0) this.hail(car) }
    this.quiet -= dt; if (this.gone) this.off(dt, car)
    const p = this.p, m = p.move
    if (this.state === 'waits' || this.state === 'comes') {
      const back_ = this.clear(dt, car)
      let want = 0, aim = m.heading
      const back = [car.x - Math.cos(car.a) * 0.7, car.z + Math.sin(car.a) * 0.7], side = Math.sign((m.pos.x - car.x) * Math.sin(car.a) + (m.pos.z - car.z) * Math.cos(car.a)) || 1
      const door = [back[0] + Math.sin(car.a) * 1.25 * side, back[1] + Math.cos(car.a) * 1.25 * side], d = Math.hypot(door[0] - m.pos.x, door[1] - m.pos.z)
      if (this.state === 'waits') {
        aim = Math.atan2(car.x - m.pos.x, car.z - m.pos.z)
        if (off(m.pos.x, m.pos.z) < 60 && (this.wave -= dt) < 0) { this.wave = 5; m.gesture('wave') }
        if (slow && d < 7.5) this.state = 'comes'
      } else if (Math.abs(car.speed) > 3 || d > 11) this.state = 'waits'
      else if (d < 0.35) { // in, and where to
        this.state = 'rides'; p.root.visible = false; this.onDoor?.(); this.aim(SEATS[this.goal!.id][0], SEATS[this.goal!.id][1]); this.tick = 0
        this.onSay?.({ id: `fare-${this.goal!.id}-${p.woman ? 'w' : 'm'}`, en: ASK[this.goal!.id], yue: '', woman: p.woman }, car)
      } else { aim = Math.atan2(door[0] - m.pos.x, door[1] - m.pos.z); want = Math.min(1.7, 0.5 + d) }
      if (back_) want = 0
      m.steer(dt, aim, want, 0.8); m.pos.x += Math.sin(m.heading) * m.speed * dt; m.pos.z += Math.cos(m.heading) * m.speed * dt; m.pos.y = this.town.level(m.pos.x, m.pos.z)
      m.animate(dt || 0.01); p.place()
    } else if (this.state === 'rides' && slow && off(...this.stop) < 8) {
      this.state = 'none'; this.rest = 7; this.done++; this.shown = this.goal; this.let = false; this.ended = [car.x, car.z]; this.seen.push(this.goal!.id); this.route = []; this.onDoor?.(); this.out(p, car)
      this.onSay?.({ id: `fare-thanks-${p.woman ? 'w' : 'm'}`, en: 'Here is fine. Thank you!', yue: '', woman: p.woman }, car)
    }
    const go = this.state === 'waits' || this.state === 'rides'
    if (go && (this.tick -= dt) < 0) { this.tick = 0.35; this.plan(car) }
    this.beam.visible = this.ring.visible = go
    if (go) {
      const [x, z] = this.stop, y = this.town.level(x, z), r = this.state === 'rides' ? 4 : 2.2, fade = THREE.MathUtils.smoothstep(off(x, z), 4, 14)
      this.beam.position.set(x, y, z); this.beam.scale.set(r, 5 + 13 * fade, r); this.ring.position.set(x, y + 0.06, z); this.ring.scale.set(r, 1, r)
    }
    // the camera goes up behind the car, over the trees, and looks at the wall for as long as it stands there
    if (car.asked < 0.05) this.let = true // he has let go of the keys since he got here
    if (this.shown && this.let && car.asked > 0.5) this.shown = null
    const up = this.shown && Math.abs(car.speed) < 2.5 ? 1 : 0
    if (up && this.shown) this.last = this.shown
    this.lift = THREE.MathUtils.clamp(this.lift + (up ? dt / 2.2 : -dt / 1.1), 0, 1)
  }
  private lift = 0
  private let = false
  private last: Goal | null = null
  /** what the camera sees: from behind the car, or from above it with the wall in front */
  shot(from: Pose, car: Car): Pose {
    if (!this.lift || !this.last) return from
    const k = this.lift, e = k * k * (3 - 2 * k), g = this.last.at, dx = g.x - car.x, dz = g.z - car.z, l = Math.hypot(dx, dz), y0 = this.town.level(car.x, car.z), high = SEATS[this.last.id][2]
    let back = 11; while (back > 1 && this.town.tall(car.x - (dx / l) * back, car.z - (dz / l) * back) > y0 + high - 2.5) back -= 2
    const to = [car.x - (dx / l) * back, y0 + high, car.z - (dz / l) * back], at = [car.x + dx * 0.8, y0 + high + (g.y - y0 - high) * 0.75 - 3, car.z + dz * 0.8], mix = (a: number[], b: number[]) => a.map((v, i) => v + (b[i] - v) * e) as [number, number, number]
    return { p: mix(from.p, to), t: mix(from.t, at), fov: (from.fov ?? 54) + (50 - (from.fov ?? 54)) * e }
  }
  private ended: [number, number] = [0, 0]
}
