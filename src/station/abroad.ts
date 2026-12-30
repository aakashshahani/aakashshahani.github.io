import * as THREE from 'three'
import { RUNNERS } from './runners'
import type { Engine } from './engine'
import { play } from './reels'
import type { Harbour } from './harbour'
import type { Room } from './materials'
import type { rotor } from './city/heli'
import { sky } from './city/light'
import { stir } from './city/stir'
import { bodyOf } from './city/cast'
import { footing, Passers, type Crowd, type Ground, type Stop, type Walker } from './people'
import type { Peak } from './peak'
import type { Night } from './night'
import type { Traffic } from './traffic'
import type { Ferry } from './ferry'
import type { Crossing } from './crossing'
import type { Airliner } from './above'
import type { Market } from './market'
import type { Court } from './court'
import type { Dawn } from './dawn'
import type { Races } from './races'
import type { Cafe } from './cafe'
import type { Flat } from './flat'
import type { Lobby } from './lobby'
import type { Floor } from './floor'
import type { City } from './city'
import type { Pose } from './engine'
import { STOPS } from './stands'
import * as sound from './sound'

/** The places further off: a street of neon, the ferry over to it, and the Peak. Each is fetched and put up
 * when somebody sets out for it, or a little before, so that the first page does not carry them. */
export type Far = 'night' | 'ferry' | 'peak' | 'market' | 'court' | 'dawn' | 'races' | 'cafe' | 'floor' | 'city' | 'rooms' | 'landing'
export interface Spot { ground: Ground; start: { x: number; z: number; heading: number }; room: Room; people: Passers }

const room = (x: number, y: number, z: number): Room => ({ probe: new THREE.Vector3(x, y, z), min: new THREE.Vector3(), max: new THREE.Vector3() })
const HOME = new THREE.Vector3()

/** The middle of the lion's drum. */
const SKIN = new THREE.Vector3(10.5, 0.93, -2.75)

/** above everything that stands between the walls and the water, in metres */
const ROOFS = 64
export class Abroad {
  /** not there before he has been to the street */
  night?: Night
  traffic!: Traffic
  ferry!: Ferry
  private shores: Crossing | null = null
  peak!: Peak
  market!: Market
  court!: Court
  dawn!: Dawn
  races!: Races
  cafe!: Cafe
  flat!: Flat
  lobby!: Lobby
  floor!: Floor
  city!: City
  spots: Partial<Record<Far, Spot>> = {}
  private coming: Partial<Record<Far, Promise<Spot>>> = {}
  private e: Engine
  private crowd: Crowd
  private man: Walker
  private harbour: Harbour
  constructor(e: Engine, crowd: Crowd, man: Walker, harbour: Harbour) {
    this.e = e; this.crowd = crowd; this.man = man; this.harbour = harbour
  }

  /** Have a place ready. Asked twice, it is built once; a failed download may be tried again. */
  raise(which: Far) {
    return this.coming[which] ??= this[({ night: 'street', ferry: 'boat', market: 'lane', peak: 'hill', court: 'roof', dawn: 'summit', races: 'track', cafe: 'tables', floor: 'exchange', city: 'quarter', rooms: 'lodging', landing: 'lifts' } as const)[which]]().catch((err) => { this.coming[which] = undefined; throw err })
  }

  private async open(which: Far, root: THREE.Object3D, spot: Spot) {
    const { e } = this
    root.visible = false
    root.add(spot.people.root)
    e.places[which] = root
    e.scene.add(root)
    await e.warm(which, this.man.root)
    const was = e.room_, mats = new Set<THREE.Material>()
    root.traverse((o) => { if (o instanceof THREE.Mesh) for (const m of [o.material].flat()) if (m instanceof THREE.MeshStandardMaterial) mats.add(m) })
    e.show(which)
    spot.people.root.visible = false
    e.capture(spot.room, [...mats])
    spot.people.root.visible = true
    e.wear(spot.people.mats, spot.room)
    e.show(was)
    await e.rest()
    this.spots[which] = spot; e.bodies[which] = spot.people.all.map((p) => p.who.root)
    return spot
  }

  /** Others along the promenade, beyond where he can walk: at the rail, on the benches, strolling by the trees. */
  async promenade() {
    const { gallery } = await import('./gallery'), all: Parameters<typeof gallery>[2] = []
    const rail = [-34, -31.6, -30.9, -27.5, -24.4, -23.7, 17.6, 18.3, 21.9, 25.2, 25.9, 26.6, 31.4, 34.8, 35.5, 42, 47.3, 48, 55, 63.5, 64.2, 74]
    rail.forEach((x, i) => all.push({ x, y: 0, z: -1.75 - (i % 3) * 0.12, sit: false, light: 0.16 }))
    for (const [x, z, front] of [[20.8, 3.4, 1], [21.5, 3.2, 1], [28.7, 1.2, 0], [33.0, 4.6, 1], [39.4, 2.4, 0], [40.1, 2.6, 0], [46.2, 4.4, 1], [57.5, 2.1, 1], [58.2, 2.3, 1], [70, 3.6, 0], [-28.2, 4.4, 1], [-22.6, 3.6, 0]]) all.push({ x, y: 0, z, sit: false, light: 0.17, front: !!front })
    for (const x of [19.1, 19.8, 25.3, 35.6, 36.4]) all.push({ x, y: 0, z: 7.72, sit: true, light: 0.18, front: true })
    this.harbour.root.add(await gallery(this.e.renderer, this.crowd, all, { t: { value: 0 }, cheer: { value: 0 } }, 'vec3 air( vec3 c, vec3 p ) { return c * vec3( 1.0, 0.80, 0.62 ); }'))
  }

  private async street() {
    const { e } = this
    const [{ Night, LIGHT, NOISE, KERB, UP }, { Traffic, bell, CROSSING }, { Airliner, rain }] = await Promise.all([import('./night'), import('./traffic'), import('./above')])
    const night = this.night = new Night(e)
    await night.build()
    // the metal boxes on the pavement stand as high as the camera: it comes in front of them
    night.ground.solid = night.ground.blocks.filter(([a, b, c, d]) => Math.abs(b - a - 0.9) < 0.01 && Math.abs(d - c - 0.6) < 0.01)
    await e.rest()
    const traffic = this.traffic = new Traffic(await Traffic.models())
    night.root.add(traffic.root)
    const { drench } = await import('./street-rain')
    for (const m of [rain(night.box, LIGHT, KERB, UP)[0], drench(night.box, LIGHT, NOISE, KERB, UP, traffic, () => this.calm)]) { night.root.add(m); e.floor.push(m) }
    this.plane = new Airliner()
    night.root.add(this.plane.root)
    // the camera stands out in the road when he looks into a shop: it steps back to the kerb for whatever comes along the near lane
    const lens = night.ground.lens!
    night.ground.lens = (cx, cz, x, z) => {
      let by = 0
      for (const v of traffic.near) if (v.z > 3) by = Math.max(by, 1 - THREE.MathUtils.smoothstep(Math.abs(v.x - cx), 7.5, 15))
      return lens(cx, Math.max(cz, Math.min(6.2, cz + (6.2 - cz) * by * 1.4)), x, z)
    }
    traffic.onBell = () => {
      const g = sound.graph(), far = traffic.near.find((q) => q.kind === 'tram')?.distance ?? 30
      if (g && e.room_ === 'night') bell(g.ctx, g.room, this.seat ? 0.8 : 0.9 / (1 + (far / 7) ** 2))
    }
    this.crossing = CROSSING
    // shopkeepers, and people under the awnings across the road
    const { gallery, riders } = await import('./gallery'), across = [-25.4, -22.1, -19.7, -13.9, -12.6, -9.8, -5.1, -1.7, 2.2, 5.3, 9.6, 12.4, 13.3, 18.2, 21.5, 24.9].map((x, i) => ({ x, y: UP, z: -9.75 + (i % 3) * 0.3, sit: false, light: 0.2 + (i % 4) * 0.05, front: true }))
    night.root.add(await gallery(e.renderer, this.crowd, [...night.keepers, ...across], { ...night.box, cheer: { value: 0 } }, LIGHT))
    const lane = (z: number, from: number, to: number): Stop[] => [[from, z], [to, z]]
    const people = new Passers(this.crowd, [
      { who: 0, pace: 1.32, stops: [...lane(7.5, -19, 24), [24.6, 9.0], [18.3, 9.1, 'look', 8, 0], [-5.7, 9.1, 'look', 7, 0], [-19, 8.7]], rain: '#8a1f24' },
      { who: 5, pace: 1.38, stops: [[25, 8.6], [6.4, 9.1, 'look', 9, 0], [-19.4, 8.3], [-19, 7.6], [24, 7.9]], rain: '#1c2436' },
      { who: 1, pace: 1.3, stops: [[-14, 7.8], [12, 7.4], [11.2, 7.15, 'text', 12, Math.PI], [25, 8.0], [-17.6, 9.1, 'look', 8, 0]], rain: '#1f4d46' },
      { who: 4, pace: 1.34, stops: [[10, 8.3], [-20, 7.7], [-19.5, 8.6], [-8.6, 9.0, 'text', 10, 0.3], [23, 8.8]], rain: '#c79a2e' },
      { who: 6, stops: [[13.4, 7.2, 'stand', 0, Math.PI + 0.2]], rest: 'ftext', phone: true },
      { who: 7, stops: [[14.3, 7.25, 'stand', 0, Math.PI - 0.6]], rest: 'talk', does: ['excited'], rain: '#20242c' },
      { who: 2, stops: [[-11.6, 9.3, 'stand', 0, Math.PI + 0.5]], rest: 'ftalk', does: ['flaugh'] },
      { who: 3, stops: [[-12.3, 8.7, 'stand', 0, 0.9]], rest: 'listen', does: ['talk'] },
      { who: 8, stops: [[0.6, 9.2, 'stand', 0, -Math.PI / 2 - 0.4]], rest: 'listen', does: ['talk', 'look'], friend: true },
      { who: 9, stops: [[-0.4, 8.95, 'stand', 0, Math.PI / 2 - 0.2]], rest: 'talk', does: ['excited'], friend: true },
    ])
    traffic.board(await riders(e.renderer, this.crowd, traffic.places))
    const own = this.man.brolly?.mats ?? this.man.shelter() // his is clear, so that the signs shine through
    this.man.brolly!.root.visible = false // he may be anywhere while this is built
    const spot = await this.open('night', night.root, { ground: night.ground, start: night.start, room: room(2, 2.3, 7.4), people })
    e.wear(own, spot.room)
    return spot
  }

  private async boat() {
    const [{ Ferry, DECK, engineHum }, { Crossing }] = await Promise.all([import('./ferry'), import('./crossing')])
    const f = this.ferry = new Ferry(this.e)
    this.shores = await Crossing.open(this.e).catch((err) => { console.warn('the real shores did not load', err); return null })
    if (this.shores) f.real()
    this.deck = DECK
    this.motor = engineHum
    const seat = (i: number) => f.seats[Math.min(i, f.seats.length - 1)]
    const sit = (who: number, i: number, rest: string, does: string[]) => { const [x, z] = seat(i); return { who, stops: [[x, z, 'stand', 0, Math.PI]] as Stop[], rest, does } }
    const people = new Passers(this.crowd, [
      sit(4, 6, 'fsit', ['flook', 'fhair']), sit(5, 73, 'fidget', ['think']), sit(8, 62, 'sit', ['yawn', 'think']), sit(9, 63, 'sit2', ['yawn', 'think']),
      { who: 6, stops: [[3.2, -8.0, 'stand', 0, Math.PI / 2 + 0.5]], rest: 'ftext', phone: true },
      { who: 7, stops: [[-3.1, -8.3, 'stand', 0, Math.PI + 0.7]], rest: 'idle', does: ['look'] },
    ])
    // the benches fill up behind him, and somebody has the wheel at each end
    const { gallery } = await import('./gallery'), taken = [6, 73, 62, 63].map(seat), away = ([x, z]: [number, number]) => taken.every(([a, b]) => Math.hypot(a - x, b - z) > 0.5)
    const full = f.seats.filter((s, i) => away(s) && (i * 0.618) % 1 < (s[1] < -4.5 ? 0 : 0.55)).map(([x, z], i) => ({ x, y: 0, z, sit: true, light: 0.2 + (i % 5) * 0.025 }))
    f.deck.add(await gallery(this.e.renderer, this.crowd, [...full, { x: 0.05, y: -0.34, z: -14.55, sit: false, light: 0.2, who: 7 }], { t: { value: 0 }, cheer: { value: 0 } }, 'vec3 air( vec3 c, vec3 p ) { return c * vec3( 1.0, 0.90, 0.74 ); }'))
    // the shores are made ready with the boat, unseen, or everything would stand still for two seconds as it leaves
    const far = this.shores?.root; if (far) { far.visible = false; f.root.add(far) }
    const spot = await this.open('ferry', f.root, { ground: f.ground, start: f.start, room: room(-1.5, 1.8, -11.5), people })
    if (far) { far.removeFromParent(); far.visible = true }
    return spot
  }

  /** Which stall he is standing at, if any. */
  stall = ''
  private far_ = 30
  private strokes: ((dt: number) => void) | null = null
  private async lane() {
    const { Market } = await import('./market')
    const m = this.market = new Market(this.e)
    await m.build()
    m.lion.onBeat = (what) => { drummer.who.strike(); if (this.e.room_ === 'market') sound.drum(what, 1 / (1 + (this.far_ / 5) ** 2)) }
    const sit = (who: number, i: number, rest: string, does: string[]) => { const s = m.seats[i]; return { who, stops: [[s.x, s.z, 'stand', 0, s.face]] as Stop[], rest, does } }
    const people = new Passers(this.crowd, [
      { who: 1, stops: [[-13.3, 4.15, 'stand', 0, Math.PI - 0.1]], rest: 'idle', does: ['look', 'talk'] },
      { who: 6, stops: [[-7.0, -4.15, 'stand', 0, 0.1]], rest: 'fidle', does: ['ftalk'] },
      { who: 3, stops: [[5.6, -5.32, 'stand', 0, 0]], rest: 'text', does: [] },
      { who: 5, stops: [[-6.75, 4.1, 'stand', 0, Math.PI - 0.15]], rest: 'idle', does: ['look', 'talk'] },
      sit(0, 12, 'fsit', ['fthink']), sit(5, 13, 'fidget', ['think']), sit(7, 14, 'sit', ['scratch', 'think']), sit(2, 15, 'fsit', ['flook', 'fthink']),
      sit(8, 5, 'sit', ['think', 'yawn']), sit(9, 7, 'sit2', ['think']), // not as friends: the wave is a standing one, and got them up through the table
      { who: 4, stops: [[10.5, -3.42, 'stand', 0, 0]], rest: 'fidle' }, // on the drum
      { who: 3, pace: 1.2, stops: [[-17, 0.9], [-3.4, 1.7, 'look', 9, 0], [8.0, 1.5], [11.0, 1.5, 'look', 8, Math.PI / 2], [-5, -1.0], [-13.6, -1.6, 'look', 7, Math.PI]] },
      // the crowd: some with something hot in one hand, some only looking
      { who: 7, pace: 1.0, stops: [[-15, -0.7], [4.4, -0.5], [5.2, -0.3, 'look', 10, 1.9], [9.6, 1.3], [-1.2, 1.9, 'look', 9, 0], [-14, 1.0]], has: 'waffle' },
      { who: 2, pace: 1.0, stops: [[9.4, 0.4], [-9.2, 0.3], [-15.5, -0.4, 'text', 11, 1.4], [-9.5, -1.0], [2.4, 0.3], [10.4, 1.8, 'look', 9, 1.6]] },
      { who: 0, pace: 1.12, stops: [[2, 0.9], [12, 0.8], [11.8, -1.3, 'look', 9, -1.7], [0, -0.9], [-16, -1.1], [-16.2, 0.4]] },
      { who: 6, stops: [[-11.5, 2.15, 'stand', 0, 0.35]], rest: 'fidle', does: ['ftalk'], has: 'waffle' },
      { who: 1, stops: [[-5.9, -2.1, 'stand', 0, Math.PI - 0.3]], rest: 'idle', does: ['look'], has: 'tea' },
      { who: 4, stops: [[5.3, -0.35, 'stand', 0, 1.95]], rest: 'flisten', does: ['flaugh'] },
      { who: 1, stops: [[3.15, 4.95, 'stand', 0, Math.PI + 0.1]], rest: 'talk', does: ['look'] }, // selling fruit
    ])
    const drummer = people.all[10]
    this.strokes = (dt) => drummer.who.drumming(SKIN, dt)
    return this.open('market', m.root, { ground: m.ground, start: m.start, room: room(-2, 2.2, 0), people })
  }

  private async roof() {
    const { Court } = await import('./court')
    const c = this.court = new Court(this.e)
    await c.build()
    c.onHit = (what, how) => { if (this.e.room_ === 'court') sound.ball(what, how) }
    const [a, b] = c.seats
    const people = new Passers(this.crowd, [
      { who: 8, stops: [[2.5, -7.2, 'stand', 0, -0.35]], rest: 'idle', friend: true },
      { who: 9, stops: [[-5.6, -5.4, 'stand', 0, 0.9]], rest: 'idle', does: ['look', 'talk'], friend: true },
      { who: 2, stops: [[a.x, a.z, 'stand', 0, a.face]], rest: 'fsit', does: ['flook', 'fhair'] },
      { who: 5, stops: [[b.x, b.z, 'stand', 0, b.face]], rest: 'sit', does: ['think', 'scratch'] },
    ])
    return this.open('court', c.root, { ground: c.ground, start: c.start, room: room(0, 2.4, -1), people })
  }
  private hold = new THREE.Vector3()
  private up = 0
  private hop = 9
  private palm = new THREE.Vector3()
  /** Take aim, or let go. */
  shoot() {
    const { man, court } = this
    if (court.state === 'held') man.stop()
    if (court.state === 'aim') this.hop = 0
    court.press(man.pos)
    if (court.state !== 'air') this.hop = 9
  }
  /** The ball under his arm as he walks, over his head when he aims, and on its way when he lets go. */
  private play(dt: number) {
    const { man, court: c } = this, pal = this.spots.court!.people.all[0].who, m = man.move
    if (c.state === 'aim' && man.moving) c.drop()
    const aiming = c.state === 'aim', gone = c.state === 'air' || c.state === 'back'
    this.hop += dt
    this.up += ((aiming || this.hop < 0.55 ? 1 : 0) - this.up) * (1 - Math.exp(-dt * 11))
    if (aiming || this.hop < 1.6) { // face the hoop, and look at it
      const to = Math.atan2(-man.pos.x, -8 - man.pos.z), by = (q: number) => Math.atan2(Math.sin(to - q), Math.cos(to - q)) * (1 - Math.exp(-dt * 8))
      m.heading += by(m.heading); man.view += by(man.view); man.tilt += (-0.16 - man.tilt) * (1 - Math.exp(-dt * 4)); man.settled = 0
    }
    const jump = this.hop < 0.62 ? Math.sin((this.hop / 0.62) * Math.PI) * 0.2 : 0
    man.root.position.y = man.pos.y + jump
    const { side, ahead } = man.way(), low = this.hold.copy(man.pos).addScaledVector(side, -0.30).addScaledVector(ahead, 0.13).setY(man.pos.y + 1.0)
    const high = low.clone().copy(man.pos).addScaledVector(ahead, 0.24).addScaledVector(side, -0.05).setY(man.pos.y + 2.0 + jump)
    low.lerp(high, this.up)
    c.step(dt, man.pos, this.hold, this.spots.court!.people.all.map((p) => p.who.move.pos), pal.move.pos)
    if (!gone || this.up > 0.05) {
      const b = gone ? this.hold.clone().addScaledVector(ahead, 0.12).setY(this.hold.y + 0.06) : c.palm(this.hold, this.palm)
      man.reach(1, b.clone().addScaledVector(side, -0.09).addScaledVector(ahead, -0.05 * this.up).setY(b.y - 0.05 - 0.05 * this.up), gone ? this.up : 1)
      if (this.up > 0.03) man.reach(0, b.clone().addScaledVector(side, 0.12), this.up)
    } else if (c.state === 'back' && c.near(this.hold) < 1.6) for (const i of [0, 1]) man.reach(i, this.hold.clone().addScaledVector(side, i ? -0.1 : 0.16), 0.7)
    if (c.canHand(this.palm)) man.reach(0, this.palm, 1)
    if (c.passing) {
      const to = Math.atan2(pal.move.pos.x - man.pos.x, pal.move.pos.z - man.pos.z)
      m.heading += Math.atan2(Math.sin(to - m.heading), Math.cos(to - m.heading)) * (1 - Math.exp(-dt * 10))
      if (c.near(this.palm.copy(pal.move.pos).setY(1.25)) < 0.9) for (const i of [0, 1]) pal.reach(i, c.ball.position, 0.8)
    }
  }

  private async summit() {
    const { Dawn, rise, COMMON } = await import('./dawn'), TOP = 9
    const d = this.dawn = new Dawn(this.e)
    await d.build()
    const people = new Passers(this.crowd, [
      { who: 9, stops: [[-2.9, 3.6, 'stand', 0, 0.9]], rest: 'idle', does: ['look'], friend: true }, // getting his breath back
      { who: 8, stops: [[2.7, -16.4, 'stand', 0, Math.PI + 0.75]], rest: 'idle', does: ['look', 'talk'], friend: true },
      { who: 2, stops: [[-8.6, -17.6, 'stand', 0, Math.PI + 0.62]], rest: 'flisten', does: ['flaugh'] },
      { who: 7, stops: [[-8.5, -16.4, 'stand', 0, Math.PI + 0.75]], rest: 'talk', does: ['look'] },
      { who: 6, stops: [[8.4, -22.6, 'stand', 0, 2.2]], rest: 'ftext', phone: true },
    ])
    for (const p of people.all) { p.who.move.pos.y = rise(p.who.move.pos.z); p.who.place() }
    // others who came up early: at the balustrade, and going round the terraces under him
    const { gallery } = await import('./gallery'), early: Parameters<typeof gallery>[2] = []
    for (const [x, z, front] of [[-11.6, -15.2, 0], [-11.0, -15.6, 0], [-11.7, -20.4, 0], [-10.9, -26.5, 1], [-11.6, -27, 1], [11.5, -16.4, 0], [11.0, -21.3, 1], [11.7, -21.8, 0], [11.4, -27.4, 0]]) early.push({ x, y: TOP, z, sit: false, light: 0.8, front: !!front })
    for (const [i, a] of [-0.95, -0.72, -0.68, -0.4, -0.22, 0.2, 0.25, 0.47, 0.75, 0.98].entries()) { const up = i % 3 === 1 ? 2 : 1, r = up === 2 ? 15.6 : 18.9; early.push({ x: Math.sin(a) * r, y: TOP + up * 1.9, z: -52 + Math.cos(a) * r, sit: false, light: 0.8, front: i % 4 === 0 }) }
    d.root.add(await gallery(this.e.renderer, this.crowd, early, { ...d.box, cheer: { value: 0 } }, `${COMMON.replace('vec3 air(', 'vec3 mist(')} vec3 air( vec3 c, vec3 p ) { return mist( c * ( fill( vec3( 0.0, 0.3, 0.95 ) ) * 1.5 + sun() * 0.30 + vec3( 1.0, 0.62, 0.28 ) * dark() * 0.10 ), p ); }`))
    d.hour(0.75) // what shines in a leather jacket is the sky at sunrise
    const spot = await this.open('dawn', d.root, { ground: d.ground, start: d.start, room: room(0, 11, -16), people })
    d.hour(0.1)
    return spot
  }
  /** Have the cable car up to the Buddha ready. */
  cable() { return this.dawn.hire(this.crowd, this.spots.dawn!.room) }
  private async track() {
    const { Races } = await import('./races')
    const m = this.races = new Races(this.e, RUNNERS.map((r) => r.name))
    await m.build(this.crowd)
    m.calm = this.calm
    m.onCall = (what) => { if (this.e.room_ === 'races') void sound.talk(what.startsWith('win-') ? `win-${RUNNERS[Number(what.slice(4))].id}` : what) }
    const people = new Passers(this.crowd, [
      { who: 8, stops: [[-1.9, -2.5, 'stand', 0, Math.PI - 0.5]], rest: 'idle', does: ['look', 'talk'], friend: true },
      { who: 9, stops: [[-2.8, -2.45, 'stand', 0, Math.PI - 0.2]], rest: 'idle', does: ['look', 'excited'], friend: true },
      { who: 6, stops: [[5.2, -2.5, 'stand', 0, Math.PI + 0.3]], rest: 'fidle', does: ['flaugh'] },
      { who: 1, stops: [[6.0, -2.4, 'stand', 0, Math.PI + 0.5]], rest: 'talk', does: ['look'] },
      { who: 2, stops: [[-6.1, 2.35, 'stand', 0, -0.6]], rest: 'flisten', does: ['flaugh'] },
      { who: 7, stops: [[-7.1, 2.45, 'stand', 0, 0.7]], rest: 'talk', does: ['look'] },
      { who: 3, pace: 1.1, stops: [[-14, 5.6], [3, 5.9, 'look', 9, Math.PI], [14, 2.4, 'look', 8, Math.PI]] },
      { who: 0, stops: [[-9.0, -2.45, 'stand', 0, Math.PI + 0.25]], rest: 'idle', does: ['look', 'excited'], has: 'tea' },
      { who: 4, stops: [[-9.9, -2.4, 'stand', 0, Math.PI - 0.4]], rest: 'flisten', does: ['flaugh'] },
      { who: 5, stops: [[9.3, -2.45, 'stand', 0, Math.PI - 0.15]], rest: 'talk', does: ['excited'], has: 'tea' },
      { who: 2, stops: [[10.2, -2.4, 'stand', 0, Math.PI + 0.6]], rest: 'fidle', does: ['flaugh'] },
      { who: 7, stops: [[-5.0, -2.5, 'stand', 0, Math.PI]], rest: 'text', phone: true },
      { who: 1, pace: 1.15, stops: [[13, 4.4], [-4, 4.8, 'look', 10, Math.PI], [-14, 3.2]] },
    ])
    m.attend(people.all.map((p) => p.who), this.man)
    return this.open('races', m.root, { ground: m.ground, start: m.start, room: room(0, 3, 0), people })
  }
  private async lodging() {
    const { Flat } = await import('./flat')
    const m = this.flat = new Flat(this.e)
    await m.build()
    return this.open('rooms', m.root, { ground: m.ground, start: m.start, room: room(5.2, 1.5, 0.3), people: new Passers(this.crowd, []) })
  }
  private async lifts() {
    const { Lobby } = await import('./lobby')
    const m = this.lobby = new Lobby(this.e)
    await m.build()
    return this.open('landing', m.root, { ground: m.ground, start: m.start, room: room(2.2, 1.5, 0), people: new Passers(this.crowd, []) })
  }
  private async tables() {
    const { Cafe } = await import('./cafe')
    const m = this.cafe = new Cafe(this.e)
    await m.build()
    const sit = (who: number, i: number, rest: string, does: string[]) => { const s = m.seats[i]; return { who, stops: [[s.x, s.z, 'stand', 0, s.face]] as Stop[], rest, does } }
    // whoever is on their own has their eyes on their cup
    const alone = (who: number, i: number, rest: string, does: string[]) => { const s = m.seats[i]; return { ...sit(who, i, rest, does), see: [s.x + Math.sin(s.face) * 0.6, 0.8, s.z + Math.cos(s.face) * 0.6] as [number, number, number] } }
    const people = new Passers(this.crowd, [
      { who: 1, stops: [[5.25, 0.45, 'stand', 0, -Math.PI / 2]], rest: 'idle', does: ['look', 'talk'], see: [4.5, 0.95, 0.75] }, // behind the counter, minding the cups
      { who: 3, stops: [[6.55, -0.9, 'stand', 0, Math.PI / 2]], rest: 'text', does: [] },
      sit(8, 12, 'sit', ['think', 'yawn']), sit(9, 13, 'sit2', ['think']), // not as friends: the wave is a standing one, and got them up through the table
      sit(2, 4, 'fsit', ['flook', 'fhair']), sit(7, 5, 'sit', ['think', 'scratch']),
      alone(6, 9, 'fsit', ['flook', 'fthink']), alone(5, 1, 'fidget', ['think']), alone(4, 7, 'fsit', ['fthink']),
    ])
    return this.open('cafe', m.root, { ground: m.ground, start: m.start, room: room(-1, 1.7, 0), people })
  }
  /** The real streets by the harbour. */
  private async quarter() {
    const { taken } = await import('./city'), { SEATS, TABLE, out } = await import('./city/table')
    const player = (who: number, i: number, does: string[]) => { const { a, r } = SEATS[i], [x, z] = out(Math.sin(a) * r, Math.cos(a) * r); return { who, stops: [[x, z, 'stand', 0, a + Math.PI + TABLE.turn]] as Stop[], rest: 'sit', does } }
    const m = taken(this.e)
    m.who = this.man.pos
    await m.build()
    this.city = m // not before: it may be put up while he is somewhere else, and nobody may ask a half-built city for a taxi
    // people out by the water: strolling, taking pictures, waiting for a friend
    const on = (l: Stop[]) => l.map(([x, z, ...r]) => [...m.near(x, z), ...r] as Stop)
    const people = new Passers(this.crowd, [
      { who: 0, pace: 1.25, stops: on([[-120, 158], [-90, 160], [-60, 158, 'look', 8, 0], [-30, 154], [10, 152], [-30, 156], [-90, 162, 'look', 7, 0]]) },
      { who: 5, pace: 1.36, stops: on([[-172, 126], [-160, 150], [-140, 160], [-100, 158], [-140, 157, 'text', 9, 0.2], [-168, 140]]) },
      { who: 1, pace: 1.3, stops: on([[-205, 60], [-190, 90], [-180, 122], [-150, 158, 'look', 9, 0], [-178, 126], [-196, 84]]) },
      { who: 4, pace: 1.32, stops: on([[-186, 100], [-172, 132], [-130, 166, 'text', 10, 0.3], [-170, 138]]) },
      player(3, 0, ['think', 'scratch']), player(0, 1, ['think']), // at the chess table
      { who: 3, pace: 1.4, stops: on([[100, 6], [104, 40], [106, 80], [112, 120], [100, 60]]) },
      { who: 6, stops: on([[-150, 160, 'stand', 0, 0.1]]), rest: 'ftext', phone: true },
      { who: 7, stops: on([[-176, 121, 'stand', 0, 2.4]]), rest: 'talk', does: ['excited', 'look'] },
      { who: 2, stops: on([[-175, 122.2, 'stand', 0, -0.9]]), rest: 'flisten', does: ['flaugh'] },
      { who: 8, stops: on([[-164.6, 152.6, 'stand', 0, -2.4]]), rest: 'idle', does: ['look', 'talk'], friend: true },
      { who: 9, stops: on([[-163.6, 151.8, 'stand', 0, -1.6]]), rest: 'talk', does: ['look'], friend: true },
    ])
    people.height = (x, z) => m.level(x, z)
    const early = () => void this.e.ahead('city', m.root).catch(() => {}); m.root.add(people.root); early() // their shaders take longest of all here
    m.table.onPlace = (check) => sound.placed(check); const red = people.all[4].who; m.table.onSeat = (taken) => { red.root.visible = !(red.indoors = taken) } // a visitor who sits down has his seat
    // and along the railing, looking across
    const { DAYLIGHT, NOISE, sky: box } = await import('./city/light'), { gallery } = await import('./gallery'), rail: { x: number; y: number; z: number; sit: boolean; light: number }[] = []
    for (let i = 0, x = -196; x < 330; i++, x += [1.1, 7, 0.9, 1, 12, 5, 0.8, 9][i % 8]) { const [u, v] = m.near(x, m.rail(x) - 0.7 - ((i * 0.618) % 1) * 1.6); if (m.level(u, v) > 3.4) rail.push({ x: u, y: m.level(u, v), z: v, sit: false, light: 1 }) }
    const real = { value: 0 } // so near that somebody real stands in for the picture
    // Nobody can be told apart from the height the way in starts at, and they take seconds to make: they come while he flies.
    const streets = async (spot: Spot, stand: () => void) => {
      const pictures = await gallery(this.e.renderer, this.crowd, rail, { ...box, cheer: { value: 0 } }, `${NOISE} ${DAYLIGHT.replace('vec3 air(', 'vec3 mist(')} vec3 air( vec3 c, vec3 p ) { return mist( c * light( p, vec3( 0.0, 0.4, 0.92 ) ) * 1.3, p ); }`, true, real)
      // and a street full of people going somewhere. They are left out of the wet ground's mirror
      if (!this.calm) {
        m.shells.onBang = () => { sound.bang(true); stir.tell('fireworks', -300, 520) }
        m.weather.onFlash = m.storm.onFlash = () => { sound.thunder(); stir.tell('thunder', -200, 600) }
        const { Strollers } = await import('./city/strollers'), small = matchMedia('(hover: none) and (pointer: coarse)').matches
        m.others = await Strollers.make(this.crowd, { free: (x, z) => m.inside(x, z) === 0 && !m.strewn(x, z) && !m.paved(x, z), road: (x, z) => m.paved(x, z), level: (x, z) => m.level(x, z), posts: m.stands }, small ? 24 : 150, [-330, 420, -157, 190], () => this.e.rest(), small)
        m.others.real = real; m.others.stand(rail)
        m.others.guests = people.all.flatMap(({ who }) => { const pos = who.move.pos, own = who.own; return own ? [{ kind: bodyOf(who.file), own, get x() { return pos.x }, get z() { return pos.z } }] : [] })
        m.others.root.visible = false; m.root.add(m.others.root); this.e.floor.push(m.others.root); this.e.wear(m.others.mats, spot.room); people.mats.push(...m.others.mats)
      }
      pictures.visible = false; m.root.add(m.folk = pictures); const all = [pictures, ...(m.others ? [m.others.root] : [])]; await Promise.all(all.map((q) => this.e.ahead('city', q))); for (const q of all) q.visible = true // only these: the city stands in the scene already, and its lamps would count twice
      stand()
      if (m.others) { m.others.onMats = (mats) => this.e.wear(mats, spot.room); await m.others.crowdIn().catch(() => {}) } // more kinds of people, and then more cars
    }
    const { Fares } = await import('./city/fares'), riders = [4, 3].map((k) => { const p = this.crowd.people[k].twin(1); p.root.add(footing(p)); people.mats.push(...p.mats); return p })
    m.fares = new Fares({ road: (x, z) => m.road(x, z), paved: (x, z) => m.paved(x, z), free: (x, z) => m.inside(x, z) === 0 && !m.strewn(x, z), level: (x, z) => m.level(x, z), tall: (x, z) => m.tall(x, z) }, m.shows.sights, riders)
    m.root.add(m.fares.root); this.e.floor.push(m.fares.root)
    const own = this.man.brolly?.mats ?? this.man.shelter(); this.man.brolly!.root.visible = false
    const spot = await this.open('city', m.root, { ground: m.ground, start: m.start, room: room(m.start.x, 6.2, m.start.z), people })
    this.e.wear(own, spot.room)
    let ok = () => {}; m.peopled = new Promise((go) => { ok = go }); void streets(spot, ok).catch((err) => console.warn('the people in the streets did not come', err)).finally(ok)
    if (!matchMedia('(hover: none) and (pointer: coarse)').matches) void m.cars.more(() => this.e.rest()).catch((err) => console.warn('the other cars did not come', err))
    return spot
  }
  /** Straight to where one of the walls is seen best. */
  beside(id: string) { const s = this.city.shows.sights.find((q) => q.id === id); if (s) this.man.put(s.x, s.z, s.face, this.city.ground); return !!s }
  /** The trading floor: a real matching engine runs the market in the pit. */
  private async exchange() {
    const { Floor } = await import('./floor')
    const m = this.floor = new Floor(this.e)
    await m.build(this.crowd)
    const round = (r: number, from: number, way: number): Stop[] => Array.from({ length: 12 }, (_, i) => { const a = from + (way * i * Math.PI) / 6; return [Math.sin(a) * r, Math.cos(a) * r] as Stop })
    const people = new Passers(this.crowd, [
      { who: 0, pace: 1.5, stops: round(7.25, 1.2, 1) },
      { who: 4, pace: 1.35, stops: round(6.6, 3.6, -1) },
      { who: 2, stops: [[4.95, -1.2, 'stand', 0, -Math.PI / 2 - 0.2]], rest: 'fidle', does: ['ftalk'] },
      { who: 5, stops: [[-4.95, -2.0, 'stand', 0, Math.PI / 2]], rest: 'idle', does: ['talk', 'look'] },
      { who: 3, stops: [[-5.0, -1.2, 'stand', 0, Math.PI / 2 + 0.4]], rest: 'text', does: [], phone: true },
      { who: 6, stops: [[1.4, -5.6, 'stand', 0, 0]], rest: 'fidle', does: ['ftalk'] },
      { who: 7, stops: [[-0.4, -5.65, 'stand', 0, 0.15]], rest: 'idle', does: ['look', 'excited', 'talk'] },
    ])
    for (const p of people.all) p.who.waistcoat()
    m.traders = people.all.map((p) => p.who)
    return this.open('floor', m.root, { ground: m.ground, start: m.start, room: room(0, 1.7, 7), people })
  }
  private rung = 0
  private turned = false
  /** Under a blue sky his black clothes would shine blue. */
  private gleam(k: number) { for (const m of this.man.mats) m.envMapIntensity = k }

  private async hill() {
    const { Peak } = await import('./peak')
    const p = this.peak = new Peak(this.e)
    await (p as { build?: () => Promise<void> }).build?.()
    p.calm = this.calm
    p.shells.onBang = () => { sound.bang(true); stir.tell('fireworks', 0, -300) }
    const people = new Passers(this.crowd, [
      { who: 2, stops: [[-5.6, -2.45, 'stand', 0, Math.PI - 0.2]], rest: 'flisten', does: ['flaugh'] },
      { who: 3, stops: [[-6.5, -2.4, 'stand', 0, Math.PI + 0.5]], rest: 'talk', does: ['look'] },
      { who: 6, stops: [[6.6, -2.45, 'stand', 0, Math.PI]], rest: 'ftext', phone: true },
      { who: 8, stops: [[2.6, -2.35, 'stand', 0, Math.PI - 0.5]], rest: 'idle', does: ['look', 'talk'], friend: true },
      { who: 9, stops: [[3.5, -2.3, 'stand', 0, Math.PI + 0.5]], rest: 'listen', does: ['look'], friend: true },
      { who: 0, stops: [[-9.4, -2.4, 'stand', 0, Math.PI + 0.1]], rest: 'idle', does: ['look'] },
      { who: 4, stops: [[-10.2, -2.35, 'stand', 0, Math.PI - 0.3]], rest: 'fidle', does: ['flaugh'] },
      { who: 5, pace: 1.2, stops: [[11, 0.9], [-4, 1.1], [-11, 0.6, 'look', 9, Math.PI], [6, 1.3]] },
    ])
    // more of them in the pavilion, who came up by the path
    const { gallery } = await import('./gallery')
    p.root.add(await gallery(this.e.renderer, this.crowd, [[3.0, 9.3], [3.55, 9.05], [4.9, 8.95], [5.9, 9.6], [5.5, 11.4], [3.3, 11.6]].map(([x, z], i) => ({ x, y: 0.5, z, sit: false, light: 0.34 - (z - 9) * 0.05, front: i % 3 === 0 })), { t: { value: 0 }, cheer: { value: 0 } }, 'vec3 air( vec3 c, vec3 p ) { return c * vec3( 1.0, 0.82, 0.58 ); }'))
    return this.open('peak', p.root, { ground: p.ground, start: p.start, room: room(0, 1.8, 0), people })
  }

  // ---- the crossing: the deck stays where it is and the harbour goes by
  private deck = 0
  private motor: ((ctx: AudioContext, out: AudioNode) => { stop(): void }) | null = null
  private hum: { stop(): void } | null = null
  sailing = false
  across = 0
  sail(k = 0) {
    this.sailing = true
    this.across = k
    const h = this.harbour
    if (this.shores) { this.shores.enter(h.root, h.stay, h.far); h.water.position.z = -600; this.e.eyes = (c) => this.shores!.look(c) }
    this.ferry.board(h.root)
    this.show(false) // the drones' pictures are drawn for the promenade and hang askew from out here
    this.e.level = -this.deck
    this.shift()
  }
  land() {
    this.dawn?.leave() // out of the cable car, wherever he goes next
    if (!this.sailing) return
    this.sailing = false
    this.hum?.stop()
    this.hum = null
    this.ferry.leave()
    if (this.shores) { this.shores.leave(); this.harbour.water.position.z = -2003.2; this.e.eyes = null }
    this.show(true)
    this.harbour.root.position.copy(HOME)
    this.harbour.root.rotation.y = 0
    this.e.level = 0
  }
  // the drones' lamp stays, dark: with another number of lamps every shader would be built again
  private show(v: boolean) { const d = this.harbour.drones; d.points.visible = v; d.lamp.color.setScalar(v ? 1 : 0); if (v) d.lamp.color.set('#ffae4a') }
  private shift() {
    this.ferry.offset(this.across, this.harbour.root.position)
    this.harbour.root.rotation.y = this.ferry.turn(this.across)
  }

  // ---- the shop windows
  calm = false
  /** The set in a shop's window runs while he is at it. */
  private windows(at: string) { const q = at && !this.calm ? this.night?.shops.find((s) => s.id === at) : null; if (q) play(q.reel) }
  private beat = 0
  plane!: Airliner
  private crossing = -12
  /** Which shop he is looking in at, if any. */
  shop = ''

  // ---- a seat on the tram, upstairs at the front
  private seat: { object: THREE.Object3D; seat: THREE.Vector3 } | null = null
  private eye = new THREE.Vector3()
  private ahead = new THREE.Vector3()
  /** Sit down in a tram that still has most of the street before it. */
  catch() {
    for (let i = 0; i < 900; i++) {
      const t = this.traffic.tram(), x = t ? t.object.position.x : 99
      if (t && Math.abs(x) > 30 && Math.abs(x) < 58 && x * Math.cos(t.object.rotation.y) < 0) { this.seat = { object: t.object, seat: t.seat.clone() }; this.traffic.ride(true); return true }
      this.traffic.step(0.1, i % 2 ? AWAY : BACK)
    }
    return false
  }
  /** How far along the street the ride has got: from the near end, below nought, to the far one. */
  aboard() { const o = this.seat?.object; return o ? o.position.x * Math.sign(Math.cos(o.rotation.y)) : 99 }
  /** Into the taxi on the harbour front, and out of it again on the side of the pavement. */
  board() {
    const { taxi } = this.city, { man } = this
    man.stop(); man.orbit = man.tilt = 0; man.keys.clear(); man.root.visible = false; man.watch = null; taxi.take()
    taxi.onKnock = (k) => { sound.bump(k); if (k > 0.3) stir.tell('crash', taxi.x, taxi.z) }; this.city.crash.ear.graph = () => sound.graph()
    man.carried = () => { const p = taxi.shot(this.tick_, man.orbit, man.tilt); return this.city.fares?.shot(p, taxi) ?? p }
  }
  /** Into the helicopter on the hotel's roof; getting out puts him back where he was. */
  fly() {
    const { heli } = this.city, { man } = this
    this.unboard(); this.ground_ = this.city.away ? [this.city.start.x, this.city.start.z, this.city.start.heading] : [man.pos.x, man.pos.z, man.view]
    if (this.city.away && Math.hypot(heli.x - man.pos.x, heli.z - man.pos.z) > 60) heli.park(this.city.open(man.pos.x, man.pos.z)) // it comes to him
    man.stop(); man.orbit = man.tilt = 0; man.keys.clear(); man.root.visible = false; man.watch = null; heli.take()
    heli.onKnock = (k) => sound.bump(k); this.city.crash.ear.graph = () => sound.graph()
    const g = sound.graph(); if (g) this.blades = heli.rotor(g.ctx, g.room)
    man.carried = () => heli.shot(this.tick_, man.orbit, man.tilt)
  }
  private ground_: [number, number, number] = [0, 0, 0]
  private blades: ReturnType<typeof rotor> | null = null
  private tick_ = 0.016
  /** Up over the harbour, from where it can be raised. */
  private high = 0
  private up_ = false
  aloft(view: ((secs: number) => Pose) | null, away = 3.6) {
    const { man } = this
    this.away = away
    if (!view) { this.city.tide = 0; this.city.table.sit(false); this.city.table.playing = false; this.city.truck.size(1); this.up_ = false; return }
    this.unboard()
    const q = man.shot(), from = { p: [...q.p], t: [...q.t], fov: q.fov ?? 50 }, t0 = performance.now(); this.high = 0; this.up_ = true
    man.stop(); man.orbit = man.tilt = 0; man.keys.clear(); man.watch = null
    const mix = (a: number[], b: number[], e: number) => a.map((v, i) => v + (b[i] - v) * e) as [number, number, number]
    const soft = (v: number) => { const c = THREE.MathUtils.clamp(v, 0, 1); return c * c * (3 - 2 * c) }
    man.carried = () => {
      const to = view((performance.now() - t0) / 1000), k = this.high, e = soft(k), p = mix(from.p, to.p, e)
      // a long way goes over the roofs: up, across, down
      if (Math.hypot(to.p[0] - from.p[0], to.p[2] - from.p[2]) > 60) { const over = soft((k - 0.3) / 0.4), end = k < 0.5 ? from.p : to.p; p[0] = from.p[0] + (to.p[0] - from.p[0]) * over; p[2] = from.p[2] + (to.p[2] - from.p[2]) * over; p[1] = end[1] + (Math.max(ROOFS, end[1]) - end[1]) * soft(Math.min(k, 1 - k) / 0.36) }
      return { p, t: mix(from.t, to.t, e), fov: from.fov + ((to.fov ?? 50) - from.fov) * e }
    }
  }
  private away = 3.6
  private hover(dt: number) {
    const { man, city } = this
    if (this.up_ || this.high) {
      this.high = THREE.MathUtils.clamp(this.high + (this.up_ ? dt : -dt) / this.away, 0, 1)
      if (!this.up_ && !this.high) { man.carried = null; man.root.visible = true }
    }
    // whoever the water would reach has gone indoors
    if (city.up > 0.05 || this.dry === false) {
      const sea = city.sea_; this.dry = city.up <= 0.05
      for (const p of this.spots.city!.people.all) p.who.root.visible = !(p.who.indoors = sea >= p.who.root.position.y + 0.15)
      if (!city.riding) man.root.visible = sea < man.root.position.y + 0.15
    }
  }
  private dry = true
  unboard() {
    const { man } = this; if (!man.carried) return
    if (this.city.below) this.city.leave_()
    if (this.city.heli.driven && this.city.away) { // on the island it stays where it has come down, and he stands beside it
      const { heli } = this.city; this.blades?.stop(); this.blades = null; heli.park(heli.down && heli.y < this.city.level(heli.x, heli.z) + 2 && !this.city.road(heli.x, heli.z) ? [heli.x, heli.z] : this.city.open(heli.x, heli.z))
      const s = Math.sin(heli.a), c = Math.cos(heli.a), [x, z] = this.city.near(heli.x - s * 3.4 + c * 2, heli.z - c * 3.4 - s * 2); man.carried = null; man.root.visible = true; man.put(x, z, Math.atan2(c, -s), this.city.ground); return
    }
    if (this.city.heli.driven) { this.city.heli.leave(); this.blades?.stop(); this.blades = null; man.carried = null; man.root.visible = true; const [x, z, v] = this.ground_; man.put(x, z, v, this.city.ground); return }
    if (!this.city.taxi.driven) { this.up_ = false; this.high = 0; this.city.calm(); this.city.table.sit(false); this.city.table.playing = false; this.city.truck.size(1); man.carried = null; man.root.visible = true; return }
    const { taxi } = this.city, s = Math.sin(taxi.a), c = Math.cos(taxi.a); this.city.fares?.stopped()
    man.carried = null; taxi.leave(); man.root.visible = true
    const [x, z] = this.city.near(taxi.x - s * 2.3, taxi.z - c * 2.3); man.put(x, z, Math.atan2(c, -s), this.city.ground)
  }
  alight() { this.unboard(); this.seat = null; this.traffic?.ride(false) }
  view(look: { x: number; y: number }) {
    const s = this.seat!
    s.object.updateMatrixWorld()
    this.eye.copy(s.seat)
    this.ahead.set(s.seat.x + Math.cos(look.x) * 6, s.seat.y - 0.35 + look.y * 5, s.seat.z + Math.sin(look.x) * 6)
    s.object.localToWorld(this.eye)
    s.object.localToWorld(this.ahead)
    return { p: this.eye.toArray(), t: this.ahead.toArray(), fov: 62 }
  }

  /** Between places nothing moves, or the one he is leaving would start up again. */
  paused = false
  /** for how long he has been under cover */
  private covered = 0
  step(dt: number, hurry = 1) {
    if (this.paused) return
    const { man, e } = this, cam = e.camera.position, r = e.room_ as Far
    this.spots[r]?.people.step(dt, man)
    if (r !== 'city') this.city?.shows.stop() // the next place may have taken long to load
    if (r !== 'city' && sky.uRain.value) { sky.uRain.value = sky.uFlash.value = 0; sound.downpour(0) }
    if (r === 'city') this.covered = this.city.weather.on(man.pos) ? 0 : this.covered + dt // nobody folds it for one tree
    if (man.brolly) { const up = (r === 'night' && !this.seat) || (r === 'city' && sky.uRain.value > 0.3 && !this.city.riding && this.covered < 4); man.brolly.root.visible = up; if (up) man.brolly.hold(man) }
    const shine = r === 'dawn' ? 0.5 : r === 'cafe' ? 1.1 : r === 'rooms' ? this.flat.light : r === 'landing' ? 0.9 : r === 'peak' ? 0.95 : 2.1
    if (man.mats[0].envMapIntensity !== shine) this.gleam(shine)
    if (r === 'night') {
      this.night!.signal = this.traffic.signal; this.night!.still = this.calm
      this.night!.step(dt, cam)
      this.traffic.step(dt, this.seat ? cam : man.pos)
      const jet = this.plane, ahead = Math.cos(this.seat ? 0 : man.view - Math.PI / 2)
      if (!this.calm) jet.step(dt, cam, ahead)
      sound.overhead(jet.near, jet.coming ? jet.ahead(cam.x) : 0)
      e.shake = jet.near > 0.35 && !this.seat ? (jet.near - 0.35) * 3 : 0
      // he looks up as it comes, unless the visitor is steering
      if (jet.coming && man.settled > 2.5 && man.on && jet.ahead(man.pos.x) > 40 && jet.ahead(man.pos.x) < 430) man.tilt += (-0.27 - man.tilt) * Math.min(1, dt * 0.9)
      else if (jet.coming && man.settled > 2.5 && jet.ahead(man.pos.x) < 0) man.tilt *= Math.exp(-dt * 0.8)
      sound.passing(this.traffic.near[0], this.seat ? cam.x : man.pos.x)
      if ((this.beat -= dt) < 0) {
        this.beat = this.traffic.signal === 'red' ? 0.12 : 0.92 // red for cars is green for people
        sound.tick(1 / (1 + (Math.hypot(man.pos.x - this.crossing, man.pos.z - 6.6) / 3.5) ** 2))
      }
      let near = 2.4, at = ''
      if (!this.seat) for (const s of this.night!.shops) { const d = Math.abs(s.x - man.pos.x); if (d < near && man.pos.z > 7.7) { near = d; at = s.id } }
      this.shop = at
      this.windows(at)
    } else if (r === 'ferry') {
      if (!this.hum && this.motor) { const g = sound.graph(); if (g) this.hum = this.motor(g.ctx, g.room) }
      if (!this.calm) this.across = Math.min(1, this.across + (dt * hurry) / 75)
      this.shift()
      this.harbour.step(dt, cam)
      this.ferry.traffic(this.harbour.ferry, this.harbour.junk, this.across)
      this.ferry.step(dt, this.across, cam)
    } else if (r === 'peak') this.peak.step(dt, cam)
    else if (r === 'court') this.play(dt)
    else if (r === 'races') {
      this.races.step(dt, man.pos)
      // his eyes go with the horses, unless the visitor is steering
      const to = this.races.follow, off = Math.atan2(Math.sin(man.view - Math.PI), Math.cos(man.view - Math.PI))
      if (man.settled > 1 && Math.abs(off) < 1.1) { if (to !== null) { man.view += (to - off) * Math.min(1, dt * 2.6); this.turned = true } else if (this.turned) { man.view -= off * Math.min(1, dt * 1.2); if (Math.abs(off) < 0.02) this.turned = false } }
      sound.field(true, this.races.near, this.races.side, this.races.roar) }
    else if (r === 'dawn') {
      this.dawn.step(dt, man.pos)
      // he looks up at it, unless the visitor is steering
      if (man.settled > 1.2) man.tilt += ((Math.cos(man.view) < -0.6 ? -0.17 - 0.09 * this.dawn.up : 0) - man.tilt) * Math.min(1, dt * 0.8)
      // the bell in the monastery below: once when he sets out, and again from time to time
      if ((this.rung -= dt) < 0) { this.rung = 26; sound.bell() }
    }
    else if (r === 'rooms') this.flat.step(dt, this.calm, man)
    else if (r === 'landing') this.lobby.step(dt, this.calm, man.pos)
    else if (r === 'cafe') {
      this.cafe.step(dt, this.calm)
      this.stall = man.pos.x > 0.4 ? 'bun' : ''
      sound.bazaar(true, 0)
    }
    else if (r === 'city') {
      const { taxi } = this.city
      this.tick_ = dt; taxi.step(dt, this.man.keys, taxi.driven ? this.city.cars.near.filter((c) => !c.mine) : [],
        taxi.driven ? [...this.spots.city!.people.all].map((p) => ({ x: p.who.move.pos.x, z: p.who.move.pos.z })) : [])
      if (taxi.driven) this.city.fares?.step(dt, taxi)
      const { heli } = this.city; heli.step(dt, this.man.keys)
      if (taxi.driven) this.man.pos.set(taxi.x, taxi.y, taxi.z)
      if (heli.driven) { this.man.pos.set(heli.x, heli.y, heli.z); if (!this.blades) { const g = sound.graph(); if (g) this.blades = heli.rotor(g.ctx, g.room) } this.blades?.work(Math.min(1, Math.abs(heli.speed) / 40 + Math.max(0, heli.vy) / 20)) }
      this.city.step(dt); this.city.east?.step(dt, man.carried ? null : man.pos, man); void this.city.onward(man.pos, this.crowd).then((e) => { if (e) this.dressed(e) }); this.hover(dt); sound.downpour(sky.uRain.value, !this.city.weather.on(this.e.camera.position)); sound.howl(this.city.storm.wind)
      // the nearest car, on whichever side of the camera it is
      const cam = this.e.camera, [a] = this.city.cars.near.map((c) => ({ c, d: Math.hypot(c.x - this.man.pos.x, c.z - this.man.pos.z) })).sort((p, q) => p.d - q.d), m = cam.matrixWorld.elements
      sound.skid(taxi.driven ? taxi.slip : 0, sky.uRain.value)
      if (taxi.driven) sound.passing({ x: 0, speed: 3 + Math.abs(taxi.speed), distance: 2.2 }, 0)
      else if (heli.driven) sound.passing(undefined, 0)
      else sound.passing(a && { x: (a.c.x - cam.position.x) * m[0] + (a.c.z - cam.position.z) * m[2], speed: a.c.v, distance: a.d }, 0)
      const s = this.city.sight; this.shop = s?.id ?? ''; this.man.watch = s && !this.city.riding && sky.uDusk.value > 0.12 ? s : null }
    else if (r === 'floor') { this.floor.step(dt); sound.bazaar(true, 0) }
    else if (r === 'market') {
      this.market.step(dt, cam, man.pos)
      this.strokes?.(dt)
      this.far_ = Math.hypot(man.pos.x - 10.5, man.pos.z + 3)
      let near = 1.75, at = ''
      for (const s of STOPS) { const d = Math.hypot((s.x - man.pos.x) * 0.9, (s.z - man.pos.z) * 0.62); if (d < near) { near = d; at = s.id } }
      this.stall = at
      sound.bazaar(true, 1 / (1 + (Math.hypot(man.pos.x - 4.6, man.pos.z + 4.6) / 3.4) ** 2))
    }
  }
  /** Whoever is out on the footbridge and along the water is lit like the rest of the city. */
  dressed(e: { people: Passers | null; quay: { people: Passers | null } | null }) { const s = this.spots.city; if (s) this.e.wear([...(e.people?.mats ?? []), ...(e.quay?.people?.mats ?? [])], s.room) }
  /** Somewhere else now: nothing here goes on running. */
  hush() {
    this.court?.reset(); this.races?.reset()
    this.e.level = 0 // the mirror goes back to the floor; the place he comes to may set it again
    setTimeout(() => { if (this.e.room_ !== 'city') this.city?.shows.stop() }, 1500) // no films for an empty street
    this.unboard(); this.city?.crash.calm(); this.city?.storm.clear(); sound.howl(0); sound.downpour(0); sound.skid(0, 0); if (this.man.brolly) this.man.brolly.root.visible = false; this.paused = true; this.gleam(1.75); this.shop = this.stall = ''; this.e.shake = 0; sound.overhead(0, 0); if (this.night) this.windows('') }
}
const AWAY = new THREE.Vector3(-45, 0, 0), BACK = new THREE.Vector3(45, 0, 0)
