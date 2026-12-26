import * as THREE from 'three'
import { projects } from '../../data/content'
import { ease, type Engine, type Pose } from '../engine'
import { dew } from '../lens'
import type { Ground, Walker } from '../people'
import * as sound from '../sound'
import { build, type Built } from './build'
import { none, TOP, type Keys } from './car'
import { Fleet } from './fleet'
import { Glass } from './glass'
import { Probes } from './probes'
import { dared } from './dare'
import { clockText, Game, LAPS, OTHERS, type News } from './game'
import { best, keep, letter, revive, shade, type Ghost } from './ghost'
import { night } from './shade'
import { sheets } from './signs'
import { RaceSound } from './sound'
import { Again, Takes } from './take'
import { Town } from './town'
import { find, inTunnel, LINE, LONG, N, put, spot, W, wrap } from './track'
import { fall, Marks, Puffs, rain } from './weather'
import { water } from './wear'

/** The night race: a place of its own. It holds the race (game.ts), draws it, follows it with the camera, and tells the page what to write. */

const DOT = LONG / N, clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v), turn = (d: number) => Math.atan2(Math.sin(d), Math.cos(d))
/** each of the others carries the name of a project */
export const NAMES = ['', ...projects.slice(0, OTHERS).map((p) => p.name)]
const soft = (x: number) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x) }
export interface Card { time: string; lap: string; drift: number; steep: number; place: number; score: number; /** how the run compares with the best one kept here: seconds, less than 0 is faster */ gap: number | null; best: boolean; project: string; /** what is shown again behind the card */ again: string; laps: number; nears: number; /** how far behind the first, or ahead of the second */ far: string; /** against the run somebody sent */ sent: string; /** this run, as an address */ link: string }
/** what the page writes, over and over */
export interface Dial { speed: number; gear: number; revs: number; lap: number; laps: number; time: string; place: number; of: number; slide: number; angle: number; pot: number; chain: number; score: number; lights: number; go: boolean; ghost: number | null; x: number; z: number; others: { x: number; z: number }[]; /** the bottle, 0 to 1, and whether it is open */ bottle: number; open: boolean; /** who is right ahead, or right behind the one in front */ next: string; /** the ghost is a run somebody sent */ sent: boolean; /** where the others' names are to be written, as shares of the picture, and how clearly */ tags: { x: number; y: number; k: number }[] }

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
  readonly dial: Dial = { speed: 0, gear: 1, revs: 0, lap: 1, laps: LAPS, time: '0:00.00', place: OTHERS + 1, of: OTHERS + 1, slide: 0, angle: 0, pot: 0, chain: 1, score: 0, lights: 0, go: false, ghost: null, x: 0, z: 0, others: Array.from({ length: OTHERS }, () => ({ x: 0, z: 0 })), bottle: 0, open: false, next: '', sent: false, tags: Array.from({ length: OTHERS }, () => ({ x: 0, y: 0, k: 0 })) }
  /** short words for the page: what, and how good it was */
  onWord: ((text: string, kind: 'good' | 'bad' | 'plain') => void) | null = null
  onCard: (() => void) | null = null
  private e: Engine
  private built!: Built
  private town: Town
  private fleet!: Fleet
  private rain = rain(2600)
  private puffs = new Puffs()
  private marks = new Marks()
  private noise: RaceSound | null = null
  private glass = new Glass()
  private probes!: Probes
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
    this.root.add(this.town.root, this.built.root, this.fleet.root, this.rain, this.puffs.mesh, this.marks.mesh)
    night.uMirror = this.e.mirrorTex as typeof night.uMirror; this.root.traverse((o) => { if (o instanceof THREE.Mesh && o.material instanceof THREE.ShaderMaterial && 'uMirror' in o.material.uniforms) o.material.uniforms.uMirror = this.e.mirrorTex })
    this.probes = this.fleet.probes = new Probes(this.e.renderer); this.glass.ready(this.e.renderer)
    this.ready(); this.follow(1); this.fleet.step(this.game, 0, this.e.camera, null); while (this.probes.left) { this.mirrors(12); await this.e.rest() } // all of them now, while the page still waits: later each would cost a picture its time
  }

  private man: Walker | null = null
  /** He gets in: the camera goes with the car now. */
  enter(man: Walker, calm: boolean) {
    const { e } = this; this.calm = calm; this.man = man; man.stop(); man.orbit = man.tilt = 0; man.keys.clear(); man.root.visible = false; man.watch = null; man.carried = () => this.pose_
    if (!this.here) { this.here = true; e.floor.push(...this.built.floor); this.was = e.eyes; e.eyes = (cam) => this.eyes(cam); e.finish = (film) => this.finish_(film) }
    this.runs = 0; this.ready(); this.follow(1); e.pose(() => man.shot())
  }
  private was: ((cam: THREE.Camera) => void) | null = null
  leave() {
    if (!this.here) return
    const { e } = this; this.here = false; e.floor = e.floor.filter((o) => !this.built.floor.includes(o)); e.eyes = this.was; e.finish = null; this.plain(this.into, false); e.level = 0; e.shake = 0; e.camera.up.set(0, 1, 0); this.noise?.stop(); this.noise = null; this.keys = none(); dew.much = 0
    if (this.man) { this.man.carried = null; this.man.root.visible = true; this.man = null }
  }
  private eyes(cam: THREE.Camera) { this.town.see(cam, cam !== this.e.camera) }
  /** the last step of each picture (glass.ts) */
  private into: THREE.RenderTarget | null = null
  /** The slowest cards draw the race without smoothing its edges: that is 2 to 4 ms of 17 there, and the blur of the speed hides most of it. */
  private plain(film: THREE.RenderTarget | null, on: boolean) {
    if (!film) return; const n = on ? 0 : ease.level > 1 ? 2 : 4; if (film.samples !== n) { film.samples = n; film.dispose() } // takes effect with the next picture
  }
  private finish_(film: THREE.Texture) { this.into = film.renderTarget; this.plain(this.into, ease.level > 2); this.glass.draw(this.e.renderer, film, this.e.camera, night.t.value) }
  /** so many sides of the pictures the cars mirror, taken without anything that moves, or that they work out for themselves */
  private mirrors(sides: number) {
    if (!this.probes.left) return
    const out = [this.fleet.root, this.rain, this.puffs.mesh, this.marks.mesh, ...this.built.soft].filter((o) => o.visible), m = this.e.mirrorTex.value; for (const o of out) o.visible = false
    const beam = night.uBeam.value; night.uBeam.value = 0; this.e.mirrorTex.value = this.dark; this.probes.paint(this.game.me.at.s, this.root, (cam) => this.town.see(cam, true), sides); this.e.mirrorTex.value = m; night.uBeam.value = beam; for (const o of out) o.visible = true
  }
  private dark = (() => { const t = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); t.needsUpdate = true; return t })()

  /** Everybody back to the line. */
  /** `laps`: as many as before if nothing is said. The first race is against the run in the address, if there is one. */
  ready(laps?: number) {
    if (laps) this.many = laps; const q = dared && (!this.runs || dared.laps === this.many) ? dared : null; if (q) this.many = q.laps
    this.game = new Game(7 + this.runs * 13, this.many); this.dial.laps = this.many; this.dial.sent = !!q; this.ghost = q ? revive(q) : best(this.many); this.card = null; this.wait = this.runs ? 0.5 : 2.4; this.runs++; this.spin = 0; this.fresh = this.glass.fresh = true; this.puffs.clear(); this.marks.clear(); this.takes = new Takes(this.game); this.show = null; this.rate = 1; this.slow = 0; this.after = 0; this.lit.set(0, 0, 0, 0); this.gas = 0; this.told = false
    this.dial.lights = 0; this.dial.go = false; this.intro = this.runs > 1 ? 1 : 0; this.onCard?.()
  }
  /** how many laps the visitor asked for */
  many = LAPS
  private lit = new THREE.Vector4()
  private takes = new Takes(this.game)
  /** the best moment, once more, behind the card */
  private show: Again | null = null; private showT = 0
  /** how fast time goes, for the eye only: the race itself knows nothing of it. `slow`: seconds left of a crash seen slowly */
  private rate = 1; private slow = 0; private crashed = 0; private after = 0
  private intro = 0
  private spin = 0
  private gas = 0
  private gear = 1
  private at = spot()
  private o = { x: 0, z: 0, y: 0, a: 0 }
  private shadow = { x: 0, z: 0, a: 0, y: 0, up: 0 }
  private near = new Map<number, number>()

  /** Time runs slower after a hard crash, and over the last metres when somebody is right beside. */
  private time(dt: number) {
    const { game } = this, me = game.me; this.slow = Math.max(0, this.slow - dt); this.crashed = Math.max(0, this.crashed - dt); let to = this.slow > 0 ? 0.28 : 1
    if (game.phase === 'run' && game.lap === game.most) { const left = game.most * LONG - game.gone(0); if (left < 110 && game.cars.some((c, i) => i && Math.hypot(c.x - me.x, c.z - me.z) < 11)) to = Math.min(to, 0.42) } else if (game.phase === 'done' && this.after < 1.3) to = 0.42
    if (this.calm) to = 1; this.rate += (to - this.rate) * Math.min(1, dt * (to < this.rate ? 14 : 4)); return dt * this.rate
  }
  step(real: number) {
    if (!this.here) return
    const { game, dial, keys, e } = this, me = game.me, dt = this.time(real); night.t.value = (night.t.value + dt) % 3600
    if (game.phase === 'grid') { this.wait -= dt; if (this.wait < 0) game.start() }
    this.intro = Math.min(1, this.intro + dt / 3.4)
    game.step(dt, keys); this.takes.step(game, dt); this.news()
    // home: some seconds round the car, then the best moment again, and so on
    if (game.phase === 'done') { this.after += real; if (this.after > 1.4 && this.card && !this.told) { this.told = true; this.onCard?.() }
      if (!this.show && this.after > 6.5 && this.takes.clip) { this.show = new Again(this.takes.clip, game.movers.map((m) => m.kind)); this.showT = 0; this.cutTo() }
      if (this.show && real > 0) { this.showT += real * (this.calm ? 1 : 0.62); if (this.showT > this.show.secs) { this.show = null; this.after = 1.5; this.cutTo() } else this.show.seek(this.showT) } }
    const cast = this.show ?? game; if (this.show) this.film(real); else this.follow(dt); e.step(0) // the camera moves with the car and not one picture behind it: that is a metre at this speed
    this.level()

    // the ghost of the best run, from the same moment
    let g: typeof this.shadow | null = null; dial.ghost = null
    if (this.ghost && game.phase === 'run') { const q = shade(this.ghost, game.time, this.shadow); if (q) { find(q.x, q.z, -1, this.at); this.shadow.y = this.at.y; this.shadow.up = this.at.up; g = this.shadow; if (Math.hypot(q.x - me.x, q.z - me.z) < 3) g = null; let d = (this.at.s - me.at.s) * (LONG / Math.round(LONG)); if (d > LONG / 2) d -= LONG; else if (d < -LONG / 2) d += LONG; dial.ghost = d } }
    this.glass.moved(e.camera, dt); this.mirrors(1); this.fleet.step(cast, this.show ? real * 0.62 : dt, e.camera, g)
    if (!this.show) this.throw_(dt); this.puffs.step(Math.min(dt, 0.05)); this.listen(dt)

    // lamps, mirror, and how the rain comes at the camera
    const star = cast.cars[0], m = this.fleet.at[0].elements, dry = inTunnel(star.at.i) ? 1 : 0; night.uMe.value.set(m[12] + m[0] * 2.1, m[13] + 0.55, m[14] + m[2] * 2.1); night.uWay.value.set(m[0], 0, m[2]).normalize(); find(e.camera.position.x, e.camera.position.z, star.at.i, this.at); night.uLevel.value = e.level = this.show ? this.at.y : m[13] - star.high - 0.015
    night.uDry.value += (dry - night.uDry.value) * Math.min(1, dt * 9); const v = this.show ? 0 : me.v, w = me.way; fall(this.calm ? 0 : Math.cos(w) * v, 0, this.calm ? 0 : -Math.sin(w) * v)
    ;(this.rain.geometry as THREE.InstancedBufferGeometry).instanceCount = [2600, 2000, 1300, 800][ease.level]; this.built.lights.value.copy(this.lit)
    if (this.calm) dew.much = 0; else if (!dry && v > 15 && (this.drop -= dt) < 0) { this.drop = 1.4 + Math.random() * 2; dew.on(0.22, 1) }
    // the eye: used to the lamps of the tunnel, it finds the street dark for a second, and the other way round
    const l = this.glass.look.uniforms, inside = inTunnel(this.at.i) ? 1 : 0; this.open += ((inside ? 0.70 : 1.08) - this.open) * (this.glass.fresh || this.calm ? 1 : Math.min(1, dt * 1.5)); l.uOpen.value = this.open; const lead = this.show ? 0 : me.boost + 0.35 * me.tow; l.uBoost.value = this.calm ? 0 : lead; l.uFast.value = this.calm ? 0 : clamp(v / TOP, 0, 1); l.uTaps.value = [10, 8, 6, 5][ease.level]; l.uGrey.value += ((this.slow > 0 && !this.calm ? 1 : 0) - l.uGrey.value) * Math.min(1, real * 7); this.glass.shutter = this.calm ? 0 : 1 / 52 + 1 / 160 * me.boost

    dial.speed = Math.round(me.v * 3.6); dial.gear = me.gear; dial.revs = me.revs; dial.lap = game.lap; dial.time = clockText(game.phase === 'run' ? game.time : 0); dial.place = game.place; dial.slide = game.slide > 6 ? game.slide : 0; dial.angle = Math.round(Math.abs(me.drift) * 57.3); dial.pot = Math.round(game.pot); dial.chain = game.chain; dial.score = game.score; dial.x = me.x; dial.z = me.z; dial.others.forEach((o, i) => { o.x = game.cars[i + 1].x; o.z = game.cars[i + 1].z }); dial.bottle = me.bottle; dial.open = me.boost > 0.3; dial.next = this.beside(); this.names()
  }
  private told = false
  private open = 1
  /** who is right ahead of the visitor; for the one in front, who is right behind */
  private beside() {
    const { game } = this; if (game.phase !== 'run' || game.time < 4) return ''; const g = game.gone(0); let best = 1e9, who = 0; const first = game.place === 1
    for (let i = 1; i <= OTHERS; i++) { const d = first ? g - game.gone(i) : game.gone(i) - g; if (d >= 0 && d < best) { best = d; who = i } } return who ? `${NAMES[who]} ${Math.max(1, Math.round(best))} m ${first ? 'behind' : 'ahead'}` : ''
  }
  private tag = new THREE.Vector3()
  /** where the names of the others go: over their roofs, while they are near enough to matter */
  private names() {
    const near: { x: number; y: number }[] = [], order = [1, 2, 3, 4].sort((a, b) => Math.hypot(this.game.cars[a].x - this.game.me.x, this.game.cars[a].z - this.game.me.z) - Math.hypot(this.game.cars[b].x - this.game.me.x, this.game.cars[b].z - this.game.me.z)), c = this.e.camera, on = this.game.phase !== 'done'; order.forEach((i) => {
      const o = this.dial.tags[i - 1], m = this.fleet.at[i].elements, v = this.tag.set(m[12], m[13] + 1.75, m[14]), d = v.distanceTo(c.position); v.project(c); const seen = on && v.z < 1 && Math.abs(v.x) < 0.97 && d < 150
      o.x = v.x * 0.5 + 0.5; o.y = 0.5 - v.y * 0.5; o.k = seen ? Math.min(1, (150 - d) / 40) * Math.min(1, Math.max(0, (d - 5) / 3)) : 0
      if (o.k && near.some((q) => Math.abs(q.x - o.x) * innerWidth < 90 && Math.abs(q.y - o.y) * innerHeight < 24)) o.k = 0; else if (o.k) near.push(o) // two names do not lie on each other
    })
  }
  /** the picture jumps: nothing may be smeared from one place to the other */
  private cutTo() { this.glass.fresh = this.fresh = true; this.puffs.clear() }
  private flat = new THREE.PerspectiveCamera()
  /** the camera's view with its lean taken out, for the mirror in the road */
  private level() { const { flat } = this, c = this.e.camera; c.updateMatrixWorld(); const d = c.getWorldDirection(flat.up); flat.position.copy(c.position); const x = c.position.x + d.x, y = c.position.y + d.y, z = c.position.z + d.z; flat.up.set(0, 1, 0); flat.lookAt(x, y, z); flat.updateMatrixWorld(); night.uFlat.value.copy(flat.matrixWorldInverse) }
  private drop = 1

  private news() {
    const { game } = this, say = (s: string, k: 'good' | 'bad' | 'plain') => this.onWord?.(s, k)
    for (const n of game.news.splice(0) as News[]) {
      if (n.what === 'light') { this.dial.lights = n.n; this.lit.setComponent(n.n - 1, 1); this.noise?.light(false) }
      else if (n.what === 'go') { this.dial.go = true; this.lit.set(0, 0, 0, 1); this.noise?.light(true); say('Go', 'good') }
      else if (n.what === 'lap') { if (game.phase !== 'done') say(`Lap ${clockText(n.time)}`, 'plain') }
      else if (n.what === 'near') { say(`Close pass +${n.points}`, 'good'); this.noise?.good(game.chain) }
      else if (n.what === 'bank') { if (n.points > 150) say(`+${n.points}`, 'good') }
      else if (n.what === 'lost') say('Half the points lost', 'bad')
      else if (n.what === 'jump') { say(`${n.secs.toFixed(1)} s in the air +${n.points}`, 'good'); this.takes.jump(n.secs) }
      else if (n.what === 'open') this.noise?.open()
      else if (n.what === 'horn') this.noise?.horn(clamp(((n.x - game.me.x) * Math.sin(game.me.a) + (n.z - game.me.z) * Math.cos(game.me.a)) / 6, -1, 1))
      else if (n.what === 'pass') { say(`Place ${n.place}`, 'plain'); this.noise?.good(5 - n.place) }
      else if (n.what === 'done') this.finish()
      else if (n.what === 'hit') {
        this.noise?.hit(n.hard, n.mine); if (n.mine && n.hard > 0.5 && !this.crashed && game.phase === 'run') { this.slow = 0.45; this.crashed = 7 }
        const c = game.me, k = Math.round(6 + n.hard * 16); if (Math.hypot(n.x - c.x, n.z - c.z) < 60) for (let i = 0; i < k; i++) this.puffs.add(2, n.x, n.y + 0.5, n.z, Math.cos(c.way) * c.v * 0.55, 1.6, -Math.sin(c.way) * c.v * 0.55, 0.02, 0.5, 5, 2.6, 0.9)
        if (n.hard > 0.25 && Math.hypot(n.x - c.x, n.z - c.z) < 60) for (let i = 0; i < k * 0.7; i++) this.puffs.add(3, n.x, n.y + 0.5, n.z, Math.cos(c.way) * c.v * 0.7, 2.4, -Math.sin(c.way) * c.v * 0.7, 0.05 + Math.random() * 0.07, 1.1, 0.16, 0.17, 0.2)
      }
    }
  }
  private finish() {
    const { game } = this, was = best(this.many), faster = keep(game.time, game.path, this.many), sent = this.dial.sent ? game.time - this.ghost!.time : null; let far = ''
    if (game.place > 1) { const t = Math.min(...game.home.slice(1).filter((x) => x > 0)), who = game.home.indexOf(t); far = `${Math.max(0.01, game.time - t).toFixed(2)} s behind ${NAMES[who]}` } else { let next = 1e9, who = 1; for (let i = 1; i <= OTHERS; i++) { const d = game.gone(0) - game.gone(i); if (d < next) { next = d; who = i } } far = `${Math.max(1, Math.round(next))} m ahead of ${NAMES[who]}` }
    this.card = { time: clockText(game.time), lap: clockText(Math.min(...game.laps)), drift: Math.round(game.best), steep: Math.round(game.steep), place: game.place, score: game.score, gap: was ? game.time - was.time : null, best: faster, project: projects[(this.runs - 1) % projects.length].id, again: '', laps: this.many, nears: game.nears, far, sent: sent === null ? '' : `${Math.abs(sent).toFixed(2)} s ${sent < 0 ? 'faster' : 'slower'} than the run you were sent`, link: letter(game.time, this.many, game.path) }; this.takes.end(); const q = this.takes.clip; this.card.again = !q || q.what === 'end' ? 'The finish, once more' : q.what === 'drift' ? `Your best drift: ${Math.round(q.much)} m` : `Your best jump: ${q.much.toFixed(1)} s`; this.told = false; this.after = 0
    this.aside = innerWidth > 900 && innerWidth > innerHeight ? 2.3 : 0; this.noise?.end(game.place === 1)
  }

  /** Spray, smoke, and sparks along the wall. */
  private throw_(dt: number) {
    const { game, puffs } = this, cam = this.e.camera.position
    if (this.calm && game.phase === 'grid') return
    game.cars.forEach((c, i) => {
      const m = this.fleet.at[i].elements; if (Math.hypot(m[12] - cam.x, m[14] - cam.z) > 70) return
      const dry = inTunnel(c.at.i), slide = c.loose > 0.4 ? Math.min(1, Math.abs(c.drift) * 1.6) : 0, back = -1.45, vx = Math.cos(c.way) * c.v, vz = -Math.sin(c.way) * c.v, red = 0.10 + 0.5 * c.braking, k = i ? 0.6 : 1
      this.due[i] += dt * (dry || c.high > 0.05 ? 0 : Math.max(0, c.v - 11) * 1.15 * k) * (ease.level > 1 ? 0.5 : 1); this.dueS[i] += dt * slide * 46 * k * (ease.level > 1 ? 0.5 : 1)
      const spot_ = (side: number, y: number): [number, number, number] => [m[12] + m[0] * back + m[8] * side * 0.8, m[13] + y, m[14] + m[2] * back + m[10] * side * 0.8]
      for (; this.due[i] > 1; this.due[i]--) { const [x, y, z] = spot_(Math.random() < 0.5 ? -1 : 1, 0.16); puffs.add(0, x, y, z, vx * 0.62, 1.7, vz * 0.62, 0.34 + c.v * 0.008, 0.62, 0.62 + red, 0.68, 0.80) }
      for (; this.dueS[i] > 1; this.dueS[i]--) { const [x, y, z] = spot_(Math.random() < 0.5 ? -1 : 1, 0.12); puffs.add(1, x, y, z, vx * 0.34, 0.5, vz * 0.34, 0.42, 1.05, 0.34 + red * 0.5 + this.fleet.mine.r * 0.3, 0.33 + this.fleet.mine.g * 0.3, 0.38 + this.fleet.mine.b * 0.3) }
      // through standing water: a sheet of it to both sides
      const pool = c.v > 12 && !dry && c.high < 0.05 ? water(c.at.s, c.at.d) : 0; if (pool > 0.35 && !this.wet[i]) { this.wet[i] = 0.10; const k2 = ease.level > 1 ? 5 : 11; for (let j = 0; j < k2; j++) { const s = j % 2 ? 1 : -1, x = Math.random() < 0.5 ? 1.3 : -1.3; puffs.add(4, m[12] + m[0] * x + m[8] * s, m[13] + 0.1, m[14] + m[2] * x + m[10] * s, vx * 0.55 + m[8] * s * (3 + Math.random() * 3), 1.6 + Math.random() * 1.8, vz * 0.55 + m[10] * s * (3 + Math.random() * 3), 0.16 + 0.010 * c.v, 0.55, 0.20 + this.fleet.mine.r * 0.25, 0.23 + this.fleet.mine.g * 0.25, 0.29 + this.fleet.mine.b * 0.25) } if (!i) { this.noise?.splash(pool); if (!this.calm && c.v > 30 && Math.random() < 0.3) dew.on(0.6, 1) } } this.wet[i] = Math.max(0, this.wet[i] - dt)
      for (let j = 0; j < 2; j++) { const x = -1.3, s = (j * 2 - 1) * 0.83; this.marks.lay(i * 2 + j, m[12] + m[0] * x + m[8] * s, m[13] - 0.004, m[14] + m[2] * x + m[10] * s, m[8], m[10], c.high > 0.05 ? 0 : slide) }
      if (c.rub > 0.4 && c.v > 8 && Math.random() < dt * 60) { const s = -c.rubSide; for (let j = 0; j < 2; j++) puffs.add(2, m[12] + m[0] * (Math.random() * 3 - 1.5) + m[8] * s * 0.95, m[13] + 0.55, m[14] + m[2] * (Math.random() * 3 - 1.5) + m[10] * s * 0.95, vx * 0.6, 1.2, vz * 0.6, 0.02, 0.45, 5, 2.5, 0.8) }
    })
    this.vents(dt)
    for (const q of game.movers) if (!inTunnel(wrap(Math.floor(q.s))) && Math.hypot(q.x - cam.x, q.z - cam.z) < 45 && Math.random() < dt * 9) puffs.add(0, q.x - Math.cos(q.a) * 2, q.y + 0.2, q.z + Math.sin(q.a) * 2, Math.cos(q.a) * q.v * 0.6, 1.2, -Math.sin(q.a) * q.v * 0.6, 0.6, 0.7, 0.8, 0.66, 0.7)
  }
  private steam = 0
  /** steam out of some of the covers ahead (they lie where the road's shader draws them) */
  private vents(dt: number) {
    if ((this.steam += dt) < 0.09 || ease.level > 1) return; this.steam = 0; const h1 = (p: number) => { const f = (x: number) => x - Math.floor(x); p = f(p * 0.1031); p *= p + 33.33; return f(p * (p + p)) }, me = this.game.me, at = Math.floor((me.at.s * DOT) / 46)
    for (let k = 0; k < 3; k++) { const n = at + k; if (n % 3) continue; const s = ((n + 0.5) * 46) / DOT, i = wrap(Math.round(s)); if (inTunnel(i, 4)) continue; const p = put(s, (h1(n + 5) - 0.5) * 1.3 * W[i]); this.puffs.add(1, p.x, p.y + 0.1, p.z, 0.5, 1.1, 0.2, 0.45, 2.4, 0.30, 0.29, 0.32) }
  }
  private wet = new Float32Array(OTHERS + 1)
  private due = new Float32Array(OTHERS + 1); private dueS = new Float32Array(OTHERS + 1)

  private flew = 0
  private listen(dt: number) {
    const g = sound.graph(); if (!g) { this.noise?.quiet(); return }
    this.noise ??= new RaceSound(g.ctx, g.room)
    const { game } = this, me = game.me, side = (x: number, z: number) => ((x - me.x) * Math.sin(me.a) + (z - me.z) * Math.cos(me.a)) / 6
    const others = game.cars.slice(1).map((c) => ({ near: 1 / (1 + Math.hypot(c.x - me.x, c.z - me.z) / 9), side: side(c.x, c.z), revs: c.revs, rush: ((c.v * Math.cos(c.way) - me.v * Math.cos(me.way)) * (me.x - c.x) - (c.v * Math.sin(c.way) - me.v * Math.sin(me.way)) * (me.z - c.z)) / Math.max(4, Math.hypot(c.x - me.x, c.z - me.z)) })).sort((a, b) => b.near - a.near)
    this.noise.step({ v: me.v, revs: me.revs, gas: game.phase === 'run' ? me.gas : this.keys.gas * 0.8, slip: me.loose > 0.3 ? Math.min(1, Math.abs(me.drift) * 1.8) : 0, rub: me.rub, dry: night.uDry.value, wet: true, others, run: game.phase === 'run' || game.phase === 'count', boost: me.boost, air: me.high > 0.15 && me.aloft > 0 ? 1 : 0, rate: this.rate })
    if (this.flew > 0.3 && !me.aloft) this.noise.land(Math.min(1, this.flew)); this.flew = me.aloft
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
  private bank = 0
  private punch = 0
  /** Low behind the car, a little late into every bend, leaning with it, and wider the faster it goes. */
  private follow(dt: number) {
    const { game, o, pose_ } = this, me = game.me, up = me.at.up, u = clamp(me.v / TOP, 0, 1.15), still = this.calm; game.shown(0, o)
    const drift = clamp(me.drift, -0.9, 0.9), to = me.v > 3 ? o.a - drift * 0.62 : o.a, rise_ = me.high
    if (this.fresh) { this.look = to; this.wide = 0; this.lift = o.y; this.bank = 0; this.punch = 0 }
    this.look += turn(to - this.look) * (1 - Math.exp(-dt * (me.v > 3 ? 6.5 : 4))); this.lift += (o.y + rise_ * 0.8 - this.lift) * (1 - Math.exp(-dt * (rise_ > 0.1 ? 6 : 11))); this.wide += (u - this.wide) * (1 - Math.exp(-dt * 2.2)); this.kick = Math.max(this.kick * Math.exp(-dt * 7), me.knock); this.fresh = false
    this.punch += (me.boost - this.punch) * (1 - Math.exp(-dt * (me.boost > this.punch ? 5 : 2.4))); const lean = still ? 0 : clamp(-turn(o.a - this.look) * 0.10 - me.at.k * me.v * 0.035, -0.075, 0.075); this.bank += (lean - this.bank) * (1 - Math.exp(-dt * 3.2))
    const n = night.t.value, rough = Math.sin(n * 53) + 0.6 * Math.sin(n * 83.7 + 1.3), j = still ? 0 : this.kick * 0.16 * Math.sin(n * 71) + 0.0085 * (u * u * u + 1.6 * me.boost) * rough + (me.rub > 0.3 ? 0.014 * Math.sin(n * 90) : 0), q = still ? 0 : this.kick * 0.12 * Math.sin(n * 57 + 1) + 0.006 * me.boost * Math.sin(n * 67)
    // it leans into the bend, and shivers
    const tip = this.bank + (still ? 0 : this.kick * 0.05 * Math.sin(n * 43) + 0.0028 * (u * u * u + me.boost) * Math.sin(n * 61)), sx = Math.sin(this.look), sz = Math.cos(this.look); this.e.camera.up.set(sx * tip, 1, sz * tip).normalize()
    if (this.view === 1 && game.phase !== 'done' && this.intro >= 1) {
      const c = Math.cos(o.a), s = -Math.sin(o.a); pose_.p = [o.x + c * 1.28, o.y + rise_ + 1.0 + j * 0.5 + (up + me.pitch) * 1.28, o.z + s * 1.28]; const b = o.a - drift * 0.45; pose_.t = [pose_.p[0] + Math.cos(b) * 10, pose_.p[1] - 0.55 + up * 10 - me.pitch * 8, pose_.p[2] - Math.sin(b) * 10]; pose_.fov = still ? 66 : 64 + 14 * this.wide * this.wide + 8 * this.punch; return
    }
    if (game.phase === 'done') this.spin += dt * 0.32
    const in_ = 1 - soft(this.intro), b = this.look + this.spin + in_ * 2.55, away = soft(this.spin * 1.5), far = 4.75 + 1.05 * this.wide + (still ? 0 : 0.75 * this.punch) + 1.7 * away + 0.6 * in_, high = 1.62 + 0.18 * this.wide - 0.75 * in_ - 0.45 * away
    let x = o.x - Math.cos(b) * far, z = o.z + Math.sin(b) * far
    // inside the walls, and in the tunnel under its roof
    find(x, z, me.at.i, this.at); const room = this.at.w - (inTunnel(this.at.i, 4) ? 1.0 : 0.35), over = Math.abs(this.at.d) - room; if (over > 0) { const s = Math.sign(this.at.d); x += Math.sin(this.at.a) * s * over; z += Math.cos(this.at.a) * s * over }
    const y = Math.max(this.at.y + 0.5, this.lift - up * far * 0.75 * Math.cos(this.spin) + high)
    pose_.p = [x + Math.sin(b) * q, y + j, z + Math.cos(b) * q]
    const ahead = (5.5 + 5 * this.wide) * (1 - away) * (1 - in_), b2 = this.look; pose_.t = [o.x + Math.cos(b2) * ahead, this.lift + 0.82 + up * ahead * 0.8 + j * 0.4, o.z - Math.sin(b2) * ahead]
    if (away) { const c = Math.sin(b), s = Math.cos(b), aside = away * this.aside; pose_.t = [pose_.t[0] - c * aside, pose_.t[1], pose_.t[2] - s * aside]; pose_.p = [pose_.p[0] - c * aside * 0.6, pose_.p[1], pose_.p[2] - s * aside * 0.6] } // the card stands on the left of it
    pose_.fov = still ? 62 : 56 + 22 * this.wide * this.wide + 9 * this.punch - 8 * away
  }
  private post = { x: 0, y: 0, z: 0, n: -1 }
  /** The best moment as television would show it: from the roadside, from low in front of the car, from above; each for some two seconds. */
  private film(dt: number) {
    const { pose_, post } = this, cast = this.show!, c = cast.cars[0], o = cast.shown(0, this.o), n = Math.floor(this.showT / 1.9), kind = n % 3, up = o.y + c.high; this.e.camera.up.set(0, 1, 0)
    if (n !== post.n) { post.n = n; this.glass.fresh = true; const s = c.at.s + (c.v * 1.05) / DOT, side = c.drift > 0 ? 1 : -1, w = W[wrap(Math.round(s))], p = put(s, kind === 2 ? 0 : side * (w - 0.7)); post.x = p.x; post.z = p.z; post.y = p.y + (kind === 2 ? 5.6 : 0.85) }
    const side = Math.sin(o.a), far = Math.cos(o.a), aside = this.aside * (kind === 1 ? 0.35 : 0.55)
    if (kind === 1) { const b = o.a + (c.drift > 0 ? 0.55 : -0.55), r = 4.6; pose_.p = [o.x + Math.cos(b) * r, up + 0.62, o.z - Math.sin(b) * r]; pose_.t = [o.x + side * aside, up + 0.62, o.z + far * aside]; pose_.fov = 46 }
    else { const d = Math.hypot(o.x - post.x, o.z - post.z), x = (post.z - o.z) / (d || 1), z = -(post.x - o.x) / (d || 1); pose_.p = [post.x, post.y, post.z]; pose_.t = [o.x + x * aside, up + 0.6, o.z + z * aside]; pose_.fov = clamp((Math.atan(4.2 / Math.max(d, 2)) * 114.6), 20, 62) }
    void dt
  }
  get at_() { return this.game.me.at }
  /** Back in the middle of the road. */
  rescue() { if (this.game.phase === 'run') { const me = this.game.me, p = put(me.at.s, 0), run = me.run; me.place(me.at.s, p.x, p.z, p.y, p.a); me.run = run; me.v = 14; this.fresh = true } }
}
