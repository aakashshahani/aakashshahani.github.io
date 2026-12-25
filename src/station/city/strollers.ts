import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import type { Crowd, Person } from '../people'
import { Umbrella, plainUmbrella } from '../umbrella'
import { DAYLIGHT, NOISE, sky } from './light'
import { ease } from '../engine'
import { between, MOMENTS, parts, perform, PHONE, POSTS, RISE, sudden, whole, type Act, type Post, type Sudden } from './acts'
import { answers, stir, type News } from './stir'
import { bumps, recoil, shove } from '../bump'
import { turnTo } from '../moves'
import { among, aside, APART, blocks, double, pass, outfit, WEAR, WIDE, type Body, type Dressed, type View } from '../aside'

/** Everybody else in the streets. The passengers from the train again, but walking: each body's steps are written
 * down once, bone by bone, as a picture, and the graphics card then moves as many of them as there are, each with a
 * pace, a phase and clothes of its own. Where they go is a net of straight lines laid over whatever can be walked on. */

const FRAMES = 64, FAR = 175
/** after the walk and the walk under an umbrella comes everything else they do. In half the digits, so that it takes no more room than those two did */
const PART = parts(FRAMES * 2), ROWS = FRAMES * 2 + MOMENTS
/** a colour no cloth has: this one is a telephone */
const SCREEN = new THREE.Color(-1, 0, 0)
const AT = { a: 0, b: 0, k: 0 }
const CLOTH = ['#15171c', '#1c2436', '#15171c', '#8a1f24', '#1f4d46', '#20242c', '#c79a2e', '#5b6b80', '#3d2350', '#b9bfc6'].map((c) => new THREE.Color(c))

export interface Town { free(x: number, z: number): boolean; road(x: number, z: number): boolean; level(x: number, z: number): number }
interface Row { meshes: THREE.InstancedMesh[]; step: THREE.InstancedBufferAttribute; dye: THREE.InstancedBufferAttribute; clear: THREE.InstancedBufferAttribute }
interface Kind extends Row { held: THREE.Matrix4[]; bones: THREE.DataTexture; stride: number; slow: number; run: number; size: number; slim?: Row }
interface Stroller { kind: number; x: number; z: number; y: number; heading: number; pace: number; phase: number; dye: number; to: number; from: number; side: number; shy: number; clear: number; tall: number; trip?: Trip; scare: number; flee: number; file: string; woman: boolean; turn: number; gone: boolean
  /** how they move, metres a second */ u: number; v: number
  /** who they are out with; one of the two leads and the other keeps beside them, unless they have lost each other */ pal?: Stroller; led: boolean; lost: boolean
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
  /** time that has gone by without them, while nobody saw them */ late: number }

/** One pair of steps of this body, as a picture: a row for each moment, three dots for each bone. */
function* steps(p: Person, pace: number) {
  let rig: THREE.SkinnedMesh | null = null
  p.root.traverse((o) => { if (!rig && o instanceof THREE.SkinnedMesh) rig = o })
  const mesh = rig as unknown as THREE.SkinnedMesh, sk = mesh.skeleton, n = sk.bones.length, neck = sk.bones.find((b) => b.name === 'Bip01_Head')!, N = new THREE.Vector3(); let nape = 0; const data = new Uint16Array(n * 3 * ROWS * 4), half = THREE.DataUtils.toHalfFloat, m = p.move
  // written down twice: once with the arms swinging, once with an umbrella up, and where that is held
  const up = new Umbrella({ value: 1 }, '#fff'), held: THREE.Matrix4[] = []; p.root.add(up.root)
  m.face.still = true; m.gaze = new THREE.Vector3(0, 1.1, 5) // eyes on the way ahead, and open
  m.pos.set(0, 0, 0); m.heading = 0; m.speed = pace; p.size = 1; p.root.scale.setScalar(1)
  for (let i = 0; i < 90; i++) m.animate(1 / 60)
  let was = m.stride
  for (let i = 0; i < 2000 && m.stride >= was - 0.5; i++) { was = m.stride; m.animate(0.002) } // to the start of a pair
  let time = 0, k = 0
  was = m.stride
  const B = new THREE.Matrix4()
  const write = (row: number) => sk.bones.forEach((b, j) => { const e = B.multiplyMatrices(b.matrixWorld, sk.boneInverses[j]).elements, o = (row * n + j) * 12; for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) data[o + r * 4 + c] = half(e[c * 4 + r]) })
  while (k < FRAMES && time < 4) {
    if (m.stride >= k / FRAMES || m.stride < was - 0.5) {
      p.place(); p.root.updateMatrixWorld(true); nape += N.setFromMatrixPosition(neck.matrixWorld).z / FRAMES
      write(k); up.hold(p); p.root.updateMatrixWorld(true); write(FRAMES + k); held.push(up.root.matrixWorld.clone())
      k++
      if (m.stride >= k / FRAMES) continue
    }
    was = m.stride; m.animate(0.002); time += 0.002
  }
  up.root.removeFromParent()
  yield
  const { slow, run } = yield* perform(p, PART, (row) => { p.root.updateMatrixWorld(true); write(row) })
  const t = new THREE.DataTexture(data, n * 3, ROWS, THREE.RGBAFormat, THREE.HalfFloatType); t.needsUpdate = true
  return { t, held, nape, slow, run, stride: (pace * time * FRAMES) / (FRAMES - 1) }
}

/** what may be in a hand: an umbrella, or a telephone held up. The colour of each one says which */
function held() {
  const flag = (g: THREE.BufferGeometry, y: number) => { const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, -u.getX(i), y === -3 ? -2.6 - u.getY(i) * 0.39 : y); return g }
  return mergeGeometries([plainUmbrella(), flag(new THREE.BoxGeometry(0.074, 0.152, 0.009), -2), flag(new THREE.PlaneGeometry(0.068, 0.144).rotateY(Math.PI).translate(0, 0, -0.0052), -3)])!
}

const SKIN = `
  attribute vec4 skinIndex, skinWeight, aDye, aStep; attribute float aClear; uniform highp sampler2D uBones; uniform mat4 uBind; uniform float uNape; flat varying vec4 dye; flat varying float clear;
  mat4 bone_( float i, int f ) { int x = int( i + 0.5 ) * 3; vec4 a = texelFetch( uBones, ivec2( x, f ), 0 ), b = texelFetch( uBones, ivec2( x + 1, f ), 0 ), c = texelFetch( uBones, ivec2( x + 2, f ), 0 ); return transpose( mat4( a, b, c, vec4( 0.0, 0.0, 0.0, 1.0 ) ) ); }
  mat4 at_( int f ) { return ( bone_( skinIndex.x, f ) * skinWeight.x + bone_( skinIndex.y, f ) * skinWeight.y + bone_( skinIndex.z, f ) * skinWeight.z + bone_( skinIndex.w, f ) * skinWeight.w ) * uBind; }
  // from one moment to the next, where the two are not the same
  mat4 skin_() { mat4 m = at_( int( aStep.x + 0.5 ) ); if ( aStep.z > 0.0 ) m = m * ( 1.0 - aStep.z ) + at_( int( aStep.y + 0.5 ) ) * aStep.z; return m; }
  // the head turns on its own, and how much of that a point follows is in its blue
  mat2 turn_() { float a = aStep.w * color.b, c = cos( a ), s = sin( a ); return mat2( c, - s, s, c ); }
`

/** the two crossings by the end of Nathan Road, by way of the islands in the middle */
const ZEBRA: [number, number][][] = [[[74, -27.5], [74, -6.4], [83.2, -6.4], [83.2, 8.2]], [[134.4, -31.6], [134.4, -12], [124.6, -12], [124.6, 8]]]
/** `stay`: not over the road but a few steps on the pavement, and `end` is nowhere: they go on where they were going */
interface Trip { path: [number, number][]; i: number; side: number; secs: number; end: number; stay?: boolean }

export class Strollers {
  /** somebody is on the road, so the cars wait */
  busy = false
  /** whoever is close by sets out across the road; a few from each side */
  cross(most = 7) {
    for (const line of ZEBRA) for (const path of [line, [...line].reverse()]) {
      const [x, z] = path[0], [u, v] = path[path.length - 1]; let end = -1, d = 14
      this.nodes.forEach(([p, q], i) => { const l = Math.hypot(p - u, q - v); if (l < d && this.ways[i].length) { d = l; end = i } })
      if (end < 0) continue
      const by = this.all.filter((w) => !w.trip && w.clear > 0.5 && (!w.led || w.lost) && !w.act && !w.way && !(w.post && !w.off)).map((w) => ({ w, d: Math.hypot(w.x - x, w.z - z) })).filter((q) => q.d < 14).sort((a, b) => a.d - b.d)
      let n = 0
      for (const { w, d } of by) {
        if (n >= most) break
        let open = true; for (let k = 1; k < d && open; k++) open = this.town.free(w.x + ((x - w.x) * k) / d, w.z + ((z - w.z) * k) / d)
        if (open) { w.trip = { path: [[w.x, w.z], ...path], i: 1, side: ((n * 0.618) % 1) * 4.4 - 2.2, secs: 0, end }; n++ }
      }
    }
  }
  root = new THREE.Group()
  mats: THREE.MeshStandardMaterial[] = []
  private kinds: Kind[] = []
  private all: Stroller[] = []
  private nodes: [number, number][] = []
  private ways: number[][] = []
  private pool: number[] = []
  private women: boolean[] = []
  /** somebody has just jumped out of the way of his taxi; whoever says what they think of that takes it */
  yell: Stroller | null = null
  private was = new THREE.Vector3()
  /** those near enough for him to hear, to be asked for something to say */
  close(x: number, z: number) { return this.all.filter((w) => w.clear > 0.9 && Math.abs(w.x - x) < 3 && Math.abs(w.z - z) < 3).map((w) => ({ who: w, pos: w, woman: w.woman })) }
  height(w: { x: number; z: number }) { return this.all.includes(w as Stroller) ? (w as Stroller).y : null }
  private town: Town
  private shadow: THREE.InstancedMesh
  private seed = 5
  private brollies: THREE.InstancedMesh
  /** nobody walks through a flood */
  away = false

  /** a little at a time, so that the picture goes on moving meanwhile */
  static async make(crowd: Crowd, town: Town, count: number, box: [number, number, number, number], rest: () => Promise<unknown>) {
    const s = new Strollers(town, count)
    for (let i = 0; i < 8; i++) { s.women.push(crowd.people[i].woman); s.kinds.push(await s.kind(crowd.people[i].twin(0).measure(), Math.ceil(count / 8) + 4, rest)); await rest() }
    await s.net(box, rest); s.fill(count)
    return s
  }
  private constructor(town: Town, count: number) {
    this.town = town
    this.shadow = new THREE.InstancedMesh(new THREE.PlaneGeometry(1.1, 1.1).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8,
      vertexShader: 'varying vec2 p; void main() { p = position.xz; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4( position, 1.0 ); }', fragmentShader: 'varying vec2 p; void main() { gl_FragColor = vec4( 0.0, 0.0, 0.0, 0.62 * exp( -dot( p, p ) / 0.055 ) * smoothstep( 0.55, 0.35, length( p ) ) ); }' }), Math.max(1, count))
    this.shadow.frustumCulled = false; this.shadow.renderOrder = 2; this.root.add(this.shadow)
    this.brollies = new THREE.InstancedMesh(held(), new THREE.ShaderMaterial({ uniforms: { ...sky }, side: THREE.DoubleSide,
      vertexShader: 'varying vec3 w, n, c; varying vec2 q; void main() { c = instanceColor; q = uv; bool phone = uv.y < -1.5; vec4 p = modelMatrix * instanceMatrix * vec4( phone == ( c.r < 0.0 ) ? position : vec3( 0.0 ), 1.0 ); w = p.xyz; n = mat3( modelMatrix ) * mat3( instanceMatrix ) * normal; gl_Position = projectionMatrix * viewMatrix * p; }',
      fragmentShader: `varying vec3 w, n, c; varying vec2 q; ${NOISE} ${DAYLIGHT} void main() { vec3 N = normalize( n ), E = normalize( cameraPosition - w );
        if ( q.y < -2.5 ) { vec2 s = fract( -q ); gl_FragColor = vec4( air( mix( vec3( 0.10, 0.12, 0.20 ), vec3( 0.62, 0.50, 0.58 ), smoothstep( 0.25, 0.7, s.y ) ) * 1.1, w ), 1.0 ); return; }
        if ( q.y < -1.5 ) { gl_FragColor = vec4( air( vec3( 0.02 ) * light( w, N ), w ), 1.0 ); return; }
        if ( q.y < -0.5 ) { gl_FragColor = vec4( air( vec3( 0.16 ) * light( w, N ), w ), 1.0 ); return; }
        bool under = !gl_FrontFacing; vec3 up_ = N.y < 0.0 ? -N : N, a = c * ( 0.86 + 0.14 * smoothstep( 0.02, 0.06, abs( fract( q.x + 0.5 ) - 0.5 ) * q.y ) ); vec3 l = light( w, up_ ), r = reflect( -E, up_ );
        vec3 o = under ? a * ( l * 0.42 + lamps( w, vec3( 0.0, -1.0, 0.0 ) ) * 0.5 ) : a * l + ( heaven( vec3( r.x, abs( r.y ), r.z ) ) + lamps( w + r * 3.0, vec3( 0.0, 1.0, 0.0 ) ) * 0.5 ) * ( 0.05 + 0.5 * pow( 1.0 - max( dot( up_, E ), 0.0 ), 4.0 ) );
        gl_FragColor = vec4( air( o, w ), 1.0 ); }` }), count)
    this.brollies.setColorAt(0, new THREE.Color()); this.brollies.frustumCulled = false; this.brollies.count = 0; this.root.add(this.brollies)
  }
  private fill(count: number) {
    const room = this.ways.map((w, i) => (w.length ? i : -1)).filter((i) => i >= 0)
    // first those who have a place in a scene, somebody late for the ferry and a grey-haired couple; then everybody else, all bodies alike often
    const cast: { kind: number; post?: Post; role?: 'late' | 'old' }[] = room.length ? [...POSTS.slice(0, count < 60 ? 3 : 99).map((p) => ({ kind: p.kind, post: p })), ...(count < 60 ? [] : [{ kind: 7, role: 'late' as const }, { kind: 3, role: 'old' as const }, { kind: 0, role: 'old' as const }])] : [], used = this.kinds.map(() => 0)
    for (let i = 0; i < count && room.length; i++) {
      const kind = cast[i]?.kind ?? used.indexOf(Math.min(...used)); used[kind]++
      // of a few places, the one furthest from the next one like them
      let from = room[0], far = -1
      for (let q = 0; q < 6; q++) { const n = room[Math.floor(this.r() * room.length)], [x, z] = this.nodes[n]; let d = 1e9; for (const o of this.all) if (o.kind === kind) d = Math.min(d, Math.hypot(o.x - x, o.z - z)); if (d > far) { far = d; from = n } }
      const to = this.ways[from][Math.floor(this.r() * this.ways[from].length)], k = this.r(), a = this.nodes[from], b = this.nodes[to]
      this.all.push({ kind, x: a[0] + (b[0] - a[0]) * k, z: a[1] + (b[1] - a[1]) * k, y: 0, heading: Math.atan2(b[0] - a[0], b[1] - a[1]), pace: 1.12 + this.r() * 0.36, phase: this.r(), dye: 0, to, from, side: 0.35 + this.r() * 0.5, shy: 0, clear: 1, tall: 0.95 + this.r() * 0.09, scare: 0, flee: 0, file: 'p', woman: this.women[kind], turn: 0, gone: false, u: 0, v: 0, led: false, lost: false, look: 0, eyes: 0, hold: this.r() * 4, veer: 0, keep: 1, px: 0, pz: 0, t: this.r(), rate: 0.8 + this.r() * 0.4, was: 0, mix: 1, row: 0, off: false, rest: 0, face: 0, i: 0, grey: false, bold: this.r(), hit: 99, hitSide: 1, hx: 0, hz: 0, on: 0, held: 0, s: 0, len: 0, foot: 0, late: 0 })
      const w = this.all[this.all.length - 1]; w.dye = outfit(w, this.all.slice(0, -1), i)
      const c = cast[i]; if (c?.post) { w.post = c.post; w.off = true; w.rate = 0.85 + this.r() * 0.3 }
      if (c?.role === 'old') { w.grey = true; w.gait = 'slow'; w.pace = 0.9 }
      if (c?.role === 'late') { const way = this.route([-62, 160], [-210, 110]); if (way.length > 6) { w.way = way; w.gait = 'run'; w.pace = 2.5; w.rest = 6; w.clear = 0; w.gone = true } }
    }
    // more than a third of them are out with somebody: never with their own double
    for (let i = cast.length ? cast.length - 2 : 0; i + 1 < this.all.length; i += 5) { const a = this.all[i], b = this.all[i + 1]; if (a.post || a.way) continue; a.pal = b; b.pal = a; b.led = true; b.pace = a.pace; this.join(b) }
    for (const s of this.all) s.y = this.town.level(s.x, s.z)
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
      const p = w.pal; if (p && w.led && !w.lost && !p.lost && !p.trip) { p.rest = Math.max(p.rest, w.rest); p.face = Math.atan2(n.x - p.x, n.z - p.z); if (!p.act) this.begin(p, 'stand') }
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
    const p = w.post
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
    if (w.way) { // runs, is gone, and some time later runs again
      if (w.gone) { if (w.clear > 0.03 || (w.rest -= dt) > 0 || wet > 0.3) return true; const [x, z] = this.nodes[w.way[0]]; if (seen(x, this.town.level(x, z), z)) return true; w.x = x; w.z = z; w.y = this.town.level(x, z); w.i = 1; w.from = w.way[0]; w.to = w.way[1]; w.heading = Math.atan2(this.nodes[w.to][0] - x, this.nodes[w.to][1] - z); w.gone = false; w.rest = 0 }
      return false
    }
    const s = this.sight
    if (s && !(stir.live && stir.of(w)?.step) && w.bold > 0.12 && this.since > w.bold * 2.4 && wet < 0.2 && !w.trip && w.scare <= 0) { w.rest = 0.6 + w.bold * 2.5; w.face = Math.atan2(s.x - w.x, s.z - w.z) + (w.bold - 0.5) * 0.3; if (!w.act) this.begin(w, w.bold > 0.62 ? 'photo' : 'stand') }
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
    const pace = 1.3, work = steps(p, pace); let part = work.next(); while (!part.done) { await rest(); part = work.next() }
    const { t, held, nape, stride, slow, run } = part.value, k: Kind = { held, bones: t, meshes: [], stride, slow, run, size: 1, step: new THREE.InstancedBufferAttribute(new Float32Array(most * 4), 4), dye: new THREE.InstancedBufferAttribute(new Float32Array(most * 4), 4), clear: new THREE.InstancedBufferAttribute(new Float32Array(most), 1) }
    p.root.traverse((o) => {
      if (!(o instanceof THREE.SkinnedMesh)) return
      const g = new THREE.BufferGeometry(); for (const [n, a] of Object.entries(o.geometry.attributes)) g.setAttribute(n, a as THREE.BufferAttribute)
      g.setIndex(o.geometry.index); g.setAttribute('aStep', k.step); g.setAttribute('aDye', k.dye); g.setAttribute('aClear', k.clear)
      const src = o.material as THREE.MeshStandardMaterial, m = src.clone() as THREE.MeshStandardMaterial, before = src.onBeforeCompile, bind = o.bindMatrix.clone()
      m.userData = src.userData
      m.onBeforeCompile = (s, r) => {
        before.call(src, s, r)
        delete s.uniforms.dye; delete s.uniforms.clear
        s.uniforms.uBones = { value: t }; s.uniforms.uBind = { value: bind }; s.uniforms.uNape = { value: nape }
        s.vertexShader = SKIN + s.vertexShader.replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n mat4 sk_ = skin_(); dye = aDye; clear = aClear; objectNormal = mat3( sk_ ) * objectNormal; mat2 look_ = turn_(); objectNormal.xz = look_ * objectNormal.xz;').replace('#include <project_vertex>', 'transformed = ( sk_ * vec4( transformed, 1.0 ) ).xyz; transformed.xz = look_ * ( transformed.xz - vec2( 0.0, uNape ) ) + vec2( 0.0, uNape );\n#include <project_vertex>')
        s.fragmentShader = s.fragmentShader.replace('uniform float clear, head', 'flat varying float clear; uniform float head').replace('uniform vec4 dye;', 'flat varying vec4 dye;')
      }
      m.customProgramCacheKey = () => 'stroll'
      const im = new THREE.InstancedMesh(g, m, most); im.frustumCulled = false; im.count = 0
      k.meshes.push(im); this.mats.push(m); this.root.add(im)
    })
    return k
  }

  /** For a slow graphics card: the same people again with about a fifth of the shapes, for those further off. Somebody of
   * eight thousand triangles thirty dots high costs it more than the whole street. Made the first time it is needed. */
  private asked = false
  private async thin() {
    // @ts-expect-error it comes without types
    const { MeshoptSimplifier: M } = await import('three/examples/jsm/libs/meshopt_simplifier.module.js'); await M.ready
    for (const k of this.kinds) {
      await new Promise(requestAnimationFrame)
      const most = k.step.count, own = (n: number) => new THREE.InstancedBufferAttribute(new Float32Array(most * n), n), row: Row = { meshes: [], step: own(4), dye: own(4), clear: own(1) }
      for (const m of k.meshes) {
        const p = m.geometry.attributes.position, at = new Float32Array(p.count * 3), all = Uint32Array.from(m.geometry.index!.array); for (let i = 0; i < p.count; i++) at.set([p.getX(i), p.getY(i), p.getZ(i)], i * 3)
        const g = new THREE.BufferGeometry(); for (const [n, a] of Object.entries(m.geometry.attributes)) g.setAttribute(n, a)
        g.setIndex(new THREE.BufferAttribute((M.simplify(all, at, 3, Math.floor(all.length / 15) * 3, 0.015, ['Permissive', 'Prune']) as [Uint32Array, number])[0], 1))
        g.setAttribute('aStep', row.step); g.setAttribute('aDye', row.dye); g.setAttribute('aClear', row.clear)
        const im = new THREE.InstancedMesh(g, m.material, most); im.frustumCulled = false; im.count = 0; im.visible = false; row.meshes.push(im); this.root.add(im)
      }
      k.slim = row
    }
  }

  /** Corners a few metres apart on open pavement, joined wherever the way between two is clear. */
  private async net([x0, x1, z0, z1]: [number, number, number, number], rest: () => Promise<unknown>) {
    let from = performance.now(); const pause = async () => { if (performance.now() - from > 7) { await rest(); from = performance.now() } }
    const { free, level } = this.town, S = 7, at = new Map<string, number>()
    const room = (x: number, z: number, by = 0.6) => { if (!free(x, z) || level(x, z) < 2.6) return false; for (let a = 0; a < 6.28; a += 0.785) if (!free(x + Math.cos(a) * by, z + Math.sin(a) * by)) return false; return true }
    for (let i = 0; x0 + i * S < x1; i++) { await pause(); for (let j = 0; z0 + j * S < z1; j++) for (let k = 0; k < 12; k++) {
      const x = x0 + (i + this.r()) * S, z = z0 + (j + this.r()) * S
      if (room(x, z)) { at.set(`${i},${j}`, this.nodes.length); this.nodes.push([x, z]); break }
    } }
    const clear = ([ax, az]: [number, number], [bx, bz]: [number, number]) => {
      const l = Math.hypot(bx - ax, bz - az), n = Math.ceil(l / 0.5); let was = level(ax, az)
      for (let q = 1; q <= n; q++) { const x = ax + ((bx - ax) * q) / n, z = az + ((bz - az) * q) / n, y = level(x, z); if (Math.abs(y - was) > 0.3 || !room(x, z, 0.3)) return false; was = y }
      return true
    }
    this.ways = this.nodes.map(() => [])
    for (const [key, a] of at) { await pause(); const [i, j] = key.split(',').map(Number); for (const [u, v] of [[1, 0], [0, 1], [1, 1], [1, -1], [2, 0], [0, 2]]) { const b = at.get(`${i + u},${j + v}`); if (b !== undefined && clear(this.nodes[a], this.nodes[b])) { this.ways[a].push(b); this.ways[b].push(a) } } }
    // small islands of pavement are left empty: whoever stood there would only go to and fro
    const seen = new Uint8Array(this.nodes.length)
    for (let i = 0; i < seen.length; i++) { if (seen[i]) continue; const isle = [i]; seen[i] = 1; for (let q = 0; q < isle.length; q++) for (const b of this.ways[isle[q]]) if (!seen[b]) { seen[b] = 1; isle.push(b) } if (isle.length < 7) for (const q of isle) this.ways[q] = [] }
    // most of them are on the pavements along the streets, by the shops
    this.nodes.forEach(([x, z], i) => { if (!this.ways[i].length) return; let by = false; for (let a = 0; a < 6.28 && !by; a += 0.785) by = this.town.road(x + Math.cos(a) * 6, z + Math.sin(a) * 6); for (let k = by ? 5 : 1; k--;) this.pool.push(i) })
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
      w.x = x; w.z = z; w.y = y; w.heading = Math.atan2(bx - x, bz - z); w.clear = this.fresh ? 1 : 0; w.shy = w.turn = 0; w.gone = false; w.trip = undefined; w.dye = outfit(w, this.others_, n)
      const b = w.pal; if (b?.led && (!b.lost || b.clear < 0.03 || !fr.intersectsSphere(ball.set(this.p.set(b.x, b.y + 0.9, b.z), ball.radius)))) { this.join(b); b.dye = outfit(b, this.others_, n + 5) }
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
  /** these, and whoever else is about in clothes from the same shop */
  private others_: Dressed[] = this.all
  /** People who are not of this crowd, but should not be met twice either. */
  beside(list: Dressed[]) { this.others_ = [...this.all, ...list] }
  /** Two in the same clothes are coming towards each other: while nobody looks, one of them changes. One is looked at each time. */
  private change(eye: THREE.Vector3, fr: THREE.Frustum, ball: THREE.Sphere) {
    const w = this.all[this.turns = (this.turns + 1) % Math.max(1, this.all.length)]
    if (!w || Math.hypot(w.x - eye.x, w.z - eye.z) < 12) return
    ball.center.set(w.x, w.y + 0.9, w.z); if (!fr.intersectsSphere(ball) && double(w, this.others_, 40)) w.dye = outfit(w, this.others_, this.turns)
  }
  /** those near enough to be seen getting in each other's way, and the people with a round of their own */
  private about: Body[] = []
  private street: Body[] = []
  private drift = { left: 0, keep: 1 }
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
    w.look += (to - w.look) * (1 - Math.exp(-dt * 5))
  }
  step(tick: number, cam: THREE.PerspectiveCamera, him: THREE.Vector3 | null, wide = 0.6) {
    const { M, q, p, s, fr, ball } = this, up = THREE.Object3D.DEFAULT_UP
    fr.setFromProjectionMatrix(M.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse))
    this.fresh = this.last.distanceTo(cam.position) > 30; this.last.copy(cam.position)
    const most = this.all.length * [1, 0.75, 0.5, 0.3][ease.level] // fewer of them where the graphics card is slow
    if (ease.level && !this.asked) { this.asked = true; void this.thin().catch(() => {}) }
    const full = [26, 26, 20, 16][ease.level], n = this.kinds.map(() => 0), slim = [...n], wet = sky.uRain.value; let shadows = 0, dry = 0, who = 0; this.busy = false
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
    if (tick > 0) this.asks(tick, him, wet)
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
      if (trip && trip.i > 1 && trip.secs < 32) this.busy = true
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
            if (on > l - (trip.end < -1 ? 0.5 : 0.25) || trip.secs > 5) { w.trip = trip.end < -1 ? undefined : { path: [[w.x, w.z], trip.path[0]], i: 1, side: 0, secs: 0, end: -2, stay: true }; if (w.trip) { w.rest = 2.2 + this.r() * 1.4; w.face = Math.atan2(b[0] - a[0], b[1] - a[1]); this.begin(w, 'stand') } }
          } else if (on > l - 0.9 || trip.secs > 60) { trip.i++; if (trip.i >= trip.path.length || trip.secs > 60) { w.trip = undefined; w.from = w.to = trip.end } }
        } else if (w.led && !w.lost && w.pal) { w.from = w.pal.from; w.to = w.pal.to
        } else if (w.way) { if (on > l - 1.3) { w.from = w.to; w.i++; if (w.i < w.way.length) w.to = w.way[w.i]; else { w.gone = true; w.rest = 14 + this.r() * 30 } }
        } else if (on < w.on + 0.4 && on > w.on - 3 && (w.held += dt) > 5 && w.from !== w.to) { const q = w.from; w.from = w.to; w.to = q; w.held = 0; w.on = -99 // he stands in their way and stays there: back, then
        } else if (on > l - 1.3) { // on to the next corner, sooner straight ahead than back
          // now and then somebody stops for a look at the water, or a picture of it
          if (!w.pal && away < 60 && wet < 0.05 && this.r() < 0.09) { w.rest = 4 + this.r() * 7; w.face = b[1] > 140 ? (this.r() - 0.5) * 0.8 : w.heading + (this.r() - 0.5) * 1.6; this.begin(w, b[1] > 140 && this.r() < 0.4 ? 'photo' : 'stand') }
          const from = w.to, all = this.ways[from]; let best = w.from, most = -9
          for (const c of all) { const m = this.nodes[c], cx = m[0] - b[0], cz = m[1] - b[1], score = (cx * ux + cz * uz) / (Math.hypot(cx, cz) || 1) + this.r() * 1.3 - (c === w.from ? 1.5 : 0); if (score > most) { most = score; best = c } }
          w.from = from; w.to = best; w.on = -99; w.held = 0
        } else if (on >= w.on + 0.4 || on <= w.on - 3) { w.on = on; w.held = 0 }
      }
      const d = Math.hypot(w.x - cam.position.x, w.z - cam.position.z, (w.y + 1.4 - cam.position.y) * 1.0)
      ball.center.set(w.x, w.y + 0.9, w.z); seen = fr.intersectsSphere(ball)
      // in the way after all: out of it at once, and for good
      if (w.post && !w.off) w.gone = d < 1.1 || (walk && d < 7 && blocks(w.x, w.z, view, w.gone)) // only for as long as they are in the way
      else if (seen && !w.gone && (d < 1.1 || (walk && d < 7 && blocks(w.x, w.z, view)))) w.gone = true
      const to = this.away || w.gone || d > FAR || who > most ? 0 : 1; w.clear += THREE.MathUtils.clamp(to - w.clear, -dt * 10, dt * (d < 30 ? 10 : 4))
      if (w.clear < 0.03 || !seen) continue
      const row = (d > full && k.slim) || k, i = row === k ? n[w.kind]++ : slim[w.kind]++
      M.compose(p.set(w.x, w.y, w.z), q.setFromAxisAngle(up, w.hit < 1 ? w.heading + w.hitSide * 0.45 * shove(w.hit) : w.heading), s.setScalar(w.tall)); for (const m of row.meshes) m.setMatrixAt(i, M)
      if (dt > 0 && d < 60) this.glance(w, dt, walk ? him : null, news)
      const f = Math.floor(w.phase * FRAMES) % FRAMES, pose = AT; pose.a = pose.b = f + (up_ > 0.02 ? FRAMES : 0); pose.k = 0
      if (w.act) { const part = PART[w.act]; if (w.act === 'taichi') w.t = this.clock / part.secs - (w.post?.late ?? 0); else w.t = (w.t + (dt * w.rate) / (part.secs * 2)) % 1
        if (part.up) { const act = w.act as Sudden; w.s += dt; sudden(part, RISE[act], w.s, w.len - w.s, pose); if (w.s >= w.len) this.begin(w, 'stand') } else between(part, w.t, pose)
        if (w.foot > 0.02 && w.act === 'stand') { pose.b = PART.slow.at + Math.floor(w.phase * PART.slow.n) % PART.slow.n; pose.k = 0.5 * w.foot } }
      else if (w.gait && up_ <= 0.02) between(PART[w.gait], w.phase, pose)
      if (w.mix < 1) { w.mix = Math.min(1, w.mix + dt / 0.4); pose.b = pose.a; pose.a = w.was; pose.k = w.mix * w.mix * (3 - 2 * w.mix) }
      if (w.mix > 0.6) w.row = w.foot > 0.02 ? pose.a : pose.b
      if (w.act === 'photo' && w.mix > 0.4 && w.clear > 0.5 && d < 60) { this.brollies.setMatrixAt(dry, M.multiply(PHONE)); this.brollies.setColorAt(dry++, SCREEN) }
      if (up_ > 0.02 && w.clear > 0.5 && !w.act) { this.brollies.setMatrixAt(dry, M.multiply(k.held[f]).scale(s.set(0.12 + 0.88 * up_, 1, 0.12 + 0.88 * up_))); this.brollies.setColorAt(dry++, CLOTH[Math.floor(mine * 97) % CLOTH.length]) }
      const c = WEAR[w.dye]; row.step.setXYZW(i, pose.a, pose.b, pose.k, w.look); row.dye.setXYZW(i, c[0], c[1], c[2], w.grey ? (w.woman ? 12 : 13) + (c[3] % 1) : c[3]); row.clear.setX(i, w.clear)
      if (w.clear > 0.9 && d < 90) { p.y += 0.02; this.shadow.setMatrixAt(shadows++, M.compose(p, q.identity(), s.setScalar(1))) }
    }
    this.kinds.forEach((k, i) => { for (const [q, c] of [[k, n[i]], [k.slim, slim[i]]] as [Row | undefined, number][]) { if (!q) continue; for (const m of q.meshes) { m.count = c; m.visible = c > 0; m.instanceMatrix.needsUpdate = true } q.step.needsUpdate = q.dye.needsUpdate = q.clear.needsUpdate = true } })
    this.brollies.count = dry; this.brollies.visible = dry > 0; this.brollies.instanceMatrix.needsUpdate = true; if (this.brollies.instanceColor) this.brollies.instanceColor.needsUpdate = true
    this.shadow.count = shadows; this.shadow.visible = shadows > 0; this.shadow.instanceMatrix.needsUpdate = true
  }
}
