import * as THREE from 'three'
import { projects } from '../../data/content'
import { ease, type Engine, type Pose } from '../engine'
import { dew } from '../lens'
import type { Ground, Walker } from '../people'
import * as sound from '../sound'
import { build, type Built } from './build'
import { none, TOP, type Keys } from './car'
import { Fleet } from './fleet'
import { clockText, Game, LAPS, OTHERS, type News } from './game'
import { best, keep, shade, type Ghost } from './ghost'
import { night } from './shade'
import { sheets } from './signs'
import { RaceSound } from './sound'
import { Town } from './town'
import { find, inTunnel, LINE, LONG, put, spot, wrap } from './track'
import { fall, Puffs, rain } from './weather'

/** The night race: a place of its own. It holds the race (game.ts), draws it, follows it with the camera, and tells the page what to write. */

const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v), turn = (d: number) => Math.atan2(Math.sin(d), Math.cos(d))
const soft = (x: number) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x) }
export interface Card { time: string; lap: string; drift: number; steep: number; place: number; score: number; /** how the run compares with the best one kept here: seconds, less than 0 is faster */ gap: number | null; best: boolean; project: string }
/** what the page writes, over and over */
export interface Dial { speed: number; gear: number; revs: number; lap: number; laps: number; time: string; place: number; of: number; slide: number; angle: number; pot: number; chain: number; score: number; lights: number; go: boolean; ghost: number | null; x: number; z: number; others: { x: number; z: number }[] }

export class NightRace {
  root = new THREE.Group()
  start = { x: put(LINE, 0).x, z: put(LINE, 0).z, heading: 0 }
  ground: Ground
  keys: Keys = none()
  calm = false
  /** 0 behind the car, 1 on its bonnet */
  view = 0
  game = new Game(7)
  card: Card | null = null
  readonly dial: Dial = { speed: 0, gear: 1, revs: 0, lap: 1, laps: LAPS, time: '0:00.00', place: OTHERS + 1, of: OTHERS + 1, slide: 0, angle: 0, pot: 0, chain: 1, score: 0, lights: 0, go: false, ghost: null, x: 0, z: 0, others: Array.from({ length: OTHERS }, () => ({ x: 0, z: 0 })) }
  /** short words for the page: what, and how good it was */
  onWord: ((text: string, kind: 'good' | 'bad' | 'plain') => void) | null = null
  onCard: (() => void) | null = null
  private e: Engine
  private built!: Built
  private town: Town
  private fleet!: Fleet
  private rain = rain(2600)
  private puffs = new Puffs()
  private noise: RaceSound | null = null
  private ghost: Ghost | null = null
  private runs = 0
  private here = false
  private wait = 0
  private pose_: Pose = { p: [0, 20, 0], t: [1, 20, 0], fov: 58 }
  constructor(e: Engine) {
    this.e = e; this.town = new Town(e.renderer, '/race')
    this.ground = { edges: [-1700, -400, 700, 1600], blocks: [], camera: [-1700, -400, 700, 1600], back: 5, roof: 60 }
  }
  async build() {
    const [s] = await Promise.all([sheets(), this.town.load()]); await this.e.rest()
    this.built = build(s); await this.e.rest(); this.fleet = await Fleet.make()
    this.root.add(this.town.root, this.built.root, this.fleet.root, this.rain, this.puffs.mesh)
    night.uMirror = this.e.mirrorTex as typeof night.uMirror; this.root.traverse((o) => { if (o instanceof THREE.Mesh && o.material instanceof THREE.ShaderMaterial && 'uMirror' in o.material.uniforms) o.material.uniforms.uMirror = this.e.mirrorTex })
    this.ready(); this.follow(1); this.fleet.step(this.game, 0, this.e.camera.position, null)
  }

  private man: Walker | null = null
  /** He gets in: the camera goes with the car now. */
  enter(man: Walker, calm: boolean) {
    const { e } = this; this.calm = calm; this.man = man; man.stop(); man.orbit = man.tilt = 0; man.keys.clear(); man.root.visible = false; man.watch = null; man.carried = () => this.pose_
    if (!this.here) { this.here = true; e.floor.push(...this.built.floor); this.was = e.eyes; e.eyes = (cam) => this.eyes(cam) }
    this.runs = 0; this.ready(); this.follow(1); e.pose(() => man.shot())
  }
  private was: ((cam: THREE.Camera) => void) | null = null
  leave() {
    if (!this.here) return
    const { e } = this; this.here = false; e.floor = e.floor.filter((o) => !this.built.floor.includes(o)); e.eyes = this.was; e.level = 0; e.shake = 0; this.noise?.stop(); this.noise = null; this.keys = none(); dew.much = 0
    if (this.man) { this.man.carried = null; this.man.root.visible = true; this.man = null }
  }
  private eyes(cam: THREE.Camera) { this.town.see(cam, cam !== this.e.camera) }

  /** Everybody back to the line. */
  ready() {
    this.game = new Game(7 + this.runs * 13); this.ghost = best(); this.card = null; this.wait = this.runs ? 0.5 : 2.4; this.runs++; this.spin = 0; this.fresh = true; this.puffs.clear(); this.lit.set(0, 0, 0, 0); this.gas = 0
    this.dial.lights = 0; this.dial.go = false; this.intro = this.runs > 1 ? 1 : 0; this.onCard?.()
  }
  private lit = new THREE.Vector4()
  private intro = 0
  private spin = 0
  private gas = 0
  private gear = 1
  private at = spot()
  private o = { x: 0, z: 0, y: 0, a: 0 }
  private shadow = { x: 0, z: 0, a: 0, y: 0, up: 0 }
  private near = new Map<number, number>()

  step(dt: number) {
    if (!this.here) return
    const { game, dial, keys } = this, me = game.me; night.t.value = (night.t.value + dt) % 3600
    if (game.phase === 'grid') { this.wait -= dt; if (this.wait < 0) game.start() }
    this.intro = Math.min(1, this.intro + dt / 3.4)
    game.step(dt, keys); this.news(); this.follow(dt); this.e.step(0) // the camera moves with the car and not one picture behind it: that is a metre at this speed

    // the ghost of the best run, from the same moment
    let g: typeof this.shadow | null = null; dial.ghost = null
    if (this.ghost && game.phase === 'run') { const q = shade(this.ghost, game.time, this.shadow); if (q) { find(q.x, q.z, -1, this.at); this.shadow.y = this.at.y; this.shadow.up = this.at.up; g = this.shadow; if (Math.hypot(q.x - me.x, q.z - me.z) < 3) g = null; let d = (this.at.s - me.at.s) * (LONG / Math.round(LONG)); if (d > LONG / 2) d -= LONG; else if (d < -LONG / 2) d += LONG; dial.ghost = d } }
    this.fleet.step(game, dt, this.e.camera.position, g)
    this.throw_(dt); this.puffs.step(Math.min(dt, 0.05)); this.listen(dt)

    // lamps, mirror, and how the rain comes at the camera
    const m = this.fleet.at[0].elements, dry = inTunnel(me.at.i) ? 1 : 0; night.uMe.value.set(m[12] + m[0] * 2.1, m[13] + 0.55, m[14] + m[2] * 2.1); night.uWay.value.set(m[0], 0, m[2]).normalize(); night.uLevel.value = this.e.level = m[13] - 0.015
    night.uDry.value += (dry - night.uDry.value) * Math.min(1, dt * 9); const v = me.v, w = me.way; fall(this.calm ? 0 : Math.cos(w) * v, 0, this.calm ? 0 : -Math.sin(w) * v)
    ;(this.rain.geometry as THREE.InstancedBufferGeometry).instanceCount = [2600, 2000, 1300, 800][ease.level]; this.built.lights.value.copy(this.lit)
    if (this.calm) dew.much = 0; else if (!dry && v > 15 && (this.drop -= dt) < 0) { this.drop = 1.4 + Math.random() * 2; dew.on(0.22, 1) }

    dial.speed = Math.round(me.v * 3.6); dial.gear = me.gear; dial.revs = me.revs; dial.lap = game.lap; dial.time = clockText(game.phase === 'run' ? game.time : 0); dial.place = game.place; dial.slide = game.slide > 6 ? game.slide : 0; dial.angle = Math.round(Math.abs(me.drift) * 57.3); dial.pot = Math.round(game.pot); dial.chain = game.chain; dial.score = game.score; dial.x = me.x; dial.z = me.z; dial.others.forEach((o, i) => { o.x = game.cars[i + 1].x; o.z = game.cars[i + 1].z })
  }
  private drop = 1

  private news() {
    const { game } = this, say = (s: string, k: 'good' | 'bad' | 'plain') => this.onWord?.(s, k)
    for (const n of game.news.splice(0) as News[]) {
      if (n.what === 'light') { this.dial.lights = n.n; this.lit.setComponent(n.n - 1, 1); this.noise?.light(false) }
      else if (n.what === 'go') { this.dial.go = true; this.lit.set(0, 0, 0, 1); this.noise?.light(true); say('Go', 'good') }
      else if (n.what === 'lap') { if (game.phase !== 'done') say(`Lap ${clockText(n.time)}`, 'plain') }
      else if (n.what === 'near') { say(`Close pass +${n.points}`, 'good'); this.noise?.good(game.chain) }
      else if (n.what === 'bank') { if (n.points > 150) say(`+${n.points}`, 'good') }
      else if (n.what === 'lost') say('Points lost', 'bad')
      else if (n.what === 'pass') { say(`Place ${n.place}`, 'plain'); this.noise?.good(5 - n.place) }
      else if (n.what === 'done') this.finish()
      else if (n.what === 'hit') {
        this.noise?.hit(n.hard, n.mine)
        const c = game.me, k = Math.round(6 + n.hard * 16); if (Math.hypot(n.x - c.x, n.z - c.z) < 60) for (let i = 0; i < k; i++) this.puffs.add(2, n.x, n.y + 0.5, n.z, Math.cos(c.way) * c.v * 0.55, 1.6, -Math.sin(c.way) * c.v * 0.55, 0.02, 0.5, 5, 2.6, 0.9)
      }
    }
  }
  private finish() {
    const { game } = this, was = this.ghost, faster = keep(game.time, game.path)
    this.card = { time: clockText(game.time), lap: clockText(Math.min(...game.laps)), drift: Math.round(game.best), steep: Math.round(game.steep), place: game.place, score: game.score, gap: was ? game.time - was.time : null, best: faster, project: projects[(this.runs - 1) % projects.length].id }
    this.aside = innerWidth > 900 && innerWidth > innerHeight ? 2.3 : 0; this.noise?.end(game.place === 1); this.onCard?.()
  }

  /** Spray, smoke, and sparks along the wall. */
  private throw_(dt: number) {
    const { game, puffs } = this, cam = this.e.camera.position
    if (this.calm && game.phase === 'grid') return
    game.cars.forEach((c, i) => {
      const m = this.fleet.at[i].elements; if (Math.hypot(m[12] - cam.x, m[14] - cam.z) > 70) return
      const dry = inTunnel(c.at.i), slide = c.loose > 0.4 ? Math.min(1, Math.abs(c.drift) * 1.6) : 0, back = -1.45, vx = Math.cos(c.way) * c.v, vz = -Math.sin(c.way) * c.v, red = 0.10 + 0.5 * c.braking, k = i ? 0.6 : 1
      this.due[i] += dt * (dry ? 0 : Math.max(0, c.v - 11) * 1.15 * k) * (ease.level > 1 ? 0.5 : 1); this.dueS[i] += dt * slide * 46 * k * (ease.level > 1 ? 0.5 : 1)
      const spot_ = (side: number, y: number): [number, number, number] => [m[12] + m[0] * back + m[8] * side * 0.8, m[13] + y, m[14] + m[2] * back + m[10] * side * 0.8]
      for (; this.due[i] > 1; this.due[i]--) { const [x, y, z] = spot_(Math.random() < 0.5 ? -1 : 1, 0.16); puffs.add(0, x, y, z, vx * 0.62, 1.7, vz * 0.62, 0.34 + c.v * 0.008, 0.62, 0.62 + red, 0.68, 0.80) }
      for (; this.dueS[i] > 1; this.dueS[i]--) { const [x, y, z] = spot_(Math.random() < 0.5 ? -1 : 1, 0.12); puffs.add(1, x, y, z, vx * 0.34, 0.5, vz * 0.34, 0.42, 1.05, 0.34 + red * 0.5 + this.fleet.mine.r * 0.3, 0.33 + this.fleet.mine.g * 0.3, 0.38 + this.fleet.mine.b * 0.3) }
      if (c.rub > 0.4 && c.v > 8 && Math.random() < dt * 60) { const s = -c.rubSide; for (let j = 0; j < 2; j++) puffs.add(2, m[12] + m[0] * (Math.random() * 3 - 1.5) + m[8] * s * 0.95, m[13] + 0.55, m[14] + m[2] * (Math.random() * 3 - 1.5) + m[10] * s * 0.95, vx * 0.6, 1.2, vz * 0.6, 0.02, 0.45, 5, 2.5, 0.8) }
    })
    for (const q of game.movers) if (!inTunnel(wrap(Math.floor(q.s))) && Math.hypot(q.x - cam.x, q.z - cam.z) < 45 && Math.random() < dt * 9) puffs.add(0, q.x - Math.cos(q.a) * 2, q.y + 0.2, q.z + Math.sin(q.a) * 2, Math.cos(q.a) * q.v * 0.6, 1.2, -Math.sin(q.a) * q.v * 0.6, 0.6, 0.7, 0.8, 0.66, 0.7)
  }
  private due = new Float32Array(OTHERS + 1); private dueS = new Float32Array(OTHERS + 1)

  private listen(dt: number) {
    const g = sound.graph(); if (!g) { this.noise?.quiet(); return }
    this.noise ??= new RaceSound(g.ctx, g.room)
    const { game } = this, me = game.me, side = (x: number, z: number) => ((x - me.x) * Math.sin(me.a) + (z - me.z) * Math.cos(me.a)) / 6
    const others = game.cars.slice(1).map((c) => ({ near: 1 / (1 + Math.hypot(c.x - me.x, c.z - me.z) / 9), side: side(c.x, c.z), revs: c.revs })).sort((a, b) => b.near - a.near)
    this.noise.step({ v: me.v, revs: me.revs, gas: game.phase === 'run' ? me.gas : this.keys.gas * 0.8, slip: me.loose > 0.3 ? Math.min(1, Math.abs(me.drift) * 1.8) : 0, rub: me.rub, dry: night.uDry.value, wet: true, others, run: game.phase === 'run' || game.phase === 'count' })
    if (me.gear > this.gear && game.phase === 'run') this.noise.shift(); this.gear = me.gear
    if (this.gas > 0.7 && this.keys.gas < 0.3 && me.revs > 0.75) this.noise.pop(); this.gas += (this.keys.gas - this.gas) * Math.min(1, dt * 14)
    game.movers.forEach((q, i) => { const d = Math.hypot(q.x - me.x, q.z - me.z), was = this.near.get(i) ?? 99; if (was >= 8 && d < 8 && Math.abs(me.v - q.v) > 8) this.noise!.by(clamp(side(q.x, q.z), -1, 1), 1 - Math.abs(q.d - me.at.d) / 9, Math.abs(me.v - q.v)); this.near.set(i, d) })
  }

  /** how far beside the car the camera looks at the end, in metres: nothing on a narrow screen */
  aside = 0
  private look = 0
  private fresh = true
  private wide = 0
  private kick = 0
  private lift = 0
  /** Low behind the car, a little late into every bend, and wider the faster it goes. */
  private follow(dt: number) {
    const { game, o, pose_ } = this, me = game.me, up = me.at.up, u = clamp(me.v / TOP, 0, 1.1); game.shown(0, o)
    const drift = clamp(me.drift, -0.9, 0.9), to = me.v > 3 ? o.a - drift * 0.62 : o.a
    if (this.fresh) { this.look = to; this.wide = 0; this.lift = o.y }
    this.look += turn(to - this.look) * (1 - Math.exp(-dt * (me.v > 3 ? 6.5 : 4))); this.lift += (o.y - this.lift) * (1 - Math.exp(-dt * 11)); this.wide += (u - this.wide) * (1 - Math.exp(-dt * 2.2)); this.kick = Math.max(this.kick * Math.exp(-dt * 7), me.knock); this.fresh = false
    const n = night.t.value, still = this.calm, j = still ? 0 : this.kick * 0.16 * Math.sin(n * 71) + 0.010 * u * u * u * Math.sin(n * 53) + (me.rub > 0.3 ? 0.014 * Math.sin(n * 90) : 0), q = still ? 0 : this.kick * 0.12 * Math.sin(n * 57 + 1)
    if (this.view === 1 && game.phase !== 'done' && this.intro >= 1) {
      const c = Math.cos(o.a), s = -Math.sin(o.a); pose_.p = [o.x + c * 1.28, o.y + 0.99 + j * 0.5 + (up + me.pitch) * 1.28, o.z + s * 1.28]; const b = o.a - drift * 0.45; pose_.t = [pose_.p[0] + Math.cos(b) * 10, pose_.p[1] - 0.55 + up * 10 - me.pitch * 8, pose_.p[2] - Math.sin(b) * 10]; pose_.fov = still ? 66 : 64 + 14 * this.wide * this.wide; return
    }
    if (game.phase === 'done') this.spin += dt * 0.32
    const in_ = 1 - soft(this.intro), b = this.look + this.spin + in_ * 2.55, away = soft(this.spin * 1.5), far = 5.1 + 1.3 * this.wide + 1.4 * away + 0.6 * in_, high = 1.72 + 0.22 * this.wide - 0.75 * in_ - 0.35 * away
    let x = o.x - Math.cos(b) * far, z = o.z + Math.sin(b) * far
    // inside the walls, and in the tunnel under its roof
    find(x, z, me.at.i, this.at); const room = this.at.w - (inTunnel(this.at.i, 4) ? 1.0 : 0.35), over = Math.abs(this.at.d) - room; if (over > 0) { const s = Math.sign(this.at.d); x += Math.sin(this.at.a) * s * over; z += Math.cos(this.at.a) * s * over }
    const y = Math.max(this.at.y + 0.5, this.lift - up * far * 0.75 * Math.cos(this.spin) + high)
    pose_.p = [x + Math.sin(b) * q, y + j, z + Math.cos(b) * q]
    const ahead = (5.5 + 5 * this.wide) * (1 - away) * (1 - in_), b2 = this.look; pose_.t = [o.x + Math.cos(b2) * ahead, this.lift + 0.82 + up * ahead * 0.8 + j * 0.4, o.z - Math.sin(b2) * ahead]
    if (away) { const c = Math.sin(b), s = Math.cos(b), aside = away * this.aside; pose_.t = [pose_.t[0] - c * aside, pose_.t[1], pose_.t[2] - s * aside]; pose_.p = [pose_.p[0] - c * aside * 0.6, pose_.p[1], pose_.p[2] - s * aside * 0.6] } // the card stands on the left of it
    pose_.fov = still ? 62 : 55 + 21 * this.wide * this.wide - 6 * away
  }
  get at_() { return this.game.me.at }
  /** Back in the middle of the road. */
  rescue() { if (this.game.phase === 'run') { const me = this.game.me, p = put(me.at.s, 0), run = me.run; me.place(me.at.s, p.x, p.z, p.y, p.a); me.run = run; me.v = 14; this.fresh = true } }
}
