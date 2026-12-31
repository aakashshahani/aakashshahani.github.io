import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { Hand } from '../hands'
import { Person, type Crowd } from '../people'
import { Umbrella, plainUmbrella } from '../umbrella'
import { DAYLIGHT, NOISE, sky } from './where'
import { alike, bodyOf, BODIES, look, shares, THING, type Look } from './cast'
import { things } from './things'
import { belongings, distant, fewer, many, measured, painted, shadows } from './folk'
import { ease } from '../engine'
import { between, kept, MOMENTS, parts, perform, PHONE, POSTS, raise, RISE, sudden, whole, type Act, type Post, type Sudden } from './acts'
import { answers, stir, type News } from './stir'
import { bumps, recoil, shove } from '../bump'
import { turnTo } from '../moves'
import { pace, Spell } from '../breath'
import { graft, web, type Over, type Web } from './pavement'
import type { Ways } from './big/plan'
import { BERTH } from './flow'
import { among, aside, APART, blocks, pass, WIDE, type Body, type View } from '../aside'

/** Everybody else in the streets. The passengers from the train again, but walking: each body's steps are written
 * down once, bone by bone, as a picture, and the graphics card then moves as many of them as there are, each with a
 * pace, a phase and clothes of its own. Where they go is a net of straight lines laid over whatever can be walked on. */

const FRAMES = 64, FAR = 175
/** after the walk come the walk under an umbrella, with a telephone and with a cup (these two with half as many moments), and then everything else they do. In half the digits, so that it takes no more room than those two did */
const HALF = FRAMES / 2, PART = parts(FRAMES * 3), ROWS = FRAMES * 3 + MOMENTS
/** how near one has to be to see what they carry, in metres, and how far they bow their heads over a telephone, in hundredths */
const BAG = 34, NOD = 40
/** a colour no cloth has: this one is a telephone */
const SCREEN = new THREE.Color(-1, 0, 0)
const AT = { a: 0, b: 0, k: 0 }
const CLOTH = ['#15171c', '#1c2436', '#15171c', '#8a1f24', '#1f4d46', '#20242c', '#c79a2e', '#5b6b80', '#3d2350', '#b9bfc6'].map((c) => new THREE.Color(c))

export interface Town { /** more places to stand than POSTS */ posts?: readonly Post[]; free(x: number, z: number): boolean; road(x: number, z: number): boolean; level(x: number, z: number): number }
interface Row { meshes: THREE.InstancedMesh[]; step: THREE.InstancedBufferAttribute; dye: THREE.InstancedBufferAttribute; legs: THREE.InstancedBufferAttribute; face: THREE.InstancedBufferAttribute; live: THREE.InstancedBufferAttribute; n: number }
const BAGS = ['#17181b', '#1d2536', '#5a4632', '#8d8f92', '#b7aa8e', '#33402f', '#6d1f22', '#2c4a63', '#17181b'].map((c) => new THREE.Color(c))
/** the full body, the one across the street, the one further off, and what they carry */
interface Kind { held: THREE.Matrix4[]; stride: number; slow: number; run: number; rows: [Row, Row, Row, Row] }
interface Stroller { kind: number; x: number; z: number; y: number; heading: number; pace: number; phase: number; own: Look; blink: number; eye: number; aim: number; to: number; from: number; side: number; shy: number; clear: number; tall: number; trip?: Trip; scare: number; flee: number; file: string; woman: boolean; turn: number; gone: boolean
  /** how they move, metres a second */ u: number; v: number
  /** who they are out with; one of the two leads and the other keeps beside them, unless they have lost each other */ pal?: Stroller; more?: Stroller; led: boolean; lost: boolean
  /** the head: how far it is turned, where to, and for how long */ look: number; eyes: number; hold: number
  /** round whoever is in the way: how fast to the left, how much of their speed is left, and how far from somebody too close */ veer: number; keep: number; px: number; pz: number
  /** what they are doing instead of walking, how far through it they are, and how fast they go about it */ act?: Act; t: number; rate: number
  /** out of what they did before and into this: that moment, and how much of the way is behind them */ was: number; mix: number; row: number
  /** their place in a scene, and whether they have left it */ post?: Post; off: boolean
  /** standing about: seconds left, and facing where */ rest: number; face: number
  /** a walk of their own, and in what way; late for the ferry: corner after corner, and seconds until the next time */ gait?: 'slow' | 'run'; way?: number[]; i: number; grey: boolean; bold: number
  /** walked into by him: seconds since, on which side, and the way they are pushed */ hit: number; hitSide: number; hx: number; hz: number
  /** how far along they have got, and for how long they have got no further */ on: number; held: number
  /** something they do all of a sudden: seconds since it began, and how long it takes; small steps as they turn, 0 to 1 */ s: number; len: number; foot: number
  /** at the kerb until the light changes: over which crossing, on which spot, facing where */ wait?: { path: [number, number][]; x: number; z: number; face: number }
  /** how far what is in the right hand is held up, 0 to 1 */ hand: number
  /** time that has gone by without them, while nobody saw them */ late: number }

/** One pair of steps of this body, as a picture: a row for each moment, three dots for each bone. */
function* steps(p: Person, pace: number) {
  let rig: THREE.SkinnedMesh | null = null
  p.root.traverse((o) => { if (!rig && o instanceof THREE.SkinnedMesh) rig = o })
  const mesh = rig as unknown as THREE.SkinnedMesh, sk = mesh.skeleton, n = sk.bones.length, neck = sk.bones.find((b) => b.name === 'Bip01_Head')!, N = new THREE.Vector3(); let nape = 0; const data = new Uint16Array(n * 3 * ROWS * 4), half = THREE.DataUtils.toHalfFloat, m = p.move
  // written down twice: once with the arms swinging, once with an umbrella up, and where that is held
  const up = new Umbrella({ value: 1 }, '#fff'), held: THREE.Matrix4[] = [], seat = { phone: new THREE.Matrix4(), cup: new THREE.Matrix4() }, grip = Hand.of(p.body, 1), palm = p.body.getObjectByName('Bip01_R_Hand')!, at = new THREE.Matrix4(); p.root.add(up.root)
  m.face.still = true; m.gaze = new THREE.Vector3(0, 1.1, 5) // eyes on the way ahead, and open
  m.pos.set(0, 0, 0); m.heading = 0; m.speed = pace; p.size = 1; p.root.scale.setScalar(1)
  const spell = new Spell()
  for (let i = 0; i < 90; i++) m.animate(1 / 60)
  let was = m.stride
  for (let i = 0; i < 2000 && m.stride >= was - 0.5; i++) { was = m.stride; m.animate(0.002); if (spell.over) { yield; spell.start() } } // to the start of a pair
  let time = 0, k = 0
  was = m.stride
  const B = new THREE.Matrix4()
  const write = (row: number) => sk.bones.forEach((b, j) => { const e = B.multiplyMatrices(b.matrixWorld, sk.boneInverses[j]).elements, o = (row * n + j) * 12; for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) data[o + r * 4 + c] = half(e[c * 4 + r]) })
  while (k < FRAMES && time < 4) {
    if (spell.over) { yield; spell.start() }
    if (m.stride >= k / FRAMES || m.stride < was - 0.5) {
      p.place(); p.root.updateMatrixWorld(true); nape += N.setFromMatrixPosition(neck.matrixWorld).z / FRAMES
      write(k); const back = kept(p)
      if (!(k & 1)) for (const [what, row] of [['phone', 2 * FRAMES], ['cup', 2 * FRAMES + HALF]] as const) { raise(p, grip, what, at); p.root.updateMatrixWorld(true); write(row + k / 2); if (!k) seat[what].copy(palm.matrixWorld).invert().multiply(at); back() }
      up.hold(p); p.root.updateMatrixWorld(true); write(FRAMES + k); held.push(up.root.matrixWorld.clone())
      k++
      if (m.stride >= k / FRAMES) continue
    }
    was = m.stride; m.animate(0.002); time += 0.002
  }
  up.root.removeFromParent()
  yield
  const { slow, run } = yield* perform(p, PART, (row) => { p.root.updateMatrixWorld(true); write(row) })
  const t = new THREE.DataTexture(data, n * 3, ROWS, THREE.RGBAFormat, THREE.HalfFloatType); t.needsUpdate = true
  return { t, held, seat, nape, slow, run, stride: (pace * time * FRAMES) / (FRAMES - 1) }
}

/** what may be in a hand: an umbrella, or a telephone held up. The colour of each one says which */
function held() {
  const flag = (g: THREE.BufferGeometry, y: number) => { const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, -u.getX(i), y === -3 ? -2.6 - u.getY(i) * 0.39 : y); return g }
  return mergeGeometries([plainUmbrella(), flag(new THREE.BoxGeometry(0.074, 0.152, 0.009), -2), flag(new THREE.PlaneGeometry(0.068, 0.144).rotateY(Math.PI).translate(0, 0, -0.0052), -3)])!
}

/** the two crossings by the end of Nathan Road, by way of the islands in the middle */
const ZEBRA: [number, number][][] = [[[74, -27.5], [74, -6.4], [83.2, -6.4], [83.2, 8.2]], [[134.4, -31.6], [134.4, -12], [124.6, -12], [124.6, 8]]]
/** Where one can walk in one place: corners on open pavement, which of them are joined, and the ways over the road. */
interface Net { nodes: [number, number][]; ways: number[][]; pool: number[]; corners: [number, number][][]; front: boolean
  /** names of the corners that stay the same as the net goes along with him, and the ways over the road from each of them */ keys?: string[]; over?: Map<number, { to: number; o: Over }[]> }
/** `stay`: not over the road but a few steps on the pavement, and `end` is nowhere: they go on where they were going */
interface Trip { path: [number, number][]; i: number; side: number; secs: number; end: number; stay?: boolean; /** over a road out on the map, where only the cars of that road wait */ zebra?: boolean }

export class Strollers {
  /** somebody is on the road, so the cars wait */
  busy = false
  /** the green man shows; undefined where there are no lights */
  green: boolean | undefined
  private slow_ = 1
  /** where a way over the road comes out, as the corner of the net to go on from; -1 for nowhere */
  private beyond(path: [number, number][]) { const [u, v] = path[path.length - 1]; let end = -1, d = 14; this.nodes.forEach(([p, q], i) => { const l = Math.hypot(p - u, q - v); if (l < d && this.ways[i].length) { d = l; end = i } }); return end }
  private straight(w: Stroller, x: number, z: number) { const d = Math.hypot(x - w.x, z - w.z); for (let k = 1; k < d; k++) if (!this.town.free(w.x + ((x - w.x) * k) / d, w.z + ((z - w.z) * k) / d)) return false; return this.town.free(x, z) }
  private idle(w: Stroller) { return !w.trip && w.clear > 0.5 && (!w.led || w.lost) && !w.act && !w.way && !(w.post && !w.off) && w.scare <= 0 }
  /** While the light is red, those who come by and want to cross stop at the kerb, side by side, and look over the road. */
  private gather(dt: number, wet: number) {
    if (this.green !== false || (this.slow_ -= dt) > 0 || this.away) return
    this.slow_ = 0.4 + this.r() * 0.5; const path = this.corners[Math.floor(this.r() * this.corners.length)], [a, b] = path, l = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / l, uz = (b[1] - a[1]) / l, here = this.all.filter((w) => w.wait?.path === path)
    if (here.length > 6) return
    for (let k = 0; k < 5; k++) {
      const side = ((k + here.length) * 0.83 % 1) * 5 - 2.5, back = 0.7 + ((k * 3 + here.length) % 3) * 0.75; let x = a[0] - ux * back + uz * side, z = a[1] - uz * back - ux * side
      for (let q = 0; q < 6 && !this.town.free(x, z); q++) { x -= ux * 0.5; z -= uz * 0.5 }
      if (!this.town.free(x, z) || here.some((o) => Math.hypot(o.wait!.x - x, o.wait!.z - z) < 0.8)) continue
      const w = this.all.filter((q) => this.idle(q) && Math.hypot(q.x - x, q.z - z) < (wet > 0.3 ? 12 : 32) && this.straight(q, x, z)).sort((p, q) => Math.hypot(p.x - x, p.z - z) - Math.hypot(q.x - x, q.z - z))[0]; if (!w) return
      w.wait = { path, x, z, face: Math.atan2(ux, uz) }; w.trip = { path: [[w.x, w.z], [x, z]], i: 1, side: 0, secs: 0, end: -3, stay: true }; return
    }
  }
  /** Whoever waits at the kerb sets out across the road, and a few who are close by with them. */
  cross(most = 7) {
    for (const path of this.corners) {
      const [x, z] = path[0], end = this.beyond(path); if (end < 0) continue
      const wait = this.all.filter((w) => w.wait?.path === path), by = this.all.filter((w) => !w.wait && this.idle(w)).map((w) => ({ w, d: Math.hypot(w.x - x, w.z - z) })).filter((q) => q.d < 14).sort((a, b) => a.d - b.d)
      let n = 0
      for (const w of wait) { const near = Math.hypot(w.x - w.wait!.x, w.z - w.wait!.z) < 4, side = (w.x - x) * (path[1][1] - z) - (w.z - z) * (path[1][0] - x); w.wait = undefined; if (!near || w.scare > 0) continue; w.rest = 0; this.begin(w); w.trip = { path: [[w.x, w.z], ...path], i: 1, side: THREE.MathUtils.clamp(side / (Math.hypot(path[1][0] - x, path[1][1] - z) || 1), -2.2, 2.2), secs: 0, end }; n++ }
      for (const { w } of by) if (n < most && this.straight(w, x, z)) { w.trip = { path: [[w.x, w.z], ...path], i: 1, side: ((n * 0.618) % 1) * 4.4 - 2.2, secs: 0, end }; n++ }
    }
  }
  root = new THREE.Group()
  /** told of materials that came later than the rest */
  onMats: ((m: THREE.MeshStandardMaterial[]) => void) | null = null
  mats: THREE.MeshStandardMaterial[] = []
  private kinds: Kind[] = []
  private all: Stroller[] = []
  private home!: Net
  private net: Net = { nodes: [], ways: [], pool: [], corners: [], front: true }
  private get nodes() { return this.net.nodes }
  private get ways() { return this.net.ways }
  private get pool() { return this.net.pool }
  private get corners() { return this.net.corners }
  /** Get to know the pavements of another place. Nothing changes yet. */
  learn(box: [number, number, number, number], zebra: [number, number][][], rest: () => Promise<unknown>) { return this.map(box, zebra, false, rest) }
  /** They are all out there from now on, whatever they were doing; without a place, at the harbour front again. */
  move(to: Net | null) {
    const n = this.net = to ?? this.home; if (!n.pool.length) return
    for (const w of this.all) {
      w.trip = w.wait = undefined; w.act = undefined; w.rest = w.scare = w.u = w.v = 0; w.off = true; w.clear = 0; w.lost = false; w.gone = true; if (w.way) { w.rest = 4; if (!n.front) { w.x = 1e5; w.z = 1e5 } continue }
      w.from = n.pool[Math.floor(this.r() * n.pool.length)]; w.to = n.ways[w.from][0]; [w.x, w.z] = n.nodes[w.from]; w.y = this.town.level(w.x, w.z)
    }
    this.busy = false; this.last.set(1e6, 0, 0)
  }
  /** Out along the streets round this spot, `r` metres each way; inside `box` (x0, x1, z0, z1) the harbour front's own corners stay. */
  roam(ways: Ways, x: number, z: number, r: number, box: readonly [number, number, number, number], may: (o: Over, a: readonly [number, number], b: readonly [number, number]) => boolean) {
    const n = graft(web(ways, x, z, r, this.town.free), this.home, box, this.town.free); this.follow(n, (o) => may(o, n.nodes[o.a], n.nodes[o.b]), ([u, v]) => Math.hypot(u - x, v - z) < 130)
  }
  /** The pavements round the spot where he is now. Whoever is between two corners that both nets know walks on as if nothing had happened; the others come in
   * again out of sight. `may`: is the road free to cross there just now? */
  follow(web: Web, may: (o: Over) => boolean, near: (p: [number, number]) => boolean = () => true) {
    const at = new Map(web.keys.map((k, i) => [k, i])), old = this.net.keys, pool: number[] = [], over = new Map<number, { to: number; o: Over }[]>();
    web.ways.forEach((w, i) => { if (w.length && near(web.nodes[i])) pool.push(i) }); if (!pool.length) return // they come in where he is, not at the other end of the web; and where there is no pavement at all, all stays as it was
    this.may = may
    for (const o of web.over) for (const [a, b] of [[o.a, o.b], [o.b, o.a]]) { const l = over.get(a) ?? []; l.push({ to: b, o }); over.set(a, l) }
    const same = (i: number) => (i < 0 ? -1 : at.get(old?.[i] ?? `own:${i}`) ?? -1)
    this.net = { nodes: web.nodes, ways: web.ways, pool, corners: this.home.corners, front: true, keys: web.keys, over }
    for (const w of this.all) {
      const from = same(w.from), to = same(w.to), end = w.trip && !w.trip.stay ? same(w.trip.end) : 0
      if (w.way) { const way = w.way.map(same); if (way.every((k) => k >= 0)) w.way = way; else { w.way = undefined; w.gait = undefined } }
      if (from >= 0 && to >= 0 && end >= 0 && web.ways[to].length) { w.from = from; w.to = to; if (w.trip && !w.trip.stay) w.trip.end = end; continue }
      if (w.post && !w.off) { w.from = w.to = pool[0]; continue }
      w.trip = w.wait = undefined; w.from = pool[Math.floor(this.r() * pool.length)]; w.to = web.ways[w.from][0]; w.gone = true; w.clear = Math.min(w.clear, 0.02)
    }
  }
  private may: (o: Over) => boolean = () => false
  /** is a car on the next step of somebody who walks over the road, or about to be? */
  wary: ((x: number, z: number, ux: number, uz: number) => boolean) | null = null
  /** those on the road just now, for the traffic to wait for */
  onRoad: { x: number; z: number; r: number }[] = []
  /** somebody has just jumped out of the way of his taxi; whoever says what they think of that takes it */
  yell: Stroller | null = null
  private was = new THREE.Vector3()
  /** those near enough for him to hear, to be asked for something to say */
  close(x: number, z: number) { return this.all.filter((w) => w.clear > 0.9 && Math.abs(w.x - x) < 3 && Math.abs(w.z - z) < 3).map((w) => ({ who: w, pos: w, woman: w.woman })) }
  height(w: { x: number; z: number }) { return this.all.includes(w as Stroller) ? (w as Stroller).y : null }
  private town: Town
  private shadow: THREE.InstancedMesh
  private cast: ReturnType<typeof shadows>
  private seed = 5
  private brollies: THREE.InstancedMesh
  /** Those who only stand at the railing are pictures from further off, and one of these bodies from close by. `real`: how near that is, for the pictures */
  private rail: { x: number; y: number; z: number; kind: number; own: Look; n: number; /** how far the head is turned, and bowed */ look: number; bow: number }[] = []
  real = { value: 0 }
  stand(at: { x: number; y: number; z: number }[]) {
    this.rail = at.map((q, n) => { const kind = this.grown[(n * 5 + (n >> 3)) % this.grown.length]; return { ...q, kind, own: look(BODIES[kind], kind * 1000 + 700 + n), n, look: 0, bow: 0 } })
  }
  private get grown() { return [...BODIES.keys()].filter((i) => this.kinds[i] && BODIES[i].age !== 'child') }
  /** nobody walks through a flood */
  away = false

  /** a little at a time, so that the picture goes on moving meanwhile. The bodies that came with the train are here already; the rest is fetched once the city stands, and not at all on a phone */
  static async make(crowd: Crowd, town: Town, count: number, box: [number, number, number, number], rest: () => Promise<unknown>, small: boolean) {
    const s = new Strollers(town, count), here = crowd.people.map((p) => bodyOf(p.file)).filter((i) => i >= 0), order = small ? here : [...here, ...BODIES.keys()].filter((i, k, l) => l.indexOf(i) === k), share = shares(order.map((i) => BODIES[i]), count), body = async (k: number) => { const i = order[k]; s.kinds[i] = await s.kind(crowd.people.find((p) => p.file === BODIES[i].file)?.twin(0) ?? await new Person().load(BODIES[i].file, 1.6, BODIES[i].woman), Math.ceil(share[k] * 1.4) + 6, rest); await rest() }
    const first = here.length; for (let k = 0; k < first; k++) await body(k)
    s.home = s.net = await s.map(box, ZEBRA, true, rest); s.fill(order.slice(0, first), share, 0)
    s.crowdIn = async () => { for (let k = first; k < order.length; k++) { const from = s.mats.length; await body(k); s.fill([order[k]], share.slice(k), 1); s.onMats?.(s.mats.slice(from)) } s.stand(s.rail) }
    return s
  }
  /** Everybody else, once the city is on show. */
  crowdIn: () => Promise<void> = async () => {}
  private constructor(town: Town, count: number) {
    this.town = town
    this.shadow = new THREE.InstancedMesh(new THREE.PlaneGeometry(1.1, 1.1).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8,
      vertexShader: 'varying vec2 p; void main() { p = position.xz; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4( position, 1.0 ); }', fragmentShader: 'varying vec2 p; void main() { gl_FragColor = vec4( 0.0, 0.0, 0.0, 0.62 * exp( -dot( p, p ) / 0.055 ) * smoothstep( 0.55, 0.35, length( p ) ) ); }' }), Math.max(1, count))
    this.shadow.frustumCulled = false; this.shadow.renderOrder = 2; this.root.add(this.shadow); this.cast = shadows(Math.max(1, count) + 24); this.root.add(this.cast.mesh)
    this.brollies = new THREE.InstancedMesh(held(), new THREE.ShaderMaterial({ uniforms: { ...sky }, side: THREE.DoubleSide,
      vertexShader: 'varying vec3 w, n, c; varying vec2 q; void main() { c = instanceColor; q = uv; bool phone = uv.y < -1.5; vec4 p = modelMatrix * instanceMatrix * vec4( phone == ( c.r < 0.0 ) ? position : vec3( 0.0 ), 1.0 ); w = p.xyz; n = mat3( modelMatrix ) * mat3( instanceMatrix ) * normal; gl_Position = projectionMatrix * viewMatrix * p; }',
      fragmentShader: `varying vec3 w, n, c; varying vec2 q; ${NOISE} ${DAYLIGHT} void main() { vec3 N = normalize( n ), E = normalize( cameraPosition - w );
        if ( q.y < -2.5 ) { vec2 s = fract( -q ); gl_FragColor = vec4( air( mix( vec3( 0.10, 0.12, 0.20 ), vec3( 0.62, 0.50, 0.58 ), smoothstep( 0.25, 0.7, s.y ) ) * 1.1, w ), 1.0 ); return; }
        if ( q.y < -1.5 ) { gl_FragColor = vec4( air( vec3( 0.02 ) * light( w, N ), w ), 1.0 ); return; }
        if ( q.y < -0.5 ) { gl_FragColor = vec4( air( vec3( 0.16 ) * light( w, N ), w ), 1.0 ); return; }
        bool under = !gl_FrontFacing; vec3 up_ = N.y < 0.0 ? -N : N, a = c * ( 0.86 + 0.14 * smoothstep( 0.02, 0.06, abs( fract( q.x + 0.5 ) - 0.5 ) * q.y ) ); vec3 l = light( w, up_ ), r = reflect( -E, up_ );
        vec3 o = under ? a * ( l * 0.42 + lamps( w, vec3( 0.0, -1.0, 0.0 ) ) * 0.5 ) : a * l + ( heaven( vec3( r.x, abs( r.y ), r.z ) ) + lamps( w + r * 3.0, vec3( 0.0, 1.0, 0.0 ) ) * 0.5 ) * ( 0.05 + 0.5 * pow( 1.0 - max( dot( up_, E ), 0.0 ), 4.0 ) );
        gl_FragColor = vec4( air( o, w ), 1.0 ); }` }), count + 24)
    this.brollies.setColorAt(0, new THREE.Color()); this.brollies.frustumCulled = false; this.brollies.count = 0; this.root.add(this.brollies)
  }
  /** So many of each of these bodies, set down in the streets. */
  private fill(kinds: number[], share: number[], later: number) {
    const room = this.ways.map((w, i) => (w.length ? i : -1)).filter((i) => i >= 0); if (!room.length) return
    const count = share.reduce((a, b) => a + b, 0), small = this.shadow.instanceMatrix.count < 60, start = this.all.length
    kinds.forEach((kind, k) => {
      const b = BODIES[kind], posts = [...POSTS.slice(0, small ? 3 : undefined), ...(small ? [] : this.town.posts ?? [])].filter((p) => p.kind === kind); let runs = kind === 9 && !small
      for (let i = 0; i < share[k]; i++) {
        // of a few places, the one furthest from the next one like them
        let from = room[0], far = -1
        for (let q = 0; q < 6; q++) { const n = room[Math.floor(this.r() * room.length)], [x, z] = this.nodes[n]; let d = 1e9; for (const o of this.all) if (o.kind === kind) d = Math.min(d, Math.hypot(o.x - x, o.z - z)); if (d > far) { far = d; from = n } }
        const to = this.ways[from][Math.floor(this.r() * this.ways[from].length)], t = this.r(), a = this.nodes[from], c = this.nodes[to], own = look(b, kind * 1000 + i), old = b.age === 'old'
        const w: Stroller = { kind, x: a[0] + (c[0] - a[0]) * t, z: a[1] + (c[1] - a[1]) * t, y: 0, heading: Math.atan2(c[0] - a[0], c[1] - a[1]), pace: old ? 0.8 + this.r() * 0.25 : b.age === 'young' ? 1.15 + this.r() * 0.42 : 1.08 + this.r() * 0.36, phase: this.r(), own, blink: this.r() * 4, eye: 0, aim: 0, to, from, side: 0.35 + this.r() * 0.5, shy: 0, clear: 1, tall: own.tall, scare: 0, flee: 0, file: 'p', woman: b.woman, turn: 0, gone: false, u: 0, v: 0, led: false, lost: false, look: 0, eyes: 0, hold: this.r() * 4, veer: 0, keep: 1, px: 0, pz: 0, t: this.r(), rate: 0.8 + this.r() * 0.4, was: 0, mix: 1, row: 0, off: false, rest: 0, face: 0, i: 0, grey: b.hair !== 'dark', bold: this.r(), hit: 99, hitSide: 1, hx: 0, hz: 0, on: 0, held: 0, s: 0, len: 0, foot: 0, hand: 0, late: 0 }
        if (later) { w.clear = 0; w.gone = true } // they come in where nobody looks
        this.all.push(w); const post = posts.shift(); if (post) { w.post = post; w.off = true; w.rate = 0.85 + this.r() * 0.3 }
        if (old) w.gait = 'slow'
        if (runs && !post) { runs = false; const way = this.route([-62, 160], [-210, 110]); if (way.length > 6) { w.way = way; w.gait = 'run'; w.pace = 2.5; w.rest = 6; w.clear = 0; w.gone = true } }
        w.y = this.town.level(w.x, w.z)
      }
    })
    void count; this.pairs(start)
  }
  /** About half of them are out with somebody, some in threes, and no child alone. */
  private pairs(start: number) {
    const free = (w: Stroller) => !w.post && !w.way && !w.pal, child = (w: Stroller) => BODIES[w.kind].age === 'child', two = (a: Stroller, b: Stroller, side: number) => { a.pal ??= b; b.pal = a; b.led = true; b.pace = a.pace; b.side = Math.abs(b.side) * side; this.join(b) }
    const all = this.all.filter(free); let n = 0
    for (const b of this.all.slice(start)) {
      if (!free(b) || (!child(b) && (n++ % 5 < 2))) continue
      const a = all.find((q) => q !== b && free(q) && !child(q) && q.kind !== b.kind && (child(b) || (BODIES[q.kind].age === 'old') === (BODIES[b.kind].age === 'old'))); if (!a) continue
      two(a, b, 1); if (child(b)) { a.pace = b.pace = 1.05; continue }
      if (n % 4 === 0) { const c = all.find((q) => free(q) && !child(q) && q.kind !== a.kind && q.kind !== b.kind && BODIES[q.kind].age === BODIES[a.kind].age); if (c) { two(a, c, -1); a.more = c } }
    }
  }
  private corner([x, z]: readonly [number, number]) { let best = -1, d = 1e9; this.nodes.forEach(([a, b], i) => { const l = Math.hypot(a - x, b - z); if (l < d && this.ways[i].length) { d = l; best = i } }); return best }
  /** From one place to another, corner by corner, as directly as the net allows. */
  private route(from: [number, number], to: [number, number]) {
    const a = this.corner(from), b = this.corner(to), cost = new Map([[a, 0]]), back = new Map<number, number>(), open = new Set([a])
    while (open.size) {
      let n = -1, low = 1e9; for (const q of open) { const c = cost.get(q)! + Math.hypot(this.nodes[q][0] - this.nodes[b][0], this.nodes[q][1] - this.nodes[b][1]); if (c < low) { low = c; n = q } }
      if (n === b) { const way = [b]; while (way[0] !== a) way.unshift(back.get(way[0])!); return way }
      open.delete(n)
      for (const q of this.ways[n]) { const c = cost.get(n)! + Math.hypot(this.nodes[n][0] - this.nodes[q][0], this.nodes[n][1] - this.nodes[q][1]); if (c < (cost.get(q) ?? 1e9)) { cost.set(q, c); back.set(q, n); open.add(q) } }
    }
    return []
  }
  /** something out over the water that everybody stops for, such as fireworks or a wave that stands there */
  sight: { x: number; z: number } | null = null
  private since = 0
  private clock = 0
  private begin(w: Stroller, act?: Act, t = this.r()) { if (w.act === act) return; w.was = w.row; w.mix = 0; w.act = act; w.t = t }
  private at_once(w: Stroller, act: Sudden, times: number) { if (w.act === act) w.act = undefined; this.begin(w, act); w.s = 0; w.len = whole(act, times); w.rest = Math.max(w.rest, w.len + 0.5) }
  /** He has pressed this one: they stop for him, and once he is there and has waved, they answer. */
  hold(w: { x: number; z: number }, him: { x: number; z: number }) { stir.meet(w, him, 'stop', 6) }
  answer(w: { x: number; z: number }, him: { x: number; z: number }) { const role = answers((w as Stroller).bold); stir.meet(w, him, role, role === 'wave' ? 2.9 : 2.6) }
  /** Free to be told something: not in the road, not running, not part of a class. */
  private open(w: Stroller, wet: number) {
    if (w.gone || w.trip || w.way || w.scare > 0 || w.hit < 3 || w.clear < 0.5) return 0
    if (w.post && !w.off) return w.post.act === 'taichi' || w.post.act === 'pose' ? 0 : 1
    return wet > 0.25 || w.act === 'photo' ? 1 : 2
  }
  /** Something has reached them: they stop, turn round, and do what they do about it. */
  private hears(w: Stroller, n: News, him: THREE.Vector3 | null, wet: number) {
    if (n.now < n.at) return
    const own = n.kind === 'met' || n.kind === 'asked'; if (own && him) { n.x = him.x; n.z = him.z }
    if (n.step === 0) {
      if (w.scare > 0 || w.gone || w.way || (w.trip && !w.trip.stay) || (!own && w.hit < 2)) { stir.drop(w); return }
      n.step = 1
      if (n.kind === 'met') { const busy = w.post && !w.off && w.post.act !== 'stand' && w.post.act !== 'talk'; if (busy) n.role = 'look'; else if (this.r() < 0.5) stir.word = { who: w, from: w, woman: w.woman } }
      if (n.kind === 'crash' && n.role !== 'look' && !this.yell) this.yell = w
      if (wet > 0.25 || !this.town.free(w.x, w.z)) n.role = 'look' // nobody lets go of an umbrella for it, or stops off the kerb
      if (n.role === 'look') return
      if (n.role === 'near') { const t = this.closer(w, n); if (t) { w.trip = t; w.rest = 0; this.begin(w) } else n.role = 'stop' }
      if (!w.trip) { w.rest = Math.max(0.6, n.end - n.now); if (n.role === 'flinch') this.at_once(w, 'flinch', 0.25); else if (!w.act || w.act === 'photo') this.begin(w, 'stand') }
      const p = w.pal; if (p && !w.lost && !p.lost && !p.trip) { p.rest = Math.max(p.rest, w.rest); p.face = Math.atan2(n.x - p.x, n.z - p.z); if (!p.act) this.begin(p, 'stand') }
    }
    if (n.role === 'look' || w.trip) return
    w.face = Math.atan2(n.x - w.x, n.z - w.z)
    if (n.step === 1 && n.now > n.at + 0.35 && Math.abs(turnTo(w.heading, w.face)) < 0.5) {
      n.step = 2
      if (n.role === 'photo') { this.begin(w, 'photo'); w.rest = Math.max(w.rest, 2.6) }
      else if (n.role === 'wave' || n.role === 'hail') this.at_once(w, n.role, n.kind === 'asked' || w.bold > 0.5 ? 3 : 2)
      else if (n.role === 'point') this.at_once(w, 'point', 1 + this.r() * 0.7); else if (n.role === 'gasp') this.at_once(w, 'gasp', 1.2 + this.r()); else if (n.role === 'nod') this.at_once(w, 'nod', 0.06)
    }
  }
  /** Now and then somebody asks somebody else the way: over to them, a question, an arm that points, and a nod for it. */
  private ask: { a: Stroller; b: Stroller; n: number; t: number; dir: number } | null = null
  private next = 14
  private asks(dt: number, him: THREE.Vector3 | null, wet: number) {
    const q = this.ask
    if (!q) {
      if ((this.next -= dt) > 0 || !him) return
      this.next = 1; if (stir.live || this.sight || this.away || wet > 0.02) return
      const by = (this.street as Stroller[]).filter((w) => { const d = Math.hypot(w.x - him.x, w.z - him.z); return d > 5 && d < 24 && !w.pal && !w.act && !w.post && this.open(w, wet) === 2 && this.town.free(w.x, w.z) })
      for (const a of by) for (const b of by) {
        const d = Math.hypot(a.x - b.x, a.z - b.z); if (a === b || a.kind === b.kind || d < 1.9 || d > 4.6) continue
        const trip = this.steps(a, b, d - 1.05); if (!trip) continue
        a.trip = trip; b.rest = 3; this.begin(b, 'stand'); this.ask = { a, b, n: 0, t: 0, dir: this.r() < 0.5 ? 1 : -1 }; return
      }
      return
    }
    const { a, b } = q, to = Math.atan2(b.x - a.x, b.z - a.z), back = to + Math.PI, over = (w: Stroller) => w.scare > 0 || w.gone || w.hit < 2 || (stir.of(w)?.step ?? 0) > 0
    if (over(a) || over(b) || (!q.n && q.t > 7)) { this.ask = null; this.next = 30; return }
    q.t += dt; const then = (secs: number) => { if (q.t < secs) return false; q.t = 0; q.n++; return true }
    if (!q.n) { b.rest = 1; b.face = back; if (a.trip && a.trip.end === -1) return; q.n = 1; q.t = 0; this.begin(a, 'talk') }
    a.rest = b.rest = 1; a.face = to; b.face = back
    if (q.n === 1) { if (then(2.6)) { this.begin(a, 'stand'); this.at_once(b, 'point', 1.7) } }
    else if (q.n === 2) { b.face = back + q.dir * 0.95; a.face = to - q.dir * 0.75; if (then(2.7)) this.begin(b, 'talk') }
    else if (q.n === 3) { if (then(1.9)) { this.begin(b, 'stand'); this.at_once(a, 'nod', 0.08) } }
    else if (then(1.1)) { a.rest = 0.1; b.rest = 0.5; this.ask = null; this.next = 32 + this.r() * 30 }
  }
  /** A few steps towards it, if there is pavement all the way, and there and then back again. */
  private closer(w: Stroller, n: News): Trip | null {
    const far = Math.min(3.2, Math.hypot(n.x - w.x, n.z - w.z) - 6); return far < 1.2 || n.now > 4 ? null : this.steps(w, n, far)
  }
  private steps(w: Stroller, n: { x: number; z: number }, far: number): Trip | null {
    const d = Math.hypot(n.x - w.x, n.z - w.z), x = (n.x - w.x) / d, z = (n.z - w.z) / d; let y = w.y
    for (let k = 0.4; k < far + 0.6; k += 0.4) { const a = w.x + x * k, b = w.z + z * k, h = this.town.level(a, b); if (!this.town.free(a, b) || !this.town.free(a + z * 0.4, b - x * 0.4) || !this.town.free(a - z * 0.4, b + x * 0.4) || Math.abs(h - y) > 0.25) return null; y = h }
    return { path: [[w.x, w.z], [w.x + x * far, w.z + z * far]], i: 1, side: 0, secs: 0, end: -1, stay: true }
  }
  /** Whoever has stopped, or has a place of their own. Returns whether they stay where they are. */
  private stays(w: Stroller, dt: number, wet: number, seen: (x: number, y: number, z: number) => boolean) {
    const p = this.net.front ? w.post : undefined
    if (p) {
      if (w.off) { // back to it when nobody sees how
        if (wet > 0.02 || this.away || seen(w.x, w.y, w.z)) return false
        const y = this.town.level(p.x, p.z); if (seen(p.x, y, p.z) && !this.fresh) return false
        w.x = p.x; w.z = p.z; w.y = y; w.heading = p.face; w.off = w.gone = false; w.clear = 1; w.mix = 1; w.act = undefined; this.begin(w, p.act); w.mix = 1; w.trip = undefined
      }
      if (wet > 0.08 + w.bold * 0.2 || w.scare > 0) { w.off = true; this.begin(w); w.from = w.to = this.corner([w.x, w.z]); return false }
      const n = stir.live ? stir.of(w) : undefined
      if (n && n.step > 0 && n.role !== 'look') return true // somebody has greeted them
      if (!p.set && w.act !== p.act) this.begin(w, p.act)
      if (p.set) { const mates = this.set(p.set); let n = 0, own = 0; for (const o of mates) if (!o.off) { if (o === w) own = n; n++ } this.begin(w, Math.floor(this.clock / 6.5) % Math.max(1, n) === own ? 'talk' : 'stand') }
      w.x += (p.x - w.x) * Math.min(1, dt); w.z += (p.z - w.z) * Math.min(1, dt); w.face = p.face
      return true
    }
    if (w.way && !this.net.front) return true
    if (w.way) { // runs, is gone, and some time later runs again
      if (w.gone) { if (w.clear > 0.03 || (w.rest -= dt) > 0 || wet > 0.3) return true; const [x, z] = this.nodes[w.way[0]]; if (seen(x, this.town.level(x, z), z)) return true; w.x = x; w.z = z; w.y = this.town.level(x, z); w.i = 1; w.from = w.way[0]; w.to = w.way[1]; w.heading = Math.atan2(this.nodes[w.to][0] - x, this.nodes[w.to][1] - z); w.gone = false; w.rest = 0 }
      return false
    }
    const s = this.sight
    if (s && !(stir.live && stir.of(w)?.step) && w.bold > 0.12 && this.since > w.bold * 2.4 && wet < 0.2 && !w.trip && w.scare <= 0) { w.rest = 0.6 + w.bold * 2.5; w.face = Math.atan2(s.x - w.x, s.z - w.z) + (w.bold - 0.5) * 0.3; if (!w.act) this.begin(w, w.bold > 0.62 ? 'photo' : 'stand') }
    if (w.wait && !w.trip && (w.rest <= 0 || w.act !== 'stand')) w.wait = undefined
    if (w.rest <= 0) return false
    w.rest -= dt
    if (w.rest > 0 && w.scare <= 0 && wet < 0.3) return true
    w.rest = 0; this.begin(w); return false
  }
  private sets = new Map<unknown, Stroller[]>()
  /** Everybody who has a place in the same circle. */
  private set(id: unknown) { let l = this.sets.get(id); if (!l) this.sets.set(id, l = this.all.filter((o) => o.post?.set === id)); return l }
  /** Nobody walks through him, or through his taxi; and whoever he walks into on foot notices. */
  private press(w: Stroller, him: THREE.Vector3, wide: number, walk: boolean, wet: number) {
    const hx = w.x - him.x, hz = w.z - him.z; if (hx > wide || hx < -wide || hz > wide || hz < -wide || Math.abs(him.y - w.y) >= 3) return
    const l = Math.hypot(hx, hz) || 1; if (l >= wide) return
    if (walk && w.clear > 0.5 && !w.gone && w.scare <= 0 && bumps.touch(w, him, this.view.vx, this.view.vz)) {
      w.hit = 0; w.hx = hx / l; w.hz = hz / l; w.hitSide = -hx * Math.cos(w.heading) + hz * Math.sin(w.heading) >= 0 ? 1 : -1
      if (!w.post && !w.way && !w.trip && wet < 0.25) { const t = Math.atan2(-hx, -hz) - w.heading; w.rest = 1.7 + this.r() * 0.8; w.face = w.heading + THREE.MathUtils.clamp(Math.atan2(Math.sin(t), Math.cos(t)), -0.9, 0.9); this.begin(w, 'stand') }
      bumps.word = { from: w, woman: w.woman, file: w.file }
    }
    w.x += (hx / l) * (wide - l); w.z += (hz / l) * (wide - l)
  }
  private dash(w: Stroller, a: number, v: number) {
    const x = w.x + Math.sin(a) * v, z = w.z + Math.cos(a) * v; if (!this.town.free(x, z) || Math.abs(this.town.level(x, z) - w.y) > 0.6) return false
    w.x = x; w.z = z; w.flee = a; return true
  }
  /** Is this place in the picture, and near enough to matter? */
  private readonly seen = (x: number, y: number, z: number) => { const e = this.last; this.ball.center.set(x, y + 0.9, z); return this.fr.intersectsSphere(this.ball) && Math.hypot(x - e.x, z - e.z) < 120 }
  /** To the side of whoever they are out with, if there is ground there. */
  private join(b: Stroller) {
    const a = b.pal!, s = b.side > 0.6 ? 1 : -1
    for (const k of [s, -s]) { const x = a.x + Math.cos(a.heading) * k * 0.7, z = a.z - Math.sin(a.heading) * k * 0.7; if (!this.town.free(x, z) || Math.abs(this.town.level(x, z) - a.y) > 0.4 && a.y) continue; b.x = x; b.z = z; b.side = Math.abs(b.side) * k; break }
    b.y = a.y; b.heading = a.heading; b.clear = a.clear; b.gone = b.lost = false; b.trip = undefined; b.shy = b.turn = 0; b.from = a.from; b.to = a.to
  }
  private r() { return (this.seed = (this.seed * 16807) % 2147483647) / 2147483647 }

  private async kind(p: Person, most: number, rest: () => Promise<unknown>): Promise<Kind> {
    p.measure(); const pace = 1.3, work = steps(p, pace); let part = work.next(); while (!part.done) { await rest(); part = work.next() }
    const { t, held, seat, nape, stride, slow, run } = part.value, it = measured(p, t, nape, BODIES[bodyOf(p.file)].cloth, seat); await rest()
    const paint = painted(it); await rest(); const { mid, far } = await fewer(it, paint); await rest()
    const own = () => new THREE.InstancedBufferAttribute(new Float32Array(most * 4), 4), row = (): Row => ({ meshes: [], step: own(), dye: own(), legs: own(), face: own(), live: own(), n: 0 }), rows: Kind['rows'] = [row(), row(), row(), row()]
    const add = (r: Row, g: THREE.BufferGeometry, m: THREE.Material, bag = false) => {
      g.setAttribute('aStep', r.step); g.setAttribute('aFace', r.face); g.setAttribute('aLive', r.live); if (bag) g.setAttribute('aThing', r.dye); else { g.setAttribute('aDye', r.dye); g.setAttribute('aLegs', r.legs) }
      const im = new THREE.InstancedMesh(g, m, most); im.frustumCulled = false; im.count = 0; im.visible = false; r.meshes.push(im); this.root.add(im)
    }
    for (const o of it.all) {
      const src = o.material as THREE.MeshStandardMaterial, m = src.clone() as THREE.MeshStandardMaterial, before = src.onBeforeCompile
      m.userData = src.userData; m.userData.base = { value: it.rig.base }
      m.onBeforeCompile = (s, r) => { before.call(src, s, r); many(s, it.rig) }
      m.customProgramCacheKey = () => 'stroll'; this.mats.push(m)
      for (const [r, index] of [[rows[0], o.geometry.index!], [rows[1], new THREE.BufferAttribute(mid.get(o)!, 1)]] as const) { const g = new THREE.BufferGeometry(); for (const [n, a] of Object.entries(o.geometry.attributes)) g.setAttribute(n, a as THREE.BufferAttribute); g.setIndex(index); add(r, g, m) }
    }
    const f = distant(it.rig), b = belongings(it.rig); this.mats.push(f, b); add(rows[2], far, f); add(rows[3], things(it.frame), b, true)
    return { held, stride, slow, run, rows }
  }

  /** Corners a few metres apart on open pavement, joined wherever the way between two is clear. */
  private async map([x0, x1, z0, z1]: [number, number, number, number], zebra: [number, number][][], front: boolean, rest: () => Promise<unknown>): Promise<Net> {
    const nodes: [number, number][] = [], pool: number[] = []
    let from = performance.now(); const pause = async () => { if (performance.now() - from > (pace.haste ? 12 : 4)) { await rest(); from = performance.now() } }
    const { free, level } = this.town, S = 7, at = new Map<string, number>()
    const room = (x: number, z: number, by = 0.6) => { if (!free(x, z) || level(x, z) < 2.6) return false; for (let a = 0; a < 6.28; a += 0.785) if (!free(x + Math.cos(a) * by, z + Math.sin(a) * by)) return false; return true }
    for (let i = 0; x0 + i * S < x1; i++) { await pause(); for (let j = 0; z0 + j * S < z1; j++) for (let k = 0; k < 12; k++) {
      const x = x0 + (i + this.r()) * S, z = z0 + (j + this.r()) * S
      if (room(x, z)) { at.set(`${i},${j}`, nodes.length); nodes.push([x, z]); break }
    } }
    const clear = ([ax, az]: [number, number], [bx, bz]: [number, number]) => {
      const l = Math.hypot(bx - ax, bz - az), n = Math.ceil(l / 0.5); let was = level(ax, az)
      for (let q = 1; q <= n; q++) { const x = ax + ((bx - ax) * q) / n, z = az + ((bz - az) * q) / n, y = level(x, z); if (Math.abs(y - was) > 0.3 || !room(x, z, 0.3)) return false; was = y }
      return true
    }
    const ways: number[][] = nodes.map(() => [])
    for (const [key, a] of at) { await pause(); const [i, j] = key.split(',').map(Number); for (const [u, v] of [[1, 0], [0, 1], [1, 1], [1, -1], [2, 0], [0, 2]]) { const b = at.get(`${i + u},${j + v}`); if (b !== undefined && clear(nodes[a], nodes[b])) { ways[a].push(b); ways[b].push(a) } } }
    // small islands of pavement are left empty: whoever stood there would only go to and fro
    const seen = new Uint8Array(nodes.length)
    for (let i = 0; i < seen.length; i++) { if (seen[i]) continue; const isle = [i]; seen[i] = 1; for (let q = 0; q < isle.length; q++) for (const b of ways[isle[q]]) if (!seen[b]) { seen[b] = 1; isle.push(b) } if (isle.length < 7) for (const q of isle) ways[q] = [] }
    // most of them are on the pavements along the streets, by the shops
    nodes.forEach(([x, z], i) => { if (!ways[i].length) return; let by = false; for (let a = 0; a < 6.28 && !by; a += 0.785) by = this.town.road(x + Math.cos(a) * 6, z + Math.sin(a) * 6); for (let k = by ? 5 : 1; k--;) pool.push(i) })
    return { nodes, ways, pool, corners: zebra.flatMap((line) => [line, [...line].reverse()]), front }
  }
  get size() { return [this.nodes.length, this.ways.filter((w) => w.length).length, this.all.length] }

  private again(w: Stroller, eye: THREE.Vector3, fr: THREE.Frustum, ball: THREE.Sphere, him: THREE.Vector3 | null) {
    for (let i = 0; i < 24; i++) {
      const n = this.pool[Math.floor(this.r() * this.pool.length)]; if (n === undefined) return
      const [x, z] = this.nodes[n], d = Math.hypot(x - eye.x, z - eye.z); if (d > 76 || d < 7 || (d > 45 && this.r() < 0.55)) continue
      if (him && Math.hypot(x - him.x, z - him.z) < 6.5) continue
      if (this.all.some((o) => { const u = Math.abs(o.x - x), v = Math.abs(o.z - z); return (u < 2.2 && v < 2.2) || (i < 16 && o !== w && o.kind === w.kind && u < 16 && v < 16) })) continue
      const y = this.town.level(x, z); if (Math.abs(y - eye.y) > 60) continue
      ball.center.set(x, y + 0.9, z); const seen = fr.intersectsSphere(ball); if (seen && d < 38 && !this.fresh) continue
      w.from = n; w.to = this.ways[n][Math.floor(this.r() * this.ways[n].length)]; const [bx, bz] = this.nodes[w.to]
      w.x = x; w.z = z; w.y = y; w.heading = Math.atan2(bx - x, bz - z); w.clear = this.fresh ? 1 : 0; w.shy = w.turn = 0; w.gone = false; w.trip = undefined; this.dress(w, n)
      for (const b of [w.pal, w.more]) if (b?.led && (!b.lost || b.clear < 0.03 || !fr.intersectsSphere(ball.set(this.p.set(b.x, b.y + 0.9, b.z), ball.radius)))) { this.join(b); this.dress(b, n + 5) }
      return
    }
  }
  /** he has just been put somewhere else, so the street there is full from the first moment */
  private fresh = true
  private last = new THREE.Vector3(1e6, 0, 0)

  private M = new THREE.Matrix4()
  private q = new THREE.Quaternion()
  private p = new THREE.Vector3()
  private s = new THREE.Vector3()
  private fr = new THREE.Frustum()
  private ball = new THREE.Sphere(new THREE.Vector3(), 1.3)
  private view: View = { cx: 0, cz: 0, hx: 0, hz: 0, vx: 0, vz: 0 }
  private way = { x: 0, z: 0, side: 0 }
  private turns = 0
  private odd = 0
  /** People who are not of this crowd, but should not be met twice either. */
  guests: { kind: number; own: Look; x: number; z: number }[] = []
  /** Other clothes: of three, whichever is least like what the same body has on near by. */
  private dress(w: Stroller, n: number) {
    let best = w.own, least = 9
    for (let k = 0; k < 3 && least > 0.35; k++) { const own = look(BODIES[w.kind], (n * 31 + k * 977 + this.turns) % 100003); let much = 0; for (const o of this.all) if (o !== w && o.kind === w.kind && Math.abs(o.x - w.x) < 40 && Math.abs(o.z - w.z) < 40) much = Math.max(much, alike(o.own, own)); for (const o of this.guests) if (o.kind === w.kind && Math.abs(o.x - w.x) < 40 && Math.abs(o.z - w.z) < 40) much = Math.max(much, alike(o.own, own)); if (much < least) { least = much; best = own } }
    w.own = best; w.tall = best.tall
  }
  /** Two in the same clothes are coming towards each other: while nobody looks, one of them changes. One is looked at each time. */
  private change(eye: THREE.Vector3, fr: THREE.Frustum, ball: THREE.Sphere) {
    const w = this.all[this.turns = (this.turns + 1) % Math.max(1, this.all.length)]
    if (!w || Math.hypot(w.x - eye.x, w.z - eye.z) < 12) return
    ball.center.set(w.x, w.y + 0.9, w.z); if (!fr.intersectsSphere(ball) && this.all.some((o) => o !== w && o.kind === w.kind && Math.abs(o.x - w.x) < 40 && Math.abs(o.z - w.z) < 40 && alike(o.own, w.own) > 0.8)) this.dress(w, this.turns)
  }
  /** those near enough to be seen getting in each other's way, and the people with a round of their own */
  private about: Body[] = []
  private street: Body[] = []
  private drift = { left: 0, keep: 1 }
  /** Whoever comes up to them is looked in the eye now and then: how far the eyes have to go for it, beyond the head. */
  private eyeing(w: Stroller, eye: THREE.Vector3, d: number) {
    if (d > 6 || (this.clock * 0.13 + w.bold * 5) % 1 > 0.42) return null
    const t = turnTo(w.heading + w.look, Math.atan2(eye.x - w.x, eye.z - w.z)); return Math.abs(t) < 0.75 ? THREE.MathUtils.clamp(t, -0.5, 0.5) : null
  }
  /** What somebody has with them, moved the way they are. */
  private bag(k: Kind, at: THREE.Matrix4, pose: typeof AT, look: number, has: number, own: Look, sex: number, clear: number) {
    const row = k.rows[3], i = row.n; if (i >= row.step.count) return
    row.n++; const c = BAGS[Math.floor(own.seed * 997) % BAGS.length]; for (const m of row.meshes) m.setMatrixAt(i, at)
    row.step.setXYZW(i, pose.a, pose.b, pose.k, look); row.dye.setXYZW(i, has, c.r, c.g, c.b); row.face.setXYZW(i, own.seed, own.build, own.skin, sex); row.live.setXYZW(i, clear, 0, 0, 0)
  }
  /** What somebody has their eyes on, as a turn of the head: whoever they are talking to, him as he comes by, or this and that. */
  private glance(w: Stroller, dt: number, him: THREE.Vector3 | null, n: News | undefined) {
    if (w.hit < 2.3 && him) { const t = Math.atan2(him.x - w.x, him.z - w.z) - w.heading - w.hitSide * 0.45 * shove(w.hit); w.look += (THREE.MathUtils.clamp(Math.atan2(Math.sin(t), Math.cos(t)), -1.1, 1.1) - w.look) * (1 - Math.exp(-dt * 9)); return }
    if (n && n.now > n.at && w.act !== 'photo') { // first at whoever turned round, then where they are looking
      const at = n.from && n.now < n.at + 0.45 ? n.from : n, t = Math.atan2(at.x - w.x, at.z - w.z) - w.heading; w.look += (THREE.MathUtils.clamp(Math.atan2(Math.sin(t), Math.cos(t)), -1.15, 1.15) - w.look) * (1 - Math.exp(-dt * 7)); return
    }
    if (w.act && w.act !== 'stand') { w.look += (0 - w.look) * (1 - Math.exp(-dt * 5)); return }
    if (w.post?.set && !w.off) { // listening: eyes on whoever has the word
      const q = this.set(w.post.set).find((o) => o.act === 'talk'); if (q && q !== w) { const t = Math.atan2(q.x - w.x, q.z - w.z) - w.heading; w.look += (THREE.MathUtils.clamp(Math.atan2(Math.sin(t), Math.cos(t)), -1, 1) - w.look) * (1 - Math.exp(-dt * 4)) }
      return
    }
    const pal = w.pal && !w.lost && !w.pal.lost ? w.pal : null
    if ((w.hold -= dt) < 0) {
      const k = this.r()
      if (pal && w.eyes !== 9 && k < 0.75) { w.eyes = 9; w.hold = 1.6 + this.r() * 3.4 }
      else if (him && w.eyes !== 8 && k < 0.6 && Math.hypot(him.x - w.x, him.z - w.z) < 4.5) { w.eyes = 8; w.hold = 0.9 + this.r() * 0.6 }
      else { w.eyes = k < 0.45 ? 0 : (this.r() - 0.5) * 1.5; w.hold = 1.2 + this.r() * (w.eyes ? 1.8 : 4) }
    }
    const at = w.eyes === 9 ? pal : w.eyes === 8 ? him : null
    let to = w.eyes > 7 ? 0 : w.eyes
    if (at) { const t = Math.atan2(at.x - w.x, at.z - w.z) - w.heading, u = Math.atan2(Math.sin(t), Math.cos(t)); to = Math.abs(u) < 2.1 ? THREE.MathUtils.clamp(u * 0.8, -1.05, 1.05) : 0 }
    w.aim = to - w.look; w.look += (to - w.look) * (1 - Math.exp(-dt * 5))
  }
  step(tick: number, cam: THREE.PerspectiveCamera, him: THREE.Vector3 | null, wide = 0.6) {
    const { M, q, p, s, fr, ball } = this, up = THREE.Object3D.DEFAULT_UP
    fr.setFromProjectionMatrix(M.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse))
    this.fresh = this.last.distanceTo(cam.position) > 30; this.last.copy(cam.position)
    const most = this.all.length * [1, 0.75, 0.5, 0.3][ease.level] // fewer of them where the graphics card is slow
    const full = [7, 5, 4, 3][ease.level], half = [24, 18, 13, 10][ease.level], wet = sky.uRain.value; for (const k of this.kinds) if (k) for (const q of k.rows) q.n = 0
    let shadows = 0, casts = 0, dry = 0, who = 0; this.busy = false; this.onRoad.length = 0
    // which way his taxi is going, and how fast
    let sp = 0, vx = 0, vz = 0
    if (him && wide > 1 && tick > 0) { vx = him.x - this.was.x; vz = him.z - this.was.z; const l = Math.hypot(vx, vz); sp = l < 4 ? l / tick : 0; if (l > 0) { vx /= l; vz /= l } }
    // the space between the lens and him, for people to keep out of. Behind a wheel there is no such thing
    const eye = cam.position, view = this.view, way = this.way, walk = !!him && wide < 1 && Math.hypot(him.x - eye.x, him.z - eye.z) < 6
    if (walk) {
      const vx = tick > 0 ? (him.x - this.was.x) / tick : 0, vz = tick > 0 ? (him.z - this.was.z) / tick : 0, k = Math.hypot(vx, vz) < 6 ? Math.min(1, tick * 6) : 0
      view.cx = eye.x; view.cz = eye.z; view.hx = him.x; view.hz = him.z; view.vx += (vx - view.vx) * k; view.vz += (vz - view.vz) * k
    }
    this.change(eye, fr, ball)
    if (him) this.was.copy(him)
    this.clock += tick; this.since = this.sight ? this.since + tick : 0
    const about = this.about; about.length = 0; this.odd = (this.odd + 1) & 3; const often = tick > 0.022 ? 1 : 3 // everybody looks round them fifteen times a second or so
    const x0 = eye.x - 45, x1 = eye.x + 45, z0 = eye.z - 45, z1 = eye.z + 45
    const street = this.street; street.length = 0
    if (!this.away) for (const w of this.all) if (w.clear > 0.3 && w.x > x0 && w.x < x1 && w.z > z0 && w.z < z1) { about.push(w); street.push(w) }
    among.street = street
    if (stir.asking) for (const w of street as Stroller[]) { const pal = w.pal && !w.lost && !w.pal.lost ? w.pal : undefined; stir.hear({ body: w, x: w.x, z: w.z, bold: w.bold, open: this.open(w, wet), pal }) }
    for (const q of among.people) about.push(q)
    if (tick > 0) { this.asks(tick, him, wet); this.gather(tick, wet) }
    for (const w of this.all) {
      // most have one with them, and put it up when it gets serious; each at a different moment
      const mine = (who++ * 0.618) % 1, away = Math.hypot(w.x - eye.x, w.z - eye.z)
      ball.center.set(w.x, w.y + 0.9, w.z); let seen = fr.intersectsSphere(ball)
      // whoever is behind his back or round the corner takes four steps at once, every fourth time
      if (!seen && away > 25 && w.scare <= 0 && !this.fresh && tick > 0 && w.late < 0.2 && ((who + this.turns) & 3)) { w.late += tick; continue }
      const dt = tick + w.late; w.late = 0
      const up_ = mine < 0.78 ? THREE.MathUtils.smoothstep(wet, 0.12 + mine * 0.7, 0.3 + mine * 0.7) : 0
      const k = this.kinds[w.kind]
      if (!w.way && !(w.post && !w.off)) { // the crowd stays where it is seen: whoever is far behind turns up again somewhere ahead
        const d = away
        if (w.led && !w.lost) { if (w.gone && w.clear < 0.03) w.lost = true } // whoever is out with somebody goes where they go
        else if (d > 78) { if (d > 125 || !seen) this.again(w, cam.position, fr, ball, him) }
        else if (w.gone && w.clear < 0.03) this.again(w, cam.position, fr, ball, him) // left out of the picture: next seen somewhere else
      }
      if (w.hit < 2.4) { w.hit += dt; const by = -recoil(w.hit) * 0.85 * dt; if (by > 0) { const x = w.x + w.hx * by, z = w.z + w.hz * by; if (this.town.free(x, z) && Math.abs(this.town.level(x, z) - w.y) < 0.4) { w.x = x; w.z = z } } }
      const news = stir.live ? stir.of(w) : undefined; if (news && dt > 0) this.hears(w, news, him, wet)
      const stays = dt > 0 ? this.stays(w, dt, wet, this.seen) : !!w.act
      const trip = w.trip, road = trip && !trip.stay, b = trip ? trip.path[trip.i] : this.nodes[w.to], a = trip ? trip.path[trip.i - 1] : this.nodes[w.from]
      if (trip && trip.i > 1 && trip.secs < 32) { if (trip.zebra) this.onRoad.push({ x: w.x, z: w.z, r: BERTH }); else this.busy = true }
      if (stays) { // the last step is a short one, and they turn on the spot on small ones
        if (w.u || w.v) { const f = Math.exp(-dt * 7), x = w.x + w.u * dt, z = w.z + w.v * dt; if (!w.post && this.town.free(x, z)) { w.x = x; w.z = z } w.u *= f; w.v *= f; if (Math.abs(w.u) + Math.abs(w.v) < 0.05) w.u = w.v = 0 }
        const turn = turnTo(w.heading, w.face), by = THREE.MathUtils.clamp(turn * 4, -2.4, 2.4); if (w.act) w.heading += Math.abs(turn) < 0.01 ? 0 : by * dt
        w.foot += ((Math.abs(turn) > 0.22 ? 1 : 0) - w.foot) * Math.min(1, dt * 7); if (w.foot > 0.02) w.phase = (w.phase + dt * 1.05) % 1
        if (him && !w.gone) this.press(w, him, wide, walk, wet)
      } else if (dt > 0) {
        w.foot = 0; const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1, ux = dx / l, uz = dz / l, on = (w.x - a[0]) * ux + (w.z - a[1]) * uz
        if (sp > 2.5) {
          const rx = w.x - him!.x, rz = w.z - him!.z, far = rx * vx + rz * vz, by = rx * vz - rz * vx
          if (far > -1 && far < 2.5 + sp * 1.1 && Math.abs(by) < 2.7 && w.clear > 0.5) { if (w.scare <= 0) { const s = by < 0 ? -1 : 1; w.flee = Math.atan2(vz * s, -vx * s); this.yell = w } w.scare = 0.75 }
        }
        if (w.scare > 0) { // out of the way, whichever side is nearer, as long as there is ground to run on
          w.scare -= dt; w.heading += THREE.MathUtils.clamp(turnTo(w.heading, w.flee), -11 * dt, 11 * dt)
          const v = 4.4 * dt; w.phase = (w.phase + (v * 0.72) / (k.stride * w.tall)) % 1
          void (this.dash(w, w.flee, v) || this.dash(w, w.flee + 0.8, v) || this.dash(w, w.flee - 0.8, v) || this.dash(w, w.flee + Math.PI, v))
        } else {
        // along the line, a little to its left, and round him if he is in the way
        let shy = 0
        if (him) { const hx = him.x - w.x, hz = him.z - w.z, near = Math.hypot(hx, hz), ahead = hx * ux + hz * uz; if (!walk && near < 4 && ahead > -0.4) shy = (hx * uz - hz * ux > 0 ? -1 : 1) * 1.7 * (1 - near / 4) }
        w.shy += (shy - w.shy) * Math.min(1, dt * 4)
        const off = (trip ? trip.side : Math.min(Math.abs(w.side), 0.5)) + w.shy, t = Math.min(l, on + 1.6), gx = a[0] + ux * t + uz * off, gz = a[1] + uz * t - ux * off
        let want = Math.atan2(gx - w.x, gz - w.z), go = road ? Math.max(w.pace, 1.4) + 0.5 : w.pace, dodge = false, mind = false
        if (trip?.zebra && this.wary?.(w.x, w.z, ux, uz)) go = 0
        const pal = w.pal && !w.lost && !w.pal.lost ? w.pal : null
        if (pal && w.led) { // beside the other one, or behind where there is no room for two
          const s = Math.sin(pal.heading), c = Math.cos(pal.heading), k = Math.sign(w.side) * (up_ > 0.02 ? 1.05 : 0.72); let px = pal.x + c * k, pz = pal.z - s * k
          if (!pal.trip && (!this.town.free(px, pz) || Math.abs(this.town.level(px, pz) - pal.y) > 0.4)) { px = pal.x - s * 0.95; pz = pal.z - c * 0.95 }
          const ex = px - w.x, ez = pz - w.z, mu = pal.u + ex * 1.5, mv = pal.v + ez * 1.5; go = Math.min(2.2, Math.hypot(mu, mv)); if (go > 0.2) want = Math.atan2(mu, mv); else go = 0
          if (Math.hypot(ex, ez) > 9) w.lost = true
        }
        if (news && news.step) go *= news.kind === 'asked' ? 0.4 : 0.72 // with half an eye on the way
        // round everybody else: a step to the side in good time
        if (((who + this.odd) & often) !== 0) { /* not this time */ } else if (w.px = w.pz = w.veer = 0, w.keep = 1, w.clear > 0.3 && w.x > x0 && w.x < x1 && w.z > z0 && w.z < z1) {
          const o = this.drift, fx = Math.sin(want), fz = Math.cos(want); o.left = 0; o.keep = 1
          for (let i = 0; i < about.length; i++) {
            const q = about[i], dx = w.x - q.x; if (dx > 5 || dx < -5) continue
            const dz = w.z - q.z; if (dz > 5 || dz < -5 || q === w) continue
            const d = Math.hypot(dx, dz); if (d < 0.56 && d > 0.001) { w.px += (dx / d) * (0.56 - d); w.pz += (dz / d) * (0.56 - d) }
            if (q !== pal && go > 0) pass(w.x, w.z, fx, fz, go, q, o, up_ > 0.02 ? 1 : APART)
          }
          w.veer = o.left; w.keep = o.keep
          if (o.left) { const to = want + Math.atan2(o.left, Math.max(0.5, go)); if (!road && !this.town.free(w.x + Math.sin(to) * 0.7, w.z + Math.cos(to) * 0.7)) { w.veer = 0; w.keep = Math.min(o.keep, 0.5) } }
        }
        if (w.veer) { want += Math.atan2(w.veer, Math.max(0.5, go)); mind = true }
        go *= w.keep
        if (walk && Math.abs(w.x - him.x) < 15 && Math.abs(w.z - him.z) < 15 && Math.abs(w.y - him.y) < 3) {
          way.side = w.turn
          for (const by of [WIDE, 1.1]) {
            if (!aside(w.x, w.z, Math.sin(want) * go, Math.cos(want) * go, view, way, by)) break
            const l = Math.hypot(way.x, way.z) || 1; if (!this.town.free(w.x + (way.x / l) * 0.6, w.z + (way.z / l) * 0.6)) { way.side = 0; continue }
            want = Math.atan2(way.x, way.z); go = l; dodge = true; break
          }
          w.turn = way.side
        }
        const turn = turnTo(w.heading, want), quick = dodge ? 4.5 : mind || pal ? 3.4 : 2.4; w.heading += THREE.MathUtils.clamp(turn, -quick * dt, quick * dt)
        let v = go * (0.45 + 0.55 * Math.max(0, Math.cos(turn))) * dt
        const nx = w.x + Math.sin(w.heading) * v, nz = w.z + Math.cos(w.heading) * v
        if ((dodge || trip?.stay) && !(this.town.free(nx, nz) && Math.abs(this.town.level(nx, nz) - w.y) < 0.6)) v = 0; else { w.x = nx; w.z = nz } // not through a wall for it
        w.phase = (w.phase + v / ((w.gait && up_ <= 0.02 ? k[w.gait] : k.stride) * w.tall)) % 1
        w.u = Math.sin(w.heading) * v / dt; w.v = Math.cos(w.heading) * v / dt
        if (w.px || w.pz) { const e = Math.min(1, dt * 8), ax = w.x + w.px * e, az = w.z + w.pz * e; if (this.town.free(ax, az)) { w.x = ax; w.z = az } } // too close already: a little apart
        }
        if (him) this.press(w, him, wide, walk, wet)
        // the ground under somebody far away is looked up one time in four
        const near = Math.abs(w.x - eye.x) < 40 && Math.abs(w.z - eye.z) < 40
        if (near || ((who + this.turns) & 3) === 0) w.y += (this.town.level(w.x, w.z) - w.y) * Math.min(1, dt * (near ? 12 : 40))
        if (trip) {
          trip.secs += dt; if (trip.stay) { // there, a while to look, and back again
            if (trip.end === -3) { if (on > l - 0.3 || trip.secs > 24 || !w.wait) { w.trip = undefined; if (w.wait && on > l - 1) { w.rest = 36; w.face = w.wait.face; this.begin(w, 'stand') } else w.wait = undefined } }
            else if (on > l - (trip.end < -1 ? 0.5 : 0.25) || trip.secs > 5) { w.trip = trip.end < -1 ? undefined : { path: [[w.x, w.z], trip.path[0]], i: 1, side: 0, secs: 0, end: -2, stay: true }; if (w.trip) { w.rest = 2.2 + this.r() * 1.4; w.face = Math.atan2(b[0] - a[0], b[1] - a[1]); this.begin(w, 'stand') } }
          } else if (on > l - 0.9 || trip.secs > 60) { trip.i++; if (trip.i >= trip.path.length || trip.secs > 60) { w.trip = undefined; w.from = w.to = trip.end } }
        } else if (w.led && !w.lost && w.pal) { w.from = w.pal.from; w.to = w.pal.to
        } else if (w.way) { if (on > l - 1.3) { w.from = w.to; w.i++; if (w.i < w.way.length) w.to = w.way[w.i]; else { w.gone = true; w.rest = 14 + this.r() * 30 } }
        } else if (on < w.on + 0.4 && on > w.on - 3 && (w.held += dt) > 5 && w.from !== w.to) { const q = w.from; w.from = w.to; w.to = q; w.held = 0; w.on = -99 // he stands in their way and stays there: back, then
        } else if (on > l - 1.3) { // on to the next corner, sooner straight ahead than back
          // now and then somebody stops for a look at the water, or a picture of it
          if (!w.pal && away < 60 && wet < 0.05 && this.r() < 0.09) { w.rest = 4 + this.r() * 7; w.face = b[1] > 140 ? (this.r() - 0.5) * 0.8 : w.heading + (this.r() - 0.5) * 1.6; this.begin(w, b[1] > 140 && this.r() < 0.4 ? 'photo' : 'stand') }
          const over = w.led || w.from === w.to ? undefined : this.net.over?.get(w.to), c = over && this.r() < 0.4 ? over[Math.floor(this.r() * over.length)] : undefined
          if (c && c.to !== w.from && this.may(c.o)) { w.trip = { path: [[w.x, w.z], this.nodes[w.to], this.nodes[c.to]], i: 1, side: (this.r() - 0.5) * 2.4, secs: 0, end: c.to, zebra: true }; w.on = -99; w.held = 0 } else {
            const from = w.to, all = this.ways[from]; let best = w.from, most = -9
            for (const c of all) { const m = this.nodes[c], cx = m[0] - b[0], cz = m[1] - b[1], score = (cx * ux + cz * uz) / (Math.hypot(cx, cz) || 1) + this.r() * 1.3 - (c === w.from ? 1.5 : 0); if (score > most) { most = score; best = c } }
            w.from = from; w.to = best; w.on = -99; w.held = 0
          }
        } else if (on >= w.on + 0.4 || on <= w.on - 3) { w.on = on; w.held = 0 }
      }
      const d = Math.hypot(w.x - cam.position.x, w.z - cam.position.z, (w.y + 1.4 - cam.position.y) * 1.0)
      ball.center.set(w.x, w.y + 0.9, w.z); seen = fr.intersectsSphere(ball)
      // in the way after all: out of it at once, and for good
      if (w.post && !w.off) w.gone = d < 1.1 || (walk && d < 7 && blocks(w.x, w.z, view, w.gone)) // only for as long as they are in the way
      else if (seen && !w.gone && (d < 1.1 || (walk && d < 7 && blocks(w.x, w.z, view)))) w.gone = true
      const to = this.away || w.gone || d > FAR || who > most ? 0 : 1; w.clear += THREE.MathUtils.clamp(to - w.clear, -dt * 10, dt * (d < 30 ? 10 : 4))
      if (w.clear < 0.03 || !seen) continue
      const row = k.rows[d < full ? 0 : d < half ? 1 : 2], i = row.n++, own = w.own, free = up_ <= 0.02 && !w.gait && (!w.act || w.act === 'stand'), sips = free && (own.things & THING.cup) > 0
      M.compose(p.set(w.x, w.y, w.z), q.setFromAxisAngle(up, w.hit < 1 ? w.heading + w.hitSide * 0.45 * shove(w.hit) : w.heading), s.setScalar(w.tall)); for (const m of row.meshes) m.setMatrixAt(i, M)
      if (dt > 0 && d < 60) this.glance(w, dt, walk ? him : null, news)
      const f = Math.floor(w.phase * FRAMES) % FRAMES, pose = AT; pose.a = pose.b = f + (up_ > 0.02 ? FRAMES : 0); pose.k = 0
      // the telephone comes up for a while and goes down again; not on the road, and not while there is something to see
      const reads = free && (own.things & THING.phone) > 0 && !(w.trip && !w.trip.stay) && w.scare <= 0 && w.hit > 2.3 && !news && (this.clock * 0.023 + w.bold * 7) % 1 < 0.62
      w.hand = sips ? 1 : Math.max(0, Math.min(1, w.hand + (reads ? dt * 1.5 : -dt * 1.8))); const lift = w.hand * w.hand * (3 - 2 * w.hand), what = own.things & THING.cup ? 'cup' : 'read'
      if (free && !w.act && lift > 0) { const from = FRAMES * 2 + (what === 'cup' ? HALF : 0), g = (w.phase * HALF) % HALF, i = Math.floor(g); pose.b = from + i; pose.k = lift; if (lift >= 1) { pose.a = pose.b; pose.b = from + ((i + 1) % HALF); pose.k = g - i } }
      if (w.act) { const part = PART[w.act]; if (w.act === 'taichi') w.t = this.clock / part.secs - (w.post?.late ?? 0); else w.t = (w.t + (dt * w.rate) / (part.secs * 2)) % 1
        if (part.up) { const act = w.act as Sudden; w.s += dt; sudden(part, RISE[act], w.s, w.len - w.s, pose); if (w.s >= w.len) this.begin(w, 'stand') } else between(part, w.t, pose)
        if (free && lift > 0) { if (lift >= 1) between(PART[what], w.t, pose); else { pose.b = PART[what].at + 1; pose.k = lift } }
        else if (w.foot > 0.02 && w.act === 'stand') { pose.b = PART.slow.at + Math.floor(w.phase * PART.slow.n) % PART.slow.n; pose.k = 0.5 * w.foot } }
      else if (w.gait && up_ <= 0.02) between(PART[w.gait], w.phase, pose)
      if (w.mix < 1) { w.mix = Math.min(1, w.mix + dt / 0.4); if (pose.k < 0.5) pose.b = pose.a; pose.a = w.was; pose.k = w.mix * w.mix * (3 - 2 * w.mix) }
      if (w.mix > 0.6) w.row = w.foot > 0.02 || pose.k < 0.5 ? pose.a : pose.b
      if (w.act === 'photo' && w.mix > 0.4 && w.clear > 0.5 && d < 60) { this.brollies.setMatrixAt(dry, M.multiply(PHONE)); this.brollies.setColorAt(dry++, SCREEN) }
      if (up_ > 0.02 && w.clear > 0.5 && !w.act && !BODIES[w.kind].age.startsWith('c')) { this.brollies.setMatrixAt(dry, M.multiply(k.held[f]).scale(s.set(0.12 + 0.88 * up_, 1, 0.12 + 0.88 * up_))); this.brollies.setColorAt(dry++, CLOTH[Math.floor(mine * 97) % CLOTH.length]) }
      // the lids come down every few seconds, the eyes are quicker than the head, and the mouth goes while they speak
      if (d < 14) { if ((w.blink -= dt) < -0.16) w.blink = 1.6 + this.r() * 4; const n = this.eyeing(w, eye, d) ?? THREE.MathUtils.clamp(w.aim * 0.6, -0.42, 0.42); w.eye += (n - w.eye) * Math.min(1, dt * 18) }
      const word = w.act === 'talk' || w.eyes === 9 && w.pal && !w.lost && (this.clock * 0.21 + w.bold) % 1 < 0.5 ? Math.max(0, Math.sin(this.clock * 17 + w.bold * 40) * 0.5 + Math.sin(this.clock * 11.3 + w.bold * 9) * 0.45 + 0.25) : 0
      const sex = w.woman ? -1 : 1
      const down = free && what === 'read' ? lift : 0, look = w.look * (1 - 0.85 * down) + 4 * Math.round(down * NOD), lids = Math.max(down * 0.4, w.blink < 0 ? Math.sin((-w.blink / 0.16) * Math.PI) : 0)
      row.step.setXYZW(i, pose.a, pose.b, pose.k, look); row.dye.setXYZW(i, own.top[0], own.top[1], own.top[2], own.hair); row.legs.setXYZW(i, own.legs[0], own.legs[1], own.legs[2], own.pattern + own.seed); row.face.setXYZW(i, own.seed, own.build, own.skin, sex); row.live.setXYZW(i, w.clear, w.eye * (1 - down), lids, word)
      let has = own.things; if (up_ > 0.02) has &= ~THING.brolly; if (!sips) has &= ~THING.cup; if (!free || lift < 0.02) has &= ~THING.phone; if (w.act === 'taichi' || w.gait === 'run') has &= THING.glasses
      if (has && d < BAG) this.bag(k, M.compose(p.set(w.x, w.y, w.z), q, s.setScalar(w.tall)), pose, look, has, own, sex, Math.min(w.clear, (BAG - d) / 5))
      if (w.clear > 0.5 && d < 70) this.cast.put(casts++, w.x, w.y, w.z, w.tall, w.phase, w.act ? 0 : 1, w.clear, w.heading)
      if (w.clear > 0.9 && d < 90) { p.y += 0.02; this.shadow.setMatrixAt(shadows++, M.compose(p, q.identity(), s.setScalar(1))) }
    }
    const near = this.real.value = this.rail.length && !this.away ? [26, 20, 15, 12][ease.level] : 0
    if (near) for (const w of this.rail) {
      const d = Math.hypot(w.x - eye.x, w.y + 1.4 - eye.y, w.z - eye.z); if (d >= near || d < 0.8) continue
      ball.center.set(w.x, w.y + 0.9, w.z); if (!fr.intersectsSphere(ball)) continue
      const row = this.kinds[w.kind]!.rows[d < full ? 0 : d < half ? 1 : 2], i = row.n, own = w.own, clear = Math.min(1, (near - d) * 0.25), t = this.clock * 0.09 + w.n * 0.618, blink = (this.clock + w.n * 1.7) % (3.1 + (w.n % 4))
      if (i >= row.step.count || casts >= this.cast.most) continue
      row.n++; const shot = w.n % 7 === 3, face = Math.sin(w.n * 7.1) * 0.35, turn = Math.sin(t * 2.3) * 0.7 * Math.sin(t * 0.77 + w.n); const holds = shot ? 'photo' : own.things & THING.phone ? 'read' : own.things & THING.cup ? 'cup' : 'stand'; between(PART[holds], t % 1, AT)
      M.compose(p.set(w.x, w.y, w.z), q.setFromAxisAngle(up, face), s.setScalar(own.tall)); for (const m of row.meshes) m.setMatrixAt(i, M)
      if (shot && clear > 0.5) { this.brollies.setMatrixAt(dry, M.multiply(PHONE)); this.brollies.setColorAt(dry++, SCREEN) }
      // whoever comes and stands by them is looked at for a while, over the telephone too; then the water has them again
      let want = shot ? 0 : holds === 'read' ? 0 : turn, eyes = 0; const by = him && !shot ? Math.hypot(him.x - w.x, him.z - w.z) : 99, meets = by < 4.5 && by > 0.4 && (this.clock * 0.11 + w.n * 0.37) % 1 < 0.55
      if (meets) { const to = turnTo(face, Math.atan2(him!.x - w.x, him!.z - w.z)); if (Math.abs(to) < 2.2) { want = THREE.MathUtils.clamp(to * 0.85, -1.1, 1.1); eyes = THREE.MathUtils.clamp(to - w.look, -0.42, 0.42) } }
      w.look += (want - w.look) * (1 - Math.exp(-tick * 4)); w.bow += ((holds === 'read' && !meets ? 1 : 0) - w.bow) * (1 - Math.exp(-tick * 4))
      const look = w.look + 4 * Math.round(w.bow * NOD); row.step.setXYZW(i, AT.a, AT.b, AT.k, look); row.dye.setXYZW(i, own.top[0], own.top[1], own.top[2], own.hair); row.legs.setXYZW(i, own.legs[0], own.legs[1], own.legs[2], own.pattern + own.seed); row.face.setXYZW(i, own.seed, own.build, own.skin, BODIES[w.kind].woman ? -1 : 1)
      row.live.setXYZW(i, clear, eyes, Math.max(w.bow * 0.4, blink < 0.16 ? Math.sin((blink / 0.16) * Math.PI) : 0), 0); this.cast.put(casts++, w.x, w.y, w.z, own.tall, 0, 0, clear, face)
      const has = own.things & ~(shot ? THING.phone | THING.cup : 0); if (has) this.bag(this.kinds[w.kind]!, M.compose(p.set(w.x, w.y, w.z), q, s.setScalar(own.tall)), AT, look, has, own, 1, clear)
    }
    for (const k of this.kinds) if (k) for (const q of k.rows) { for (const m of q.meshes) { m.count = q.n; m.visible = q.n > 0; m.instanceMatrix.needsUpdate = q.n > 0 } if (q.n) q.step.needsUpdate = q.dye.needsUpdate = q.legs.needsUpdate = q.face.needsUpdate = q.live.needsUpdate = true }
    this.cast.end(casts)
    this.brollies.count = dry; this.brollies.visible = dry > 0; this.brollies.instanceMatrix.needsUpdate = true; if (this.brollies.instanceColor) this.brollies.instanceColor.needsUpdate = true
    this.shadow.count = shadows; this.shadow.visible = shadows > 0; this.shadow.instanceMatrix.needsUpdate = true
  }
}
