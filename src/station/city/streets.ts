import * as THREE from 'three'
import { load } from '../net'
import type { Sight } from '../placing'
import { fronts, panes, plates, scaffold, walls, type Bay, type Door, type Glow, type Spot, type Town } from './fronts'
import { kerbs, lids, type Line } from './kerb'
import { DAYLIGHT, FIELD, NOISE, sky } from './light'
import { orderAt } from '../placing'
import { CORNER, Parts, STUFF, type Hue } from './parts'
import { roads } from './road'

/** The streets at eye height: shop boards, signs, awnings, coolers, railings, shelters. All of it stands still, so it is put together
 * once, in squares of 64 metres: two calls for each square that is in sight. */

const CELL = 64, FAR = 200, FINE = 80
const VERT = `attribute vec4 way; attribute vec4 hue; varying vec3 w, n; varying vec2 u; varying vec4 h; flat varying float k;
  void main() { w = position; n = way.xyz; k = floor( way.w * 127.0 + 0.5 ); u = uv; h = hue; gl_Position = projectionMatrix * viewMatrix * vec4( position, 1.0 ); }`
const VARY = 'uniform sampler2D uSheet, uMore; uniform float uWalk; varying vec3 w, n; varying vec2 u; varying vec4 h; flat varying float k;', HEAD = `${VARY} ${NOISE} ${DAYLIGHT}`
const on = (s: keyof typeof STUFF) => `k == ${STUFF[s]}.0`
/** `more`: with the second sheet, which only the streets further away have */
const solid = (head: string, more: boolean) => `${head}
  void main() {
    vec3 E = cameraPosition - w; float dist = length( E ); E /= dist; vec3 N = normalize( n ); if ( dot( N, E ) < 0.0 ) N = -N;
    vec3 a = h.rgb * h.rgb, glow = vec3( 0.0 ); float night = smoothstep( 0.05, 0.6, uDusk ), gloss = 0.0, near = smoothstep( 40.0, 8.0, dist );
    vec2 p = abs( N.y ) > 0.6 ? w.xz : vec2( w.x * N.z - w.z * N.x, w.y );
    if ( ${on('sheet')}${more ? ` || ${on('more')}` : ''} ) { vec4 t_ = ${more ? `${on('more')} ? texture2D( uMore, u, -0.4 ) : ` : ''}texture2D( uSheet, u, -0.4 ); a = t_.rgb * h.r * 0.85; glow = t_.rgb * ( 0.3 + 0.7 * t_.rgb ) * t_.a * h.a * mix( 0.10, 1.25, night ); gloss = 0.05; }
    else if ( ${on('metal')} ) { gloss = 0.22; a *= 0.8 + 0.3 * ns( p * 3.0 ); }
    else if ( ${on('cooler')} ) { // the fan behind its rings at the left, the slats beside it
      vec2 q = vec2( ( u.x - 0.36 ) * 1.6, u.y - 0.5 ); float r = length( q ), px = fwidth( u.y ) * 1.5, ring = smoothstep( 0.44 + px, 0.44 - px, r ), wire = mix( 0.45, smoothstep( 0.35, 0.65, abs( fract( r * 15.0 ) - 0.5 ) * 2.0 ), smoothstep( 0.06, 0.02, px ) ); a = mix( a, a * 0.16 + a * 0.55 * wire, ring );
      if ( u.x > 0.72 ) a *= mix( 0.75, 0.45 + 0.6 * step( 0.4, fract( u.y * 13.0 ) ), smoothstep( 0.06, 0.02, px ) ); a *= 0.72 + 0.4 * ns( p * 4.0 ); }
    else if ( ${on('pane')} ) { // a window: its frame, the glass, a curtain or two, and some evenings somebody is in
      vec2 q = fract( u * 8.0 + 1e-4 ), px = fwidth( u * 8.0 ) + 1e-4, id = floor( u * 8.0 + 1e-4 ); float z = h2( id + floor( w.y / 3.3 ) * 7.3 ), bar = min( min( q.x, 1.0 - q.x ) * 1.12, min( min( q.y, 1.0 - q.y ), min( abs( q.x - 0.5 ) * 1.12, abs( q.y - 0.24 ) ) + 0.018 ) ), f_ = smoothstep( 0.036 + px.y, 0.036 - px.y * 0.5, bar );
      vec3 r = reflect( -E, N ); float hide = tall( w.xz + r.xz * 26.0, 4.0 ), sky_ = smoothstep( hide - 12.0, hide + 8.0, w.y + r.y * 26.0 ), fr = 0.10 + 0.90 * pow( 1.0 - max( dot( N, E ), 0.0 ), 5.0 ), cur = step( 0.34, z ) * smoothstep( 0.0, 0.03, abs( q.x - 0.5 ) - 0.10 - 0.36 * fract( z * 7.0 ) );
      vec3 in_ = mix( vec3( 0.018, 0.021, 0.024 ), vec3( 0.20, 0.185, 0.16 ) * ( 0.8 + 0.25 * sin( q.x * 90.0 ) ), cur * 0.75 ); a = mix( in_, a, f_ ); glow = ( 1.0 - f_ ) * fr * ( heaven( vec3( r.x, abs( r.y ), r.z ) ) * mix( 0.22, 1.0, sky_ ) );
      glow += ( 1.0 - f_ ) * step( fract( z * 13.0 ), 0.36 ) * smoothstep( 0.1 + 0.5 * z, 0.25 + 0.55 * z, uDusk ) * mix( vec3( 1.0, 0.60, 0.28 ), vec3( 0.80, 0.90, 1.0 ), step( 0.7, fract( z * 31.0 ) ) ) * ( 0.25 + 0.75 * fract( z * 17.0 ) ) * mix( 1.15, 0.35, q.y ) * mix( 1.0, 0.55, cur ); }
    else if ( ${on('canvas')} ) { float s = step( 0.5, fract( u.x * 16.0 ) ); a = mix( a, vec3( 0.62, 0.60, 0.54 ), s * step( 0.5, h.a ) ) * ( 0.75 + 0.35 * ns( p * 2.3 ) ); glow = a * vec3( 1.0, 0.86, 0.66 ) * 0.34 * night; }
    else if ( ${on('bamboo')} ) { a *= 0.7 + 0.5 * ns( vec2( dot( w, vec3( 3.1, 2.3, 2.7 ) ), 1.0 ) ); a *= 1.0 - 0.4 * step( 0.95, fract( u.y * 9.0 ) ); }
    else if ( ${on('lamp')} ) { a *= 0.6; glow = h.rgb * h.rgb * mix( 0.35, 2.6, night ); }
    else if ( ${on('man')} ) { // red stands, green walks, and blinks before it goes out
      bool red = u.x > 0.5; vec2 q = vec2( fract( u.x * 2.0 ) - 0.5, 0.5 - u.y ); float lit = red ? step( uWalk, 0.01 ) : step( 0.01, uWalk ) * ( uWalk > 0.99 ? 1.0 : step( 0.5, fract( t * 1.6 ) ) );
      float leg = red ? 0.055 : 0.12, m = min( length( q - vec2( 0.0, 0.30 ) ) - 0.085, max( abs( q.x ) - 0.10, abs( q.y - 0.07 ) - 0.14 ) ); m = min( m, max( abs( abs( q.x ) - leg * smoothstep( -0.05, -0.38, q.y ) ) - 0.045, abs( q.y + 0.22 ) - 0.17 ) );
      a = vec3( 0.01 ); glow = h.rgb * h.rgb * smoothstep( 0.02, -0.02, m ) * lit * 2.4; }
    else a *= ( 0.80 + 0.30 * ns( p * vec2( 5.0, 1.1 ) ) ) * ( 1.0 - 0.10 * near * grit( mod( p, 16.0 ) * 70.0 ) );
    vec3 r = reflect( -E, N ), c = a * light( w, N ) + glow; c += heaven( vec3( r.x, abs( r.y ), r.z ) ) * gloss * ( 0.12 + 0.88 * pow( 1.0 - max( dot( N, E ), 0.0 ), 4.0 ) );
    gl_FragColor = vec4( air( c, w ), 1.0 );
  }`
const thin = (head: string) => `${head}
  void main() {
    vec3 E = cameraPosition - w; float dist = length( E ); E /= dist; vec3 N = normalize( n ); if ( dot( N, E ) < 0.0 ) N = -N; vec3 a = h.rgb * h.rgb, c = vec3( 0.0 ); float o = 1.0;
    if ( ${on('bars')} ) { float x = u.x * 21.0, px = fwidth( x ); o = mix( smoothstep( 0.13 + px * 0.6, 0.13 - px * 0.6, abs( fract( x ) - 0.5 ) ), 0.27, smoothstep( 0.45, 0.9, px ) ); a *= 0.9; }
    else if ( ${on('net')} ) { vec2 g = u * vec2( 60.0, 72.0 ), px = fwidth( g ); g = abs( fract( g ) - 0.5 ); o = mix( 0.40 + 0.5 * step( 0.36, max( g.x, g.y ) ), 0.62, smoothstep( 0.25, 0.6, max( px.x, px.y ) ) ) * ( 0.80 + 0.3 * ns( u * 5.0 + w.xz ) ); a *= 0.8 + 0.4 * ns( u * vec2( 3.0, 9.0 ) + w.y ); }
    else if ( ${on('glass')} ) { vec3 r = reflect( -E, N ); float f = 0.05 + 0.95 * pow( 1.0 - max( dot( N, E ), 0.0 ), 5.0 ); c = heaven( vec3( r.x, abs( r.y ), r.z ) ) * f / max( f + 0.10, 0.1 ); o = f + 0.10; a *= 0.2; }
    else if ( ${on('pool')} ) { vec2 q = vec2( ( u.x - 0.5 ) * 2.0, u.y ); o = pow( max( 1e-4, 1.0 - q.x * q.x ), 2.0 ) * pow( max( 1e-4, 1.0 - q.y ), 2.0 ) * 0.42 * smoothstep( 0.1, 0.6, uDusk ); gl_FragColor = vec4( air( a * ( 0.55 + 0.25 * ns( w.xz * 1.7 ) ), w ), o ); return; }
    else if ( ${on('floor')} ) { o = texture2D( uSheet, u ).a * ( 1.0 - 0.75 * smoothstep( 0.50, 0.72, ns( w.xz * 2.3 ) * 0.5 + ns( w.xz * 11.0 ) * 0.5 ) ) * 0.95; a = vec3( 0.66, 0.64, 0.59 ); }
    else { vec2 q = u * 4.0, m = u - ( h.a > 0.5 ? vec2( 0.25 ) : vec2( 0.0 ) ); float e, px = fwidth( u.y ) * 1.5; // an iron lid
      if ( h.a > 0.5 ) { e = 0.25 - length( m ); } else e = min( min( u.x, u.y ), min( 1.0 - u.x, 0.5 - u.y ) ); o = smoothstep( -px, px, e );
      vec2 g = fract( u * 30.0 ); float bump = step( 0.25, g.x ) * step( 0.25, g.y ), rim = smoothstep( 0.022, 0.012, abs( e - 0.03 ) ); a *= mix( 0.62 + 0.6 * bump * smoothstep( 0.02, 0.005, px ), 0.25, rim ); a *= 0.8 + 0.5 * ns( w.xz * 6.0 ); }
    c += a * light( w, N ); gl_FragColor = vec4( air( c, w ), clamp( o, 0.0, 1.0 ) );
  }`

/** One heap of triangles as something to draw, made in small steps. */
export function* heaped(q: Parts, m: THREE.Material): Generator<void, THREE.Mesh<THREE.BufferGeometry, THREE.Material>> {
  // four lists of their own: as four views of one heap the graphics card would be sent the whole heap four times
  const b = q.bytes, n = q.count, from = { f: new Float32Array(b), i: new Int32Array(b) }, f = new Float32Array(n * 3), way = new Int32Array(n), uv = new Int32Array(n), hue = new Int32Array(n), index = n > 65535 ? new Uint32Array(q.index.length) : new Uint16Array(q.index.length)
  for (let i = 0, k = 0; i < n; i++, k += CORNER / 4) { f[i * 3] = from.f[k]; f[i * 3 + 1] = from.f[k + 1]; f[i * 3 + 2] = from.f[k + 2]; way[i] = from.i[k + 3]; uv[i] = from.i[k + 4]; hue[i] = from.i[k + 5]; if (i % 8192 === 8191) yield }
  for (let i = 0; i < index.length; i++) { index[i] = q.index[i]; if (i % 32768 === 32767) yield }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(f, 3)); g.setAttribute('way', new THREE.BufferAttribute(new Int8Array(way.buffer), 4, true)); g.setAttribute('uv', new THREE.BufferAttribute(new Uint16Array(uv.buffer), 2, true)); g.setAttribute('hue', new THREE.BufferAttribute(new Uint8Array(hue.buffer), 4, true)); g.setIndex(new THREE.BufferAttribute(index, 1))
  const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.matrixAutoUpdate = false; return o
}
/** The same at one go. */
export function heap(q: Parts, m: THREE.Material) { const it = heaped(q, m); for (;;) { const r = it.next(); if (r.done) return r.value } }
/** The same surfaces in another light: `day` is what NOISE and DAYLIGHT are here, `dots` sees to where the map stands. */
export const surfaces = (day: string, dots: (s: string) => string) => ({ solid: dots(solid(`${VARY} ${day}`, true)), thin: dots(thin(`${VARY} ${day}`)) })

interface Plan { bays: Bay[]; walls: Spot[]; kerbs: Line[] }
interface Square { solid: THREE.Mesh; thin: THREE.Mesh; box: THREE.Box3 }

/** The light of the shops on the pavement, put into the picture of the light in the streets that everything here reads: brightest at the
 * door, gone after seven metres. */
export function shine(data: Uint8Array, glows: Glow[]) {
  const sum = new Map<number, [number, number, number]>()
  for (const g of glows) for (let a = 0; a <= 7; a += 1) for (let s = -5; s <= 5; s += 1) {
    const x = Math.floor(g.x + g.nx * (a + 0.4) + g.nz * s - FIELD.x), z = Math.floor(g.z + g.nz * (a + 0.4) - g.nx * s - FIELD.z); if (x < 0 || z < 0 || x >= FIELD.w || z >= FIELD.d) continue
    const k = 0.15 / (1 + (a / 2.1) ** 2 + (s / 2.0) ** 2) * (1 - a / 8), i = z * FIELD.w + x, v = sum.get(i) ?? [0, 0, 0]; for (let c = 0; c < 3; c++) v[c] += g.hue[c] * k; sum.set(i, v)
  }
  for (const [i, v] of sum) for (let c = 0; c < 3; c++) { const was = data[i * 4 + c] / 255; data[i * 4 + c] = Math.round(Math.min(1, Math.sqrt(was * was + Math.min(v[c], 0.20))) * 255) }
}

export class Streets {
  root = new THREE.Group()
  doors: Door[] = []
  queues: { x: number; z: number; dx: number; dz: number; turn: number }[] = []
  private squares: Square[] = []
  private u = { uSheet: { value: null as THREE.Texture | null }, uWalk: { value: 0 } }
  private plan = load('/streets/fronts.json').then((r) => r.json() as Promise<Plan>)
  constructor() { this.root.name = 'streets'; this.root.visible = false; this.plan.catch(() => {}) }

  /** What one sees through; it is left out of the street that lies upside down in the wet ground. */
  get fine() { return this.squares.map((s) => s.thin) }
  /** Put everything together. Gives the spots where nobody can stand any more: x, z, how far round. */
  async build(town: Town, lamp: Uint8Array) {
    const plan = await this.plan, cells = new Map<string, Parts>(), at = (x: number, z: number) => { const id = `${Math.floor(x / CELL)} ${Math.floor(z / CELL)}`; let p = cells.get(id); if (!p) cells.set(id, (p = new Parts(new Parts()))); return p }
    const f = fronts(at, plan.bays, town); this.doors = f.doors; shine(lamp, f.glows)
    walls(at, plan.walls, (d) => ({ 120: 0.5, 58: 0.45, 146: 0.45, 101: 0.4, 104: 0.3, 54: 0.35, 47: 0.3 })[d] ?? 0)
    panes(at, plan.walls, (d) => ({ 137: [[0.74, 0.69, 0.60], [0.90, 0.89, 0.85]], 234: [[0.36, 0.36, 0.37], [0.20, 0.20, 0.21]], 120: [[0.62, 0.58, 0.52], [0.72, 0.72, 0.70]], 190: [[0.58, 0.52, 0.45], [0.26, 0.24, 0.22]], 150: [[0.52, 0.53, 0.55], [0.22, 0.23, 0.25]] } as Record<number, [Hue, Hue]>)[d], f.big)
    const k = kerbs(at, plan.kerbs, town); this.queues = k.queues; lids(at, town, [-235, -96, 300, 28], 150)
    // the house that is being mended: the west side of the big hotel by the wide road
    plates(at); const x = 113.9, z = -76; scaffold(at(x, z).at(x, town.level(x - 1, z), z, -Math.PI / 2 - 0.055), 21, 4.9, 24)
    const hard = new THREE.ShaderMaterial({ uniforms: { ...sky, ...this.u }, vertexShader: VERT, fragmentShader: solid(HEAD, false), side: THREE.DoubleSide }), sheer = new THREE.ShaderMaterial({ uniforms: { ...sky, ...this.u }, vertexShader: VERT, fragmentShader: thin(HEAD), side: THREE.DoubleSide, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 })
    for (const p of cells.values()) {
      const make = (q: Parts, m: THREE.Material) => { const o = heap(q, m); this.root.add(o); return o }
      const s = make(p, hard), t = make(p.clear!, sheer); t.renderOrder = 4; s.geometry.computeBoundingBox(); const box = s.geometry.boundingBox!.clone(); if (p.clear!.count) { t.geometry.computeBoundingBox(); box.union(t.geometry.boundingBox!) } this.squares.push({ solid: s, thin: t, box })
    }
    return [...f.solid, ...k.solid]
  }
  /** The pictures come after the houses: until then it is all left out, and the shops have the boards that are painted on. */
  async dress(picture: (url: string, sharp: number) => Promise<THREE.Texture>, ready: (o: THREE.Object3D) => Promise<unknown>) {
    const [sheet, road] = await Promise.all([picture('/streets/boards.ktx2', 8), picture('/streets/road.ktx2', 8)]); if (matchMedia('(hover: none) and (pointer: coarse)').matches) for (const x of [sheet, road]) if (x.mipmaps!.length > 1) { x.mipmaps!.shift(); const i = x.image as { width: number; height: number }; x.image = { width: i.width >> 1, height: i.height >> 1 } } // half the size is enough on a phone
    this.u.uSheet.value = sheet; roads.uRoad.value = road; roads.uRoads.value = 1
    await ready(this.root); this.root.visible = true
  }
  /** the sheet of signs, once it is here */
  get sheet() { return this.u.uSheet.value }
  private green = 0
  /** `walk`: may people cross? The green man starts to blink after nine seconds. */
  step(cam: THREE.Vector3, sight: Sight, walk: boolean, dt: number) {
    this.green = walk ? this.green + dt : 0; this.u.uWalk.value = !walk ? 0 : this.green < 9 ? 1 : 0.5
    for (const s of this.squares) { const d = s.box.distanceToPoint(cam), in_ = d < FAR && sight.box(s.box); s.solid.visible = in_; s.solid.renderOrder = orderAt(d); s.thin.visible = in_ && d < FINE }
  }
}

