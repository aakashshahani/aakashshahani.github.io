import * as THREE from 'three'
import { alloy, auto, SHAPES, type Auto } from '../autos'
import { Flow, type Block, type Rider } from './flow'
import type { Ways } from './big/plan'
import { BUS_AXLES, GLYPHS, MINI_AXLES, R, TAXI_AXLES, Traffic, wheelOf, words, type Kind } from '../traffic'
import { bend, blink, order } from './rules'
import { DAYLIGHT, NOISE, sky } from './where'
import type { Drive } from './drive'
import { afloat, FLOAT } from './wave'
import type { Sight } from '../placing'

/** Traffic on the real lanes of the harbour front, traced from the road's own arrows. It keeps left. */

type Pt = [number, number]
export type K = Kind | Auto
const OWN: Auto[] = ['car', 'suv', 'mpv', 'van'], ALL: K[] = ['bus', 'minibus', 'taxi', ...OWN, 'tram']
/** Those on the other roads of the map: how many of each can be seen at once, and how common they are. */
const GUESTS: Record<Exclude<K, 'tram'>, [number, number]> = { taxi: [26, 0.3], car: [14, 0.15], suv: [12, 0.13], mpv: [14, 0.15], van: [12, 0.12], minibus: [8, 0.07], bus: [10, 0.08] }
const ROAMING = Object.keys(GUESTS) as Exclude<K, 'tram'>[], room = (k: K) => SPEC[k].n + (k === 'tram' ? 0 : GUESTS[k][0]), EXTRA = Object.values(GUESTS).reduce((a, q) => a + q[0], 0)
/** how far they are driven in detail, and from how high up */
export const ROAM = { far: 220, high: 140 }
const owned = (k: K): k is Auto => (OWN as K[]).includes(k)
/** Each line is one lane, driven from its first point to its last; `stop` is where it waits at a red light. */
const UP: Pt[] = [[-42, 5.4], [-58, 3.6], [-70, -4], [-77, -16], [-81, -28], [-84.8, -43], [-91, -69], [-97.5, -100], [-104, -128]]
export const LANES: { p: Pt[]; stop: number[] }[] = [
  // Salisbury Road, eastwards: down Kowloon Park Drive on its east side, round the corner and away past the Peninsula
  { p: [[-94, -128], [-87, -100], [-83, -85], [-78.2, -67], [-74.3, -50], [-71, -35], [-67.6, -22], [-60, -14.4], [-49, -12.6], [-30, -13.2], [0, -14.4], [40, -15.8], [80, -19], [120, -23.6], [160, -27], [200, -31], [226, -34.6], [260, -40.7], [300, -52], [340, -65], [380, -80], [405, -94], [420, -120]], stop: [62, 122] },
  { p: [[-205, 34], [-192, 15], [-160, 5.4], [-120, 1], [-80, -5.4], [-40, -9.7], [0, -10.6], [40, -12], [80, -15.4], [120, -20], [160, -23.4], [200, -27.4], [226, -31.2], [260, -37.5], [300, -48.4], [340, -61.4], [380, -76], [409, -91], [424, -120]], stop: [62, 122] },
  // and westwards along the museums, across the other side into Kowloon Park Drive, or on to the ferry pier. Canton Road comes down only
  { p: [[462, -120], [430, -88], [405, -64], [370, -47], [340, -35.6], [300, -22.4], [260, -13], [220, -9.6], [180, -8], [140, -6], [100, -3.4], [60, -0.6], [20, 2], [-20, 4.2], ...UP], stop: [146, 94] },
  { p: [[466, -120], [434, -84], [407, -60], [371, -43.4], [341, -32], [301, -18.8], [260, -9.6], [220, -6.4], [180, -4.6], [140, -2.6], [100, 0], [60, 2.8], [20, 5.4], [-20, 7.6], [-60, 10.4], [-100, 13], [-140, 15.6], [-176, 20], [-196, 30], [-214, 44]], stop: [146, 94] },
  // Nathan Road, down to the harbour on its east side: the lane next to the middle turns right
  { p: [[98.5, -128], [100, -105], [101.5, -85], [104.2, -52], [105, -40], [105, -28], [102, -17], [95, -9.6], [85, -5], [72, -1.8], [60, -0.6], [40, 0.8], [20, 2], [-20, 4.2], ...UP], stop: [-42] },
]
/** Where lanes lie across each other: from where to where along each lane, and which way it belongs to. Measured along LANES: move a lane and these move too. */
export const CROSS: Record<number, [number, number, number]>[] = [
  { 0: [280, 289, 0], 1: [316, 326, 0], 4: [103, 116, 1] },
  { 2: [409, 423, 0], 4: [133, 147, 1] },
  { 1: [142, 151, 0], 2: [566, 576, 1], 4: [290, 300, 1] },
], SHARED = 285
const of = (k: Auto) => { const { long, wide, axles, r } = SHAPES[k]; return { long, axles, r, track: wide / 2 - 0.13, w: 0.22 } }
const SPEC: Record<K, { n: number; long: number; v: number; acc: number; axles: number[]; r: number; track: number; w: number; lamp: [number, number]; tail: [number, number] }> = {
  bus: { n: 12, long: 12.1, v: 8.5, acc: 0.9, axles: BUS_AXLES, r: 0.48, track: 1.08, w: 0.3, lamp: [0.93, 0.85], tail: [1.0, 1.43] },
  minibus: { n: 9, long: 7.1, v: 10, acc: 1.3, axles: MINI_AXLES, r: 0.38, track: 0.88, w: 0.22, lamp: [0.78, 0.885], tail: [0.88, 1.02] },
  taxi: { n: 26, long: 4.75, v: 10.5, acc: 1.7, axles: TAXI_AXLES, r: 0.31, track: 0.725, w: 0.19, lamp: [0.57, 0.69], tail: [0.62, 0.77] },
  car: { ...of('car'), n: 6, v: 11, acc: 1.9, lamp: [0.72, 0.62], tail: [0.62, 0.85] },
  suv: { ...of('suv'), n: 5, v: 10.8, acc: 1.8, lamp: [0.74, 0.8], tail: [0.7, 0.97] },
  mpv: { ...of('mpv'), n: 7, v: 10.5, acc: 1.6, lamp: [0.76, 0.79], tail: [0.78, 0.97] },
  van: { ...of('van'), n: 8, v: 10, acc: 1.4, lamp: [0.7, 0.84], tail: [0.72, 0.84] },
  tram: { n: 6, long: 9.3, v: 7, acc: 0.8, axles: [1.3, -1.3], r: 0.39, track: 0.53, w: 0.12, lamp: [0.02, 1.08], tail: [0.66, 0.98] },
}
/** Where a bus pulls up for a moment: which lane, and where along it, by its x. */
const HALTS: [number, number][] = [[0, 14], [3, -44]]
/** The streets of one place, as the traffic knows them. The same cars drive wherever the visitor is. */
interface Round { paths: Path[]; cross: typeof CROSS; stand: Stand; tram: boolean[]; /** the harbour front, whose lanes also run into each other */ front: boolean }
export interface Stand { x: number; z: number; a: number }
const HOME: Stand = { x: -152, z: 21.2, a: Math.PI }

/** A number plate, written letter by letter, so that no two cars have the same: two letters and three or four digits. White in front, yellow behind. */
const PLATE = `vec3 written() {
    vec2 p = vec2( u.x * 2048.0, ( 1.0 - u.y ) * 1024.0 ); bool back = p.x > ${R.yellow[0]}.0; vec2 q = ( p - vec2( back ? ${R.yellow[0]}.0 : ${R.white[0]}.0, ${R.white[1]}.0 ) ) / vec2( ${R.white[2]}.0, ${R.white[3]}.0 );
    float n = float( plate.z ), x = ( q.x - 0.5 ) * 7.1 + ( n + 2.5 ) * 0.5, y = ( q.y - 0.5 ) * 1.12 + 0.5; vec3 ground = back ? vec3( 0.87, 0.48, 0.014 ) : vec3( 0.88, 0.87, 0.82 );
    vec2 dx = dFdx( vec2( x, y ) ), dy = dFdy( vec2( x, y ) ), size = vec2( ${R.glyph[2]}.0 / 2048.0, ${R.glyph[3]}.0 / 1024.0 );
    if ( x < 0.0 || x >= n + 2.5 || ( x >= 2.0 && x < 2.5 ) || y < 0.0 || y > 1.0 ) return ground;
    int g; float at = x; if ( x < 2.0 ) g = x < 1.0 ? plate.x : plate.y;
    else { at = x - 2.5; int k = plate.z - 1 - int( at ), d = plate.w; for ( int i = 0; i < k; i ++ ) d /= 10; g = ${GLYPHS.indexOf('0')} + d % 10; }
    vec2 cell = vec2( float( g % 16 ) + fract( at ), float( g / 16 ) + y ) * size + vec2( ${R.glyph[0]}.0 / 2048.0, ${R.glyph[1]}.0 / 1024.0 );
    return mix( ground, vec3( 0.006 ), smoothstep( 0.25, 0.75, textureGrad( map, vec2( cell.x, 1.0 - cell.y ), dx * size * vec2( 1.0, -1.0 ), dy * size * vec2( 1.0, -1.0 ) ).r ) );
  }`
const VERT = `attribute vec3 color; attribute vec3 surf; attribute vec2 flag; attribute vec4 inn; attribute vec3 aCoat; attribute vec4 aCar; varying vec3 w, n, c; varying vec3 s; varying vec4 room; varying vec2 u; varying float lampy; flat varying ivec4 plate;
  void main() { mat4 M = afloat( modelMatrix * instanceMatrix ); w = ( M * vec4( position, 1.0 ) ).xyz; n = mat3( M ) * normal; c = flag.x == 1.0 ? color * aCoat : color; s = surf; room = inn; u = uv; plate = ivec4( -1 );
    if ( flag.x == -1.0 ) { uint q = uint( aCar.x / 8.0 + 1.0 ) * 2654435761u; int d = 100 + int( ( q / 529u ) % 9900u ); plate = ivec4( int( q % 23u ), int( ( q / 23u ) % 23u ), d > 999 ? 4 : 3, d ); }
    else u.y -= flag.y * mod( aCar.x, 8.0 ); lampy = flag.x == 2.0 ? aCar.y : flag.x == 4.0 ? ( position.z < 0.0 ? aCar.z : aCar.w ) : 0.0; gl_Position = projectionMatrix * viewMatrix * vec4( w, 1.0 ); }`
const FRAG = `uniform sampler2D map; varying vec3 w, n, c; varying vec3 s; varying vec4 room; varying vec2 u; varying float lampy; flat varying ivec4 plate; ${NOISE} ${DAYLIGHT}
  ${PLATE}
  void main() {
    vec3 N = normalize( n ), E = normalize( cameraPosition - w ); if ( dot( N, E ) < 0.0 ) N = -N; vec3 a = plate.x < 0 ? c * texture2D( map, u ).rgb : written(); float night = smoothstep( 0.12, 0.6, uDusk );
    vec3 r = reflect( -E, N ); float f = 0.045 + 0.955 * pow( 1.0 - max( dot( N, E ), 0.0 ), 5.0 ), gloss = 1.0 - smoothstep( 0.12, 0.6, s.x );
    vec3 L = room.w > 0.0 ? light( w, N ) * 0.35 + room.rgb * ( 0.10 + 0.55 * night ) : light( w, N ); vec3 o = a * L * ( 1.0 - 0.7 * s.y );
    // the street in the paint: sky above, buildings and lit windows below, blurred by how rough it is
    float wall = 1.0 - smoothstep( 0.18, 0.42 + s.x, r.y ); vec2 q = vec2( atan( r.x, r.z ) * 13.0 + w.x * 0.08, r.y * 17.0 ), pn = abs( fract( q ) - 0.5 ); float win = step( 0.62, h2( floor( q ) ) ) * smoothstep( 0.46, 0.24, pn.x ) * smoothstep( 0.44, 0.16, pn.y ) * night * wall * smoothstep( 0.0, 0.08, r.y );
    vec3 sk = mix( heaven( vec3( r.x, abs( r.y ), r.z ) ), light( w, normalize( vec3( r.x, 0.0, r.z ) ) ) * 0.28 + win * vec3( 0.9, 0.6, 0.35 ) * 0.8, wall * 0.85 );
    if ( r.y < 0.0 ) sk = light( w, vec3( 0.0, 1.0, 0.0 ) ) * 0.12;
    o += sk * mix( vec3( f ), a, s.y ) * gloss + sunlight() * sunny( w, N ) * pow( max( dot( r, uSun ), 0.0 ), 90.0 ) * gloss * 1.5;
    float on = max( s.z, 0.0 ); o += a * on * mix( 0.25, 1.35, night ) * ( lampy > 0.0 ? lampy : 1.0 );
    o *= 0.45 + 0.55 * smoothstep( 0.0, 0.8, w.y - 3.6 );
    gl_FragColor = vec4( air( o, w ), 1.0 );
  }`
const GLASS = `varying vec3 w, n; ${NOISE} ${DAYLIGHT}
  void main() { vec3 N = normalize( n ), E = normalize( cameraPosition - w ); if ( dot( N, E ) < 0.0 ) N = -N; vec3 r = reflect( -E, N ); float f = 0.06 + 0.94 * pow( 1.0 - max( dot( N, E ), 0.0 ), 5.0 ), wall = 1.0 - smoothstep( 0.15, 0.5, r.y );
    vec3 c = mix( heaven( vec3( r.x, abs( r.y ), r.z ) ), light( w, normalize( vec3( r.x, 0.0, r.z ) ) ) * 0.22, wall * 0.8 ); gl_FragColor = vec4( c * ( f + 0.05 ), 0.34 * ( 1.0 - smoothstep( 0.1, 0.6, uDusk ) ) + 0.12 ); }`
const GLOW = `varying vec2 q; varying vec4 k; uniform float uDusk; void main() { float r = length( q ), a = k.w > 0.5 ? pow( max( 0.0, 1.0 - r ), 2.0 ) : exp( -r * r * 40.0 ) + 0.35 * exp( -r * 6.0 ) * max( 0.0, 1.0 - r ); gl_FragColor = vec4( k.rgb * a * smoothstep( 0.08, 0.45, uDusk ), 1.0 ); }`

const COATS = ['#a30f14', '#0d5a35'].map((c) => new THREE.Color(c)), PAINTS = ['#b6b7b6', '#0b0c0e', '#74777b', '#b6b7b6', '#1a2438', '#101114', '#b9b5a8', '#3a3d41', '#4a1216', '#b6b7b6', '#0b0c0e', '#9b9fa3', '#1d3550'].map((c) => new THREE.Color(c)), VANS = ['#b9b8b2', '#b9b8b2', '#8e9296', '#b9b8b2', '#b5ac94', '#2b3a4d'].map((c) => new THREE.Color(c)), BUSES = ['#7a0b10', '#8a1418', '#b8860f', '#7a0b10', '#0e4433', '#9c9684'].map((c) => new THREE.Color(c)), coatOf = (c: { kind: K; i: number }) => c.kind === 'tram' ? COATS[1] : c.kind === 'bus' ? BUSES[c.i % BUSES.length] : c.kind !== 'van' && owned(c.kind) ? PAINTS[(c.i * 3 + OWN.indexOf(c.kind) * 4) % PAINTS.length] : c.kind === 'van' ? VANS[c.i % VANS.length] : COATS[c.i % 2], OVER = new THREE.Matrix4().makeRotationY(Math.PI), TURN = new THREE.Matrix4()

interface Car { kind: K; i: number; lane: number; s: number; v: number; brake: number; /** which way it is about to turn: -1 left, 1 right */ sign: number; /** seconds left at its stop, and whether it has been there this time round */ halt: number; been: boolean
  /** out on the map: how far above the road map it is, and how it leans on a hill */ rise?: number; tip?: number }
/** what others take it for, who know three kinds */
const LIKE = { bus: 'bus', minibus: 'minibus', taxi: 'taxi', car: 'taxi', suv: 'taxi', mpv: 'taxi', van: 'minibus', tram: 'bus' } as const
/** a lane as a smooth line, looked up by distance along it */
class Path {
  long: number; private c: THREE.CatmullRomCurve3; stops: number[]
  /** `stop` is by the lane's x or z, or, for `metres`, how far along it */
  constructor(p: Pt[], level: (x: number, z: number) => number, stop: number[], metres = false) {
    this.c = new THREE.CatmullRomCurve3(p.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal'); this.c.arcLengthDivisions = 600; this.long = this.c.getLength()
    const at = this.c.getSpacedPoints(Math.ceil(this.long / 2)); this.pts = at
    // the road's height, evened out so nobody hops over a stray dot; past the edge of the map it stays as it was
    const y = at.map((q) => !metres && q.z < -97 ? NaN : level(q.x, q.z)); for (let pass = 0; pass < 2; pass++) { for (let i = 1; i < y.length; i++) if (Number.isNaN(y[i])) y[i] = y[i - 1]; y.reverse() }
    at.forEach((q, i) => { let s = 0, n = 0; for (let k = -4; k <= 4; k++) if (y[i + k] !== undefined) { s += y[i + k]; n++ } q.y = s / n })
    this.stops = metres ? stop : stop.map((v) => { let best = 0, d = 1e9; at.forEach((q, i) => { const e = Math.abs((p[0][1] < -100 && p[p.length - 1][0] < 0 && p[0][0] < 100 ? q.z : q.x) - v); if (e < d) { d = e; best = i } }); return best * 2 })
  }
  private pts: THREE.Vector3[]
  /** which way it goes there, as an angle that grows to the right */
  turn(s: number) { const i = THREE.MathUtils.clamp(Math.floor(s / 2), 0, this.pts.length - 2), a = this.pts[i], b = this.pts[i + 1]; return Math.atan2(b.z - a.z, b.x - a.x) }
  private known = new Map<number, number>()
  /** how far along it is where x is this, on the long straight */
  whereX(x: number) { let s = this.known.get(x); if (s === undefined) { let d = 1e9; this.pts.forEach((q, i) => { const e = Math.abs(q.x - x) + (Math.abs(q.z) > 30 ? 1e6 : 0); if (e < d) { d = e; s = i * 2 } }); this.known.set(x, s!) } return s! }
  at(s: number, o: THREE.Vector3) { const f = THREE.MathUtils.clamp(s / 2, 0, this.pts.length - 1.001), i = Math.floor(f); return o.lerpVectors(this.pts[i], this.pts[i + 1], f - i) }
}

/** Its shapes by number, and where their corners are, for whoever makes fewer of them. Corners in the same place with the same colour are one. */
function joined(g: THREE.BufferGeometry) {
  const p = g.getAttribute('position'), at = new Float32Array(p.count * 3), index = g.index ? Uint32Array.from(g.index.array) : Uint32Array.from({ length: p.count }, (_, i) => i), c = g.getAttribute('color'), known = new Map<string, number>()
  for (let i = 0; i < p.count; i++) at.set([p.getX(i), p.getY(i), p.getZ(i)], i * 3)
  if (!g.index) for (let i = 0; i < p.count; i++) { const k = `${at[i * 3].toFixed(3)},${at[i * 3 + 1].toFixed(3)},${at[i * 3 + 2].toFixed(3)},${c.getX(i).toFixed(2)},${c.getY(i).toFixed(2)}`; const j = known.get(k); if (j === undefined) known.set(k, i); else index[i] = j }
  return { index, at }
}

/** Something of this size at this spot of what stands at M, written straight to where the graphics card reads it. */
function laid(q: THREE.InstancedMesh, i: number, M: THREE.Matrix4, sx: number, sy: number, sz: number, x: number, y: number, z: number) {
  const m = M.elements, a = q.instanceMatrix.array, o = i * 16
  a[o] = m[0] * sx; a[o + 1] = m[1] * sx; a[o + 2] = m[2] * sx; a[o + 4] = m[4] * sy; a[o + 5] = m[5] * sy; a[o + 6] = m[6] * sy; a[o + 8] = m[8] * sz; a[o + 9] = m[9] * sz; a[o + 10] = m[10] * sz
  a[o + 12] = m[0] * x + m[4] * y + m[8] * z + m[12]; a[o + 13] = m[1] * x + m[5] * y + m[9] * z + m[13]; a[o + 14] = m[2] * x + m[6] * y + m[10] * z + m[14]; a[o + 3] = a[o + 7] = a[o + 11] = 0; a[o + 15] = 1
}

export class Cars {
  root = new THREE.Group()
  private cars: Car[] = []
  private home!: Round
  private round!: Round
  private get paths() { return this.round.paths }
  /** who is on each crossing now */
  private over: Map<Car, number>[] = []
  private body = {} as Record<K, THREE.InstancedMesh>
  private glass = {} as Partial<Record<K, THREE.InstancedMesh>> // none on those with dark windows
  private wheels = {} as Record<K, THREE.InstancedMesh>
  private flags = {} as Record<K, THREE.InstancedBufferAttribute>
  /** the same again with a fifth of the shapes, for those far down the road */
  private thin = {} as Partial<Record<K, { body: THREE.InstancedMesh; flags: THREE.InstancedBufferAttribute }>>
  private glow!: THREE.InstancedMesh
  private pool!: THREE.InstancedMesh
  private shade!: THREE.InstancedMesh
  private clock = 0
  /** people are still on the road, so the light stays red */
  hold = false
  /** true while people may cross */
  walk = false
  /** where the cars are, for whoever steps into the road */
  /** asked before a car is drawn: is it where its lane says? */
  jolt: ((c: Car, M: THREE.Matrix4, now: (typeof this.near)[number]) => void) | null = null
  near: { x: number; z: number; v: number; kind: Exclude<Kind, 'tram'>; long: number; ax: number; az: number; mine: boolean }[] = []
  /** is this spot inside something on wheels? `own` leaves out the one being driven */
  inside(x: number, z: number, own: boolean) {
    return this.near.some((c) => { if (own && c.mine) return false; const u = x - c.x, w = z - c.z; return Math.abs(u * c.ax + w * c.az) < c.long / 2 + 0.5 && Math.abs(w * c.ax - u * c.az) < SPEC[c.kind].track + 0.5 })
  }

  mine!: Drive
  /** Private cars, vans, and simpler shapes for further off: made once the city stands, so that nobody waits for them. */
  more: (rest: () => Promise<unknown>) => Promise<void> = async () => {}
  /** made, but not on the road yet: each comes in where there is room and nobody looks */
  private queue: Car[] = []
  private enter() {
    const c = this.queue[0]; if (!c) return
    this.assign(c)
    const p = this.paths[c.lane], P = this.P; c.s = Math.random() * (p.long - 30) + 10; p.at(c.s, P); this.queue.push(this.queue.shift()!)
    if ((this.eye && Math.hypot(P.x - this.eye.x, P.z - this.eye.z) < 45) || (this.sight && this.sight.sees(P.x, P.y + 1, P.z, 12))) return
    for (const o of this.near) if (Math.hypot(o.x - P.x, o.z - P.z) < 9 + (SPEC[c.kind].long + o.long) / 2) return
    c.v = 6; this.queue.pop(); this.cars.splice(this.cars.length - 1, 0, c)
  }
  static async make(level: (x: number, z: number) => number, mine: Drive, small = false) {
    const c = new Cars(); c.mine = mine; const three = await Traffic.models(['bus', 'minibus', 'taxi']), map = words()
    c.home = c.round = { paths: LANES.map((l) => new Path(l.p, level, l.stop)), cross: CROSS, stand: HOME, tram: LANES.map(() => false), front: true }; c.over = CROSS.map(() => new Map()); c.on = LANES.map(() => [])
    const paint = new THREE.ShaderMaterial({ uniforms: { ...sky, ...afloat, map: { value: map } }, vertexShader: FLOAT + VERT, fragmentShader: FRAG, side: THREE.DoubleSide })
    const pane = new THREE.ShaderMaterial({ uniforms: { ...sky, ...afloat }, vertexShader: FLOAT + 'varying vec3 w, n; void main() { mat4 M = afloat( modelMatrix * instanceMatrix ); w = ( M * vec4( position, 1.0 ) ).xyz; n = mat3( M ) * normal; gl_Position = projectionMatrix * viewMatrix * vec4( w, 1.0 ); }', fragmentShader: GLASS, transparent: true, depthWrite: false })
    const add = (g: THREE.BufferGeometry, m: THREE.Material, n: number) => { const q = new THREE.InstancedMesh(g, m, n); q.frustumCulled = false; q.instanceMatrix.setUsage(THREE.DynamicDrawUsage); c.root.add(q); return q }
    const own = (g: THREE.BufferGeometry, n: number) => { const f = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); g.setAttribute('aCoat', new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('aCar', f); return f }
    const build = (kind: K, g: THREE.BufferGeometry, glass: THREE.BufferGeometry | null) => {
      const { axles, r, w } = SPEC[kind], n = room(kind); c.flags[kind] = own(g, n); c.body[kind] = add(g, paint, n); if (glass) { c.glass[kind] = add(glass, pane, n); c.glass[kind].renderOrder = 6 }
      const wg = owned(kind) ? alloy(r, w) : wheelOf(kind, r, w), m = n * axles.length * 2; own(wg, m); c.wheels[kind] = add(wg, paint, m)
    }
    for (const kind of ['bus', 'minibus', 'taxi'] as const) build(kind, three[kind].body.build(), three[kind].glass.build())
    c.trams = async (rest) => {
      const { tram } = await Traffic.models(['tram']); await rest(); const body = tram.body.build(); await rest(); build('tram', body, tram.glass.build())
      for (let i = 0; i < SPEC.tram.n; i++) c.rails.push({ kind: 'tram', i, lane: 0, s: 0, v: 5, brake: 0, sign: 0, halt: 0, been: false })
    }
    c.more = async (rest) => {
      for (const kind of OWN) { build(kind, auto(kind), null); await rest() } c.queue = later
      // @ts-expect-error it comes without types
      const { MeshoptSimplifier: S } = await import('three/examples/jsm/libs/meshopt_simplifier.module.js'); await S.ready
      for (const kind of ALL) {
        if (kind === 'tram') continue
        const g = c.body[kind].geometry, { index, at } = joined(g), low = new THREE.BufferGeometry(); await rest()
        for (const [name, a] of Object.entries(g.attributes)) if (!name.startsWith('aC')) low.setAttribute(name, a)
        low.setIndex(new THREE.BufferAttribute((S.simplify(index, at, 3, Math.floor(index.length / 15) * 3, 0.02, ['Permissive', 'Prune']) as [Uint32Array, number])[0], 1)); const flags = own(low, room(kind)); c.thin[kind] = { body: add(low, paint, room(kind)), flags }; await rest()
      }
    }
    // share them out along the lanes, some way apart: the longer a lane, the more of them on it
    const list = order({ bus: SPEC.bus.n, minibus: SPEC.minibus.n, taxi: SPEC.taxi.n - 1, car: SPEC.car.n, suv: SPEC.suv.n, mpv: SPEC.mpv.n, van: SPEC.van.n, tram: 0 }), count = Object.fromEntries(ALL.map((k) => [k, 0])) as Record<K, number>, all = c.paths.reduce((a, p) => a + p.long, 0)
    let k = 0; c.paths.forEach((p, lane) => { const n = lane === c.paths.length - 1 ? list.length - k : Math.round((p.long / all) * list.length); for (let i = 0; i < n; i++, k++) { const kind = list[k]; c.cars.push({ kind, i: count[kind]++, lane, s: ((i + 0.3 + 0.4 * ((k * 0.618) % 1)) / n) * p.long, v: 8, brake: 0, sign: 0, halt: 0, been: false }) } })
    const later = c.cars.filter((q) => owned(q.kind)), every = c.cars.length + 1 + SPEC.tram.n + EXTRA; c.cars = c.cars.filter((q, i) => !later.includes(q) && !(small && i % 3 === 0)) // a third fewer on a phone
    c.cars.push({ kind: 'taxi', i: SPEC.taxi.n - 1, lane: -1, s: 0, v: 0, brake: 0, sign: 0, halt: 0, been: false }) // the one to drive
    const lit = (n: number, flat: boolean) => {
      const g = new THREE.PlaneGeometry(1, 1); if (flat) g.rotateX(-Math.PI / 2)
      const m = new THREE.ShaderMaterial({ uniforms: { uDusk: sky.uDusk, t: sky.t, ...afloat }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: flat, polygonOffsetFactor: -4, polygonOffsetUnits: -40, fragmentShader: GLOW, vertexShader: flat
        ? 'varying vec2 q; varying vec4 k; attribute vec4 tint; void main() { q = uv * 2.0 - 1.0; k = tint; gl_Position = projectionMatrix * viewMatrix * modelMatrix * instanceMatrix * vec4( position, 1.0 ); }'
        : FLOAT + 'varying vec2 q; varying vec4 k; attribute vec4 tint; void main() { q = uv * 2.0 - 1.0; k = tint; mat4 M = afloat( modelMatrix * instanceMatrix ); vec4 m = M * vec4( 0.0, 0.0, 0.0, 1.0 ); vec3 ahead = normalize( vec3( M * vec4( 1.0, 0.0, 0.0, 0.0 ) ) ); k.rgb *= smoothstep( 0.0, 0.5, dot( ahead, normalize( cameraPosition - m.xyz ) ) ); vec4 v = viewMatrix * m; v.xy += ( uv - 0.5 ) * length( vec3( M[0] ) ); v.z += 0.25; gl_Position = projectionMatrix * v; }' })
      const t = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); g.setAttribute('tint', t); const q = add(g, m, n); q.renderOrder = 7; return q
    }
    // the dark underneath
    const sg = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)
    c.shade = add(sg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, vertexShader: 'varying vec2 q; void main() { q = uv * 2.0 - 1.0; gl_Position = projectionMatrix * viewMatrix * modelMatrix * instanceMatrix * vec4( position, 1.0 ); }', fragmentShader: 'varying vec2 q; void main() { vec2 a = smoothstep( vec2( 1.0 ), vec2( 0.62, 0.5 ), abs( q ) ); gl_FragColor = vec4( 0.0, 0.0, 0.0, a.x * a.y * 0.82 ); }' }), every); c.shade.renderOrder = 1
    c.glow = lit(every * 6, false); c.pool = lit(every * 2, true)
    for (let i = 0; i < every; i++) {
      const a = c.glow.geometry.attributes.tint as THREE.InstancedBufferAttribute, b = c.pool.geometry.attributes.tint as THREE.InstancedBufferAttribute
      for (let k = 0; k < 6; k++) a.setXYZW(i * 6 + k, ...(k < 2 ? [1.5, 1.25, 0.95, 0] : k < 4 ? [1.0, 0.05, 0.03, 0] : [1.3, 0.5, 0.05, 0]) as [number, number, number, number])
      b.setXYZW(i * 2, 0.34, 0.29, 0.21, 1); b.setXYZW(i * 2 + 1, 0.16, 0.012, 0.008, 1)
    }
    c.step(0.01, null)
    return c
  }

  private P = new THREE.Vector3(); private Q = new THREE.Vector3(); private M = new THREE.Matrix4(); private N = new THREE.Matrix4(); private X = new THREE.Vector3(); private Y = new THREE.Vector3(); private Z = new THREE.Vector3()
  /** What is in view, when that is known: a car nobody sees is driven on but not drawn. */
  sight: Sight | null = null
  /** where it is looked at from: those far off have fewer shapes */
  eye: THREE.Vector3 | null = null
  /** the trams, made for the first street that has rails */
  private trams: ((rest: () => Promise<unknown>) => Promise<void>) | null = null
  private rails: Car[] = []
  /** Get to know another place's lanes. Nothing changes yet. */
  async learn(b: { lanes: { p: Pt[]; stop: number[]; tram?: boolean }[]; cross: Record<number, [number, number, number]>[]; stand: Stand }, level: (x: number, z: number) => number, rest: () => Promise<unknown>): Promise<Round> {
    const paths: Path[] = []; for (const l of b.lanes) { paths.push(new Path(l.p, level, l.stop, true)); await rest() }
    if (this.trams) { const make = this.trams; this.trams = null; await make(rest) }
    return { paths, cross: b.cross, stand: b.stand, tram: b.lanes.map((l) => !!l.tram), front: false }
  }
  /** One of the lanes for a car, by how long they are. */
  private assign(c: Car) {
    const l = this.round.tram.map((t, i) => (t === (c.kind === 'tram') ? i : -1)).filter((i) => i >= 0); let q = Math.random() * l.reduce((a, i) => a + this.paths[i].long, 0)
    c.lane = l[l.length - 1]; for (const i of l) { q -= this.paths[i].long; if (q <= 0) { c.lane = i; break } }
  }
  /** Everybody drives there from now on; without a place, at the harbour front again. */
  move(to: Round | null, most = 1e9) {
    this.crew ??= this.cars.filter((c) => c.lane >= 0); for (const c of this.cars) if (c.lane >= 0 && c.kind !== 'tram' && !this.crew.includes(c)) this.crew.push(c)
    const r = this.round = to ?? this.home; this.over = r.cross.map(() => new Map()); this.on = r.paths.map(() => [])
    const mine = this.cars.find((c) => c.lane < 0)!, all = this.crew.slice(0, most), rails = r.tram.some(Boolean) ? this.rails : []
    for (const kind of [false, true]) { // even gaps along all the lanes of that sort, laid end to end
      const list = kind ? rails : all, lanes = r.paths.map((p, i) => ({ i, long: p.long })).filter((q) => r.tram[q.i] === kind), long = lanes.reduce((a, q) => a + q.long, 0)
      list.forEach((c, k) => { let s = ((k + 0.3 + 0.4 * ((k * 0.618) % 1)) / list.length) * long; for (const q of lanes) { c.lane = q.i; if (s < q.long) break; s -= q.long } c.s = Math.min(s, r.paths[c.lane].long - 3); c.v = SPEC[c.kind].v * 0.7; c.brake = c.sign = c.halt = 0; c.been = false })
    }
    this.cars = [...all, ...rails, mine]
    if (!this.mine.driven) Object.assign(this.mine, r.stand, { y: this.mine.high(r.stand.x, r.stand.z) })
  }
  /** everybody who drives, also those there is no room for just now */
  private crew: Car[] | null = null
  /** Room on a lane for the taxi: whoever is there moves on. */
  room(x: number, z: number) { const P = this.P; for (const c of this.cars) if (c.lane >= 0) for (let n = 0; n < 6; n++) { const p = this.paths[c.lane]; p.at(c.s, P); if (Math.hypot(P.x - x, P.z - z) > 14) break; c.s = (c.s + 16) % (p.long - 4) } }
  private put = Object.fromEntries(ALL.map((k) => [k, 0])) as Record<K, number>
  private few = Object.fromEntries(ALL.map((k) => [k, 0])) as Record<K, number>
  private wheel = Object.fromEntries(ALL.map((k) => [k, 0])) as Record<K, number>
  private time = 0
  /** who is on each lane, for this one step */
  private on: Car[][] = []
  private lit = 0
  /** `man`: cars stop for him */
  step(dt: number, man: THREE.Vector3 | null) {
    for (const k of ALL) this.put[k] = this.few[k] = this.wheel[k] = 0; this.lit = 0; this.time += dt
    this.clock = this.hold && this.clock > 40 ? this.clock : (this.clock + dt) % 44
    this.walk = this.clock > 28 && this.clock < 41
    if (this.queue.length && dt > 0) this.enter()
    const red = this.clock > 25, { P, Q, M, X, Y, Z } = this
    this.near.length = 0
    // left somewhere in the road and walked away from, the taxi goes back to its stand, or the street would wait behind it for ever
    if (!this.mine.driven && man && Math.hypot(man.x - this.mine.x, man.z - this.mine.z) > 120) Object.assign(this.mine, this.round.stand)
    const me = this.mine, about = man ? [{ x: man.x, z: man.z, r: 2.1 }] : []; about.push({ x: me.x, z: me.z, r: 2.7 })
    const on = this.on; for (const l of on) l.length = 0; for (const c of this.cars) if (c.lane >= 0) on[c.lane].push(c)
    this.cars.forEach((c) => {
      const sp = SPEC[c.kind]
      if (c.lane < 0) {
        const k = Math.cos(me.a), s = Math.sin(me.a); c.s = me.rolled; c.v = me.speed; c.brake = me.driven ? me.brake : 0
        X.set(k, me.pitch, -s).normalize(); Z.set(s, -me.roll, k); Y.crossVectors(Z, X).normalize(); Z.crossVectors(X, Y); M.makeBasis(X, Y, Z).setPosition(me.x, me.y + 0.02, me.z)
        this.near.push({ x: me.x, z: me.z, v: Math.abs(me.speed), kind: 'taxi', long: sp.long, ax: k, az: -s, mine: true })
        this.jolt?.(c, M, this.near[this.near.length - 1]); this.show(c, M, me.steer); return
      }
      const path = this.paths[c.lane], nose = c.s + sp.long / 2
      let gap = 1e9
      for (const o of on[c.lane]) if (o.s > c.s) gap = Math.min(gap, o.s - SPEC[o.kind].long / 2 - nose - 2.2)
      // Nathan Road's lane and the westward one run into one: there they keep behind each other
      if (this.round.front && (c.lane === 4 || c.lane === 2)) for (const q of on[6 - c.lane]) { const mine = path.long - c.s, his = this.paths[q.lane].long - q.s; if (mine < SHARED && his < mine) gap = Math.min(gap, mine - his - (SPEC[q.kind].long + sp.long) / 2 - 2.2) }
      // where lanes lie across each other, whoever is first goes first, and those going the same way may follow. The others wait at their stop line, not on the zebra
      this.round.cross.forEach((lanes, i) => {
        const w = lanes[c.lane], who = this.over[i]; if (!w) return
        const to = (i < 2 && this.round.front ? path.stops[c.lane === 2 ? 1 : 0] : w[0] - 3) - nose; if (to > 36 || nose - sp.long > w[1] + 1) { who.delete(c); return }
        if (who.has(c)) return
        let free = true; for (const side of who.values()) if (side !== w[2]) free = false
        if (to < -3.5 || (free && to < (c.v * c.v) / 4 + 5)) who.set(c, w[2]); else if (!free) gap = Math.min(gap, to)
      })
      // a bus at its stop: in to the kerb, half a dozen seconds, and out again
      if (c.kind === 'bus' && this.round.front) { const h = HALTS.find((q) => q[0] === c.lane); if (h) { const s = path.whereX(h[1]); if (c.halt > 0) { c.halt -= dt; gap = 0; if (c.halt <= 0) c.been = true } else if (!c.been && s > nose - 2) { gap = Math.min(gap, s - nose + 0.5); if (s - nose < 1.4 && c.v < 0.4) c.halt = 6 + (c.i % 3) } } }
      if (red) for (const s of path.stops) if (s > nose - (c.v < 2.5 ? 3.5 : 1)) gap = Math.min(gap, s - nose)
      path.at(nose, P); if (about.some((q) => Math.abs(P.x - q.x) + Math.abs(P.z - q.z) < 20)) for (let k = 1; k < 5; k++) { path.at(nose + k * 2.2, P); if (about.some((q) => Math.hypot(P.x - q.x, P.z - q.z) < q.r)) { gap = Math.min(gap, (k - 1) * 2.2 - 0.6); break } }
      const want = gap > 60 ? sp.v : Math.min(sp.v, Math.sqrt(Math.max(0, gap) * 2 * 2.1)), a = THREE.MathUtils.clamp((want - c.v) * 2, -6, sp.acc)
      c.v = Math.max(0, c.v + a * dt); c.s += c.v * dt; c.brake += ((a < -0.4 || c.v < 0.3 ? 1 : 0) - c.brake) * Math.min(1, dt * 9)
      if (c.s > path.long - 2) { let first = 1e9; for (const o of on[c.lane]) if (o !== c) first = Math.min(first, o.s); c.s = first > 20 ? 1 : path.long - 2; if (c.s > 2) c.v = 0; c.been = false }
      c.sign = c.halt > 0 ? (c.halt < 2 ? 1 : -1) : bend(path.turn(c.s + sp.long * 0.5 + 4), path.turn(c.s + sp.long * 0.5 + 26), path.turn(c.s - 2), c.sign)
      path.at(c.s + sp.long * 0.3, P); path.at(c.s - sp.long * 0.3, Q)
      X.subVectors(P, Q).normalize(); Z.crossVectors(X, Y.set(0, 1, 0)).normalize(); Y.crossVectors(Z, X)
      const mid = P.add(Q).multiplyScalar(0.5); mid.y += 0.02
      M.makeBasis(X, Y, Z).setPosition(mid)
      this.near.push({ x: mid.x, z: mid.z, v: c.v, kind: LIKE[c.kind], long: sp.long, ax: X.x, az: X.z, mine: false })
      this.jolt?.(c, M, this.near[this.near.length - 1]); this.show(c, M, 0)
    })
    this.roam(dt, about)
    for (const k of ALL) {
      const n = this.put[k], f = this.few[k], w = this.wheel[k], far = this.thin[k]; if (!this.body[k]) continue
      const pane = this.glass[k]; this.body[k].count = n; if (pane) { pane.count = n; pane.visible = n > 0; if (n) pane.instanceMatrix.needsUpdate = true } this.wheels[k].count = w; if (far) { far.body.count = f; far.body.visible = f > 0 }
      this.body[k].visible = n > 0; this.wheels[k].visible = w > 0
      if (n) this.body[k].geometry.attributes.aCoat.needsUpdate = this.body[k].instanceMatrix.needsUpdate = this.flags[k].needsUpdate = true
      if (f && far) far.body.geometry.attributes.aCoat.needsUpdate = far.body.instanceMatrix.needsUpdate = far.flags.needsUpdate = true
      if (w) this.wheels[k].instanceMatrix.needsUpdate = true
    }
    this.shade.count = this.lit; this.glow.count = this.lit * 6; this.pool.count = this.lit * 2
    this.shade.instanceMatrix.needsUpdate = this.glow.instanceMatrix.needsUpdate = this.pool.instanceMatrix.needsUpdate = true
  }
  /** Everybody on the roads that are not his own stretch, from here to the end of the map. */
  net: Flow | null = null
  /** where the others drive already: x0, z0, x1, z1; and how high the eye is above the streets */
  own: readonly number[] = [0, 0, 0, 0]; above = 0
  get roams() { return !!this.net && this.above < ROAM.high }
  private guests = new Map<number, Car>()
  private since = 0
  /** people on their way over a road somewhere on the map */
  crossers: Block[] = []
  /** how high the road is under a wheel, for somebody about as high as that; null where only the big map knows */
  floor: ((x: number, z: number, y: number) => number | null) | null = null
  join(w: Ways) { this.net = new Flow(w, ROAMING.map((k) => ({ long: SPEC[k].long, v: SPEC[k].v, acc: SPEC[k].acc, big: k === 'bus' }))) }
  private roam(dt: number, about: Block[]) {
    const { net, eye, own, P, X, Y, Z, M } = this; if (!net || !eye) return
    if (this.above > ROAM.high) { net.riders.length = 0; this.guests.clear(); return }
    if ((this.since -= dt) <= 0 && dt > 0) {
      const mine = (x: number, z: number) => x > own[0] && x < own[2] && z > own[1] && z < own[3], new_ = net.riders.length < 8; this.since = new_ ? 0.25 : 0.5
      const pick = () => { let q = Math.random(), i = 0; while (i < ROAMING.length - 1 && (q -= GUESTS[ROAMING[i]][1]) > 0) i++; return this.body[ROAMING[i]] ? i : 0 }
      net.thin(eye.x, eye.z, ROAM.far + 40)
      // far down the road, or where he is not looking; and the first ones anywhere, for there was nobody to be seen yet
      net.fill(eye.x, eye.z, ROAM.far, 70, pick, (x, y, z) => !mine(x, z) && (new_ || Math.hypot(x - eye.x, z - eye.z) > ROAM.far - 45 || (Math.hypot(x - eye.x, z - eye.z) > 30 && !this.sight?.sees(x, y + 1, z, 8))), new_ ? 400 : 30)
    }
    if (dt > 0) net.step(dt, this.crossers.length ? [...about, ...this.crossers] : about); const live = new Set<number>()
    for (const r of net.riders) {
      if (r.x > own[0] && r.x < own[2] && r.z > own[1] && r.z < own[3]) continue
      live.add(r.id); let c = this.guests.get(r.id); if (!c) this.guests.set(r.id, (c = this.guest(r)))
      c.v = r.v; c.s += r.v * dt; c.brake = r.brake; c.sign = r.sign; const k = c.kind, sp = SPEC[k]
      // on the ground everybody walks on, as far as that is known: both axles, evened out a little
      const h = sp.long * 0.3, near = !!this.floor && Math.hypot(r.x - eye.x, r.z - eye.z) < 160, a = near ? this.floor!(r.x + r.dx * h, r.z + r.dz * h, r.y) : null, b = near ? this.floor!(r.x - r.dx * h, r.z - r.dz * h, r.y) : null, ok = a !== null && b !== null && Math.abs((a + b) / 2 - r.y) < 1.5
      const up = ok ? (a + b) / 2 - r.y : 0, tip = ok ? (a - b) / (2 * h) : r.dy, k_ = c.rise === undefined ? 1 : Math.min(1, dt * 9); c.rise = (c.rise ?? up) + (up - (c.rise ?? up)) * k_; c.tip = (c.tip ?? tip) + (tip - (c.tip ?? tip)) * k_
      X.set(r.dx, c.tip, r.dz).normalize(); Z.crossVectors(X, Y.set(0, 1, 0)).normalize(); Y.crossVectors(Z, X); M.makeBasis(X, Y, Z).setPosition(P.set(r.x, r.y + c.rise + 0.02, r.z))
      const now = { x: r.x, z: r.z, v: r.v, kind: LIKE[k], long: sp.long, ax: r.dx, az: r.dz, mine: false }; if (Math.hypot(r.x - eye.x, r.z - eye.z) < 90) this.near.push(now)
      this.jolt?.(c, M, now); this.show(c, M, 0)
    }
    if (this.guests.size > live.size + 30) for (const id of this.guests.keys()) if (!live.has(id)) this.guests.delete(id)
  }
  private guest(r: Rider): Car { const kind = ROAMING[r.make]; return { kind, i: SPEC[kind].n + (r.id % (128 - SPEC[kind].n)), lane: 0, s: 0, v: 0, brake: 0, sign: 0, halt: 0, been: false } }
  /** Everything that belongs to one car, put where the car is. */
  private show(c: Car, M: THREE.Matrix4, steer: number) {
    const sp = SPEC[c.kind], N = this.N, [x0, y0, z0] = [M.elements[12], M.elements[13] + 1.5, M.elements[14]]
    if (this.sight && !this.sight.sees(x0, y0, z0, sp.long / 2 + 12)) return // its headlights reach further than itself
    if (this.put[c.kind] >= room(c.kind) || this.few[c.kind] >= room(c.kind) || !this.body[c.kind] || this.lit >= this.shade.instanceMatrix.count) return
    const j = this.lit++
    if (!this.sight || this.sight.sees(x0, y0, z0, sp.long / 2 + 3)) {
      const thin = this.thin[c.kind], far = thin && this.eye && Math.hypot(x0 - this.eye.x, z0 - this.eye.z) > 48 ? thin : null, i = far ? this.few[c.kind]++ : this.put[c.kind]++, coat = coatOf(c), body = far ? far.body : this.body[c.kind], on = blink(this.time, c.i, c.sign)
      body.geometry.attributes.aCoat.setXYZ(i, coat.r, coat.g, coat.b)
      body.setMatrixAt(i, M); (far ? far.flags : this.flags[c.kind]).setXYZW(i, (c.kind === 'tram' ? (c.i % 2) * 3 : c.i % 6) + 8 * (ALL.indexOf(c.kind) * 128 + c.i), 0.35 + 1.2 * c.brake, on.left, on.right); if (!far) this.glass[c.kind]?.setMatrixAt(i, M)
      // both wheels on one side turn alike, and all but the steered ones differ only by where they are
      const mesh = this.wheels[c.kind]; for (const side of [-1, 1]) for (let k = 0; k < sp.axles.length; k++) {
        if (k < 2) { N.makeRotationZ(-c.s / sp.r); if (side > 0) N.multiply(OVER); /* the rim looks outwards, and both sides roll forwards */ if (steer && !k) N.premultiply(TURN.makeRotationY(steer)); N.premultiply(M) }
        const e = N.elements, m = M.elements, x = sp.axles[k], y = sp.r, z = side * sp.track; e[12] = m[0] * x + m[4] * y + m[8] * z + m[12]; e[13] = m[1] * x + m[5] * y + m[9] * z + m[13]; e[14] = m[2] * x + m[6] * y + m[10] * z + m[14]; mesh.setMatrixAt(this.wheel[c.kind]++, N)
      }
    }
      const h = sp.long / 2
      const flash = c.sign ? blink(this.time, c.i, c.sign) : null, on = !!flash && Math.max(flash.left, flash.right) > 1, side = c.sign < 0 ? -1 : 1
      for (let k = 0; k < 4; k++) { const f = k < 2, s = k % 2 ? 1 : -1, l = f ? sp.lamp : sp.tail, z = f ? 1.5 : 0.7 + 0.5 * c.brake; laid(this.glow, j * 6 + k, M, f ? z : -z, z, z, f ? h : -h, l[1], s * l[0]) }
      for (let k = 4; k < 6; k++) { const f = k < 5, z = on ? 0.6 : 0.0001; laid(this.glow, j * 6 + k, M, f ? z : -z, z, z, f ? h : -h, sp.lamp[1], side * (sp.lamp[0] + 0.2)) }
      laid(this.shade, j, M, sp.long * 1.12, 1, sp.track * 2 + 1.1, 0, 0.035, 0)
      laid(this.pool, j * 2, M, 11, 1, 5, h + 4.4, 0.05, 0); laid(this.pool, j * 2 + 1, M, 4, 1, 3.4, -h - 1, 0.06, 0)
  }
}
