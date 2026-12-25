import * as THREE from 'three'
import { gunzipSync } from 'three/examples/jsm/libs/fflate.module.js'
import { BRONZE, COMMON, SEAT, SKY } from './dawn'
import { ease as effort } from './engine'
import { SOLID } from './placing'
import { Bag, breath, dice, hue, type Three } from './night'
import { along, BUDDHA, cabin, GAP, HANG, heading, LENGTH, MARKS, off, POSTS, read, HOURS, rope, SIDE, spot, SUN, veil } from './cableway'

/** What is seen from the cable car: the true hills of the island with the line's true towers, the bay and the airport,
 * the trail under the ropes, the sea of cloud, and the plateau with the village and the Buddha.
 *
 * The world is built where it really lies (x west, z north, metres) and moved past the cabin, which stays put: so the
 * people in it stand still, and nothing far away is drawn with big, coarse numbers. */

const BASE = 140, TOP = 226 // the cloud lies between these heights
const GROUND = 0, HOUSE = 1, ROOF = 2, GLOW = 3, ROPE = 4, STEEL = 5, PATH = 6, HULL = 7, PANE = 8
const EAST = (115 * Math.PI) / 180 // the bearing the sun rises on here in late December

const WORLD = `
  uniform vec3 eye, off; uniform float cloud, bright; uniform sampler2D grain;
  #define cameraPosition ( eye - off )
  ${COMMON.replace('vec3 air(', 'vec3 clear_(')}
  // over the land, not over the bay: there the sky is open
  float land( vec2 p ) { return smoothstep( -900.0, 500.0, dot( p - vec2( -1450.0, 1850.0 ), vec2( 0.70, -0.71 ) ) ); }
  vec3 mist( vec3 v ) {
    vec3 shade = mix( vec3( 0.050, 0.060, 0.118 ), vec3( 0.290, 0.290, 0.390 ), up ), glow = mix( vec3( 0.20, 0.095, 0.105 ), vec3( 1.02, 0.640, 0.430 ), up );
    return mix( shade, glow, clamp( bright * 0.55 + 0.5 * pow( max( dot( v, S ), 0.0 ), 3.0 ) * bright, 0.0, 1.0 ) );
  }
  // how much cloud lies between the eye and a point
  float within( vec3 p, float d ) {
    float a = min( eye.y, p.y ), b = max( eye.y, p.y ), k = b - a < 0.5 ? step( ${BASE}.0, a ) * step( a, ${TOP}.0 ) : max( 0.0, min( b, ${TOP}.0 ) - max( a, ${BASE}.0 ) ) / ( b - a );
    return k * d * 0.011 * land( p.xz );
  }
  vec3 air( vec3 c, vec3 q ) {
    vec3 p = q + off, r = p - eye; float d = length( r ); vec3 v = r / d;
    c = mix( c, sky( normalize( vec3( v.x, max( v.y, 0.0 ) * 0.4 + 0.02, v.z ) ) ), ( 1.0 - exp( -d * 0.000085 ) ) * 0.9 );
    return mix( c, mist( v ), 1.0 - exp( -within( p, d ) - max( 0.0, d - 3.0 ) * cloud * 0.35 ) );
  }`

/** What every surface out there asks first: does the sun reach it over the hills, and is the cabin's own shadow on it? */
const SHINE = `
  uniform vec3 cab; uniform float high;
  float lit( float rim, vec3 p ) {
    vec3 r = p - cab; float a = -dot( r, S ), o = length( r + S * a ), wide = 2.0 + a * 0.0045;
    return smoothstep( rim - 0.010, rim + 0.026, high ) * ( 1.0 - 0.62 * step( 0.0, a ) * smoothstep( wide, wide * 0.45, o ) );
  }`

interface Grid { w: number; h: number; step: number; x: number; z: number; y: Float32Array; c: Uint8ClampedArray }
const GRIDS = { near: { w: 561, h: 541, step: 10, x: 2800, z: 2600 }, mid: { w: 581, h: 621, step: 25, x: 7500, z: 7500 }, far: { w: 259, h: 381, step: 100, x: 9500, z: 25000 } }
interface Lines { trail: number[][]; build: number[][]; run: number[][]; term: number[][]; bridge: number[][] }

const picture = async (url: string) => {
  const im = new Image(); im.src = url; await im.decode()
  const c = document.createElement('canvas'); c.width = im.width; c.height = im.height
  const g = c.getContext('2d', { willReadFrequently: true })!; g.drawImage(im, 0, 0)
  return g.getImageData(0, 0, c.width, c.height).data
}
const raw = async (url: string) => {
  const r = await fetch(url); if (!r.ok) throw new Error(`${url} ${r.status}`)
  const b = new Uint8Array(await r.arrayBuffer())
  return b[0] === 0x1f && b[1] === 0x8b ? gunzipSync(b) : b // a server may have unpacked it already
}

/** Noise that repeats without a seam: soft lumps, tree tops, fine grain, and a number for each tree. */
async function grain() {
  const N = 512, d = new Uint8Array(N * N * 4), r = dice(7), soft = (cells: number) => {
    const g = Float32Array.from({ length: cells * cells }, () => r())
    return (x: number, y: number) => { const a = (x / N) * cells, b = (y / N) * cells, i = Math.floor(a), j = Math.floor(b), u = a - i, v = b - j, s = u * u * (3 - 2 * u), t = v * v * (3 - 2 * v), q = (m: number, n: number) => g[(n % cells) * cells + (m % cells)]; return (q(i, j) * (1 - s) + q(i + 1, j) * s) * (1 - t) + (q(i, j + 1) * (1 - s) + q(i + 1, j + 1) * s) * t }
  }
  const lumps = [soft(8), soft(16), soft(32), soft(64)], fine = [soft(64), soft(128), soft(256)], T = 44, seed = Float32Array.from({ length: T * T * 3 }, () => r())
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const o = (y * N + x) * 4, a = (x / N) * T, b = (y / N) * T, i = Math.floor(a), j = Math.floor(b); let best = 9, who = 0
      for (let m = -1; m <= 1; m++) for (let n = -1; n <= 1; n++) { const c = (((j + n + T) % T) * T + ((i + m + T) % T)) * 3, e = Math.hypot(i + m + 0.15 + 0.7 * seed[c] - a, j + n + 0.15 + 0.7 * seed[c + 1] - b) / (0.75 + 0.45 * seed[c + 2]); if (e < best) { best = e; who = seed[c + 2] } }
      d[o] = 255 * (lumps[0](x, y) * 0.5 + lumps[1](x, y) * 0.27 + lumps[2](x, y) * 0.15 + lumps[3](x, y) * 0.08); d[o + 1] = 255 * Math.sqrt(Math.max(0, 1 - best * best)); d[o + 2] = 255 * (fine[0](x, y) * 0.5 + fine[1](x, y) * 0.3 + fine[2](x, y) * 0.2); d[o + 3] = 255 * who
    }
    if (y % 64 === 63) await breath()
  }
  const t = new THREE.DataTexture(d, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true
  return t
}

/** A sprig of leaves, grey: how bright, which way each one leans, and where there is none. */
function sprig() {
  const c = document.createElement('canvas'), r = dice(41), N = 256; c.width = c.height = N; const g = c.getContext('2d')!
  for (let i = 0; i < 230; i++) {
    const a = r() * 6.28, d = Math.sqrt(r()) * 100, x = N / 2 + Math.cos(a) * d, y = N / 2 + Math.sin(a) * d, l = 13 + r() * 13, k = i / 230, v = Math.round(60 + 150 * k * (0.7 + 0.3 * r()) + 30 * r()), way = a + (r() - 0.5) * 1.8
    g.save(); g.translate(x, y); g.rotate(way); g.fillStyle = `rgb(${v} ${Math.round(127 + 110 * Math.cos(way))} ${Math.round(127 + 110 * Math.sin(way))})`
    g.beginPath(); g.moveTo(-l, 0); g.quadraticCurveTo(0, -l * 0.62, l, 0); g.quadraticCurveTo(0, l * 0.62, -l, 0); g.fill(); g.restore()
  }
  const t = new THREE.CanvasTexture(c); t.anisotropy = 4; return t
}
/** A tree top of the kind that covers these hills: a dark heart with leaves all round it. */
function crown(cards: number, wide: number) {
  const p: number[] = [], n: number[] = [], k: number[] = [], x: number[] = [], r = dice(cards), core = new THREE.IcosahedronGeometry(1, 1), q = core.getAttribute('position')
  for (let i = 0; i < q.count; i++) { p.push(q.getX(i) * 0.74, q.getY(i) * 0.74, q.getZ(i) * 0.74); n.push(q.getX(i), q.getY(i), q.getZ(i)); k.push(0, 0, -1); x.push(i) }
  const d = new THREE.Vector3(), u = new THREE.Vector3(), v = new THREE.Vector3(), m = new THREE.Vector3()
  for (let i = 0; i < cards; i++) {
    const y = 1 - 1.55 * ((i + 0.5) / cards), a = i * 2.39996, w = Math.sqrt(1 - y * y); d.set(Math.cos(a) * w, y, Math.sin(a) * w)
    m.set(d.x + (r() - 0.5) * 1.3, d.y + (r() - 0.5) * 1.3, d.z + (r() - 0.5) * 1.3).normalize(); u.set(r() - 0.5, r() - 0.5, r() - 0.5).cross(m).normalize(); v.crossVectors(m, u)
    const s = wide * (0.42 + 0.2 * r()), f = 0.72 + 0.26 * r(), o = p.length / 3, own = r() * 0.99
    for (const [e, g] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { p.push(d.x * f + (u.x * e + v.x * g) * s, d.y * f + (u.y * e + v.y * g) * s, d.z * f + (u.z * e + v.z * g) * s); n.push(d.x + (u.x * e + v.x * g) * s * 0.7, d.y + (u.y * e + v.y * g) * s * 0.7, d.z + (u.z * e + v.z * g) * s * 0.7); k.push((e + 1) / 2, (g + 1) / 2, own) }
    x.push(o, o + 1, o + 2, o, o + 2, o + 3)
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('card', new THREE.Float32BufferAttribute(k, 3)); g.setIndex(x); return g
}

const SOLID_V = `attribute vec3 color; attribute vec4 look; varying vec3 w; varying vec3 n; varying vec3 c; varying vec2 u; flat varying vec4 k; uniform vec3 eye;
  void main() { w = position; n = normal; c = color; u = uv; k = look; if ( look.x == ${ROPE}.0 ) w += normal * max( 0.0, distance( position, eye ) * 0.00055 - 0.03 ); gl_Position = projectionMatrix * modelViewMatrix * vec4( w, 1.0 ); }`
const SOLID_F = `varying vec3 w; varying vec3 n; varying vec3 c; varying vec2 u; flat varying vec4 k; ${WORLD} ${SHINE}
  void main() {
    int kind = int( k.x + 0.5 ); vec3 N = normalize( n ), E = normalize( cameraPosition - w ), a = c; if ( dot( N, E ) < 0.0 ) N = -N; float night = dark(), d = distance( w, eye );
    if ( kind == ${GLOW} ) { gl_FragColor = vec4( air( c * ( k.y > 0.5 ? 1.0 : 0.10 + night ), w ), 1.0 ); return; }
    vec3 more = vec3( 0.0 );
    if ( kind == ${HOUSE} ) { // windows: more of them are lit the darker it is
      bool village = k.y > 1.5; vec2 b = u / ( village ? vec2( 4.6, 3.4 ) : vec2( 3.3, 3.1 ) ), i = floor( b ), f = fract( b ); float r = h1( i + k.y * 17.0 ), pane = step( 0.22, f.x ) * step( f.x, 0.78 ) * step( 0.30, f.y ) * step( f.y, 0.82 ) * step( abs( N.y ), 0.5 ), seen = 1.0 - smoothstep( 1200.0, 3600.0, d ); if ( village ) pane = step( abs( N.y ), 0.5 ) * ( u.y < 7.2 ? step( 0.09, f.x ) * step( f.x, 0.91 ) * step( u.y, 6.6 ) : step( 0.34, f.x ) * step( f.x, 0.66 ) * step( 0.28, f.y ) * step( f.y, 0.74 ) );
      a = mix( a, vec3( 0.05, 0.06, 0.07 ), pane * 0.8 * seen + ( 1.0 - seen ) * 0.25 ); more = mix( vec3( 1.0, 0.72, 0.40 ), vec3( 0.80, 0.90, 1.0 ), step( 0.78, h1( i + 3.0 ) ) ) * night * mix( 0.10, pane * step( 0.66, r ) * 0.85, seen );
    } else if ( kind == ${ROOF} ) { a *= 0.72 + 0.4 * smoothstep( 0.2, 0.8, abs( fract( u.x / 0.42 ) - 0.5 ) * 2.0 ) * ( 1.0 - smoothstep( 120.0, 420.0, d ) ) + 0.14; }
    else if ( kind == ${PATH} ) a *= 0.75 + 0.5 * texture2D( grain, w.xz * 0.05 ).b;
    float s = lit( k.w, w );
    vec3 g = fill( N ) + sun() * max( dot( N, S ), 0.0 ) * s * k.z; vec3 o = a * g + more;
    if ( kind == ${STEEL} || kind == ${HULL} || kind == ${PANE} ) { vec3 R = reflect( -E, N ); float fr = 0.05 + 0.7 * pow( 1.0 - max( dot( N, E ), 0.0 ), 5.0 ); o += ( sky( R ) * 0.8 + sun() * 1.6 * s * pow( max( dot( R, S ), 0.0 ), 40.0 ) ) * ( kind == ${PANE} ? fr + 0.12 : fr * 0.5 ); }
    gl_FragColor = vec4( air( o, w ), 1.0 );
  }`

export class Cableway {
  /** the world outside, moved past the cabin */
  root = new THREE.Group()
  readonly box = {
    t: { value: 0 }, up: { value: 0 }, S: { value: new THREE.Vector3(0, 1, 0) }, eye: { value: new THREE.Vector3() }, off: { value: new THREE.Vector3() },
    cloud: { value: 0 }, bright: { value: 0 }, grain: { value: null as THREE.Texture | null }, land_: { value: null as THREE.Texture | null }, cab: { value: new THREE.Vector3() }, high: { value: 0 },
  }
  private g = {} as Record<keyof typeof GRIDS, Grid>
  private lines!: Lines
  private r = dice(23)
  private solid!: THREE.ShaderMaterial
  private groves: { m: THREE.Mesh; at: THREE.Vector3; near: boolean }[] = []
  private others!: THREE.InstancedMesh
  private puffs!: THREE.Mesh
  private planes: { o: THREE.Object3D; way: (t: number) => { x: number; y: number; z: number; a: number; tip: number } }[] = []
  /** how far each thing was built from the trail, for the trees to keep clear of it */
  private bare = new Set<string>()
  private slim = new Set<string>()

  async load() {
    const [land, near, mid, far, lines, tops] = await Promise.all([raw('/station/cable/land.bin'), picture('/station/cable/near.webp'), picture('/station/cable/mid.webp'), picture('/station/cable/far.webp'), fetch('/station/cable/lines.json').then((q) => q.json() as Promise<Lines>), grain()])
    this.box.grain.value = tops; this.lines = lines
    let o = 0
    for (const [name, c] of [['near', near], ['mid', mid], ['far', far]] as const) {
      const q = GRIDS[name], n = q.w * q.h, y = new Float32Array(n); let v = 0, first = 0
      for (let i = 0; i < n; i++) { const z = land[o + i] | (land[o + n + i] << 8), d = (z >>> 1) ^ -(z & 1); if (i % q.w === 0) { first += d; v = first } else v += d; y[i] = v / 20 }
      o += n * 2; this.g[name] = { ...q, y, c }; await breath()
    }
    const m = this.g.mid, t = new THREE.DataTexture(Uint16Array.from(m.y, (v) => THREE.DataUtils.toHalfFloat(v)), m.w, m.h, THREE.RedFormat, THREE.HalfFloatType); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; this.box.land_.value = t
  }
  async build(statue: THREE.BufferGeometry[]) {
    this.solid = new THREE.ShaderMaterial({ uniforms: this.box, vertexShader: SOLID_V, fragmentShader: SOLID_F, side: THREE.DoubleSide })
    this.sky(); this.sea(); await this.hills()
    const B = new Bag()
    for (const j of [() => this.line(B), () => this.trail(B), () => this.town(B), () => this.airport(B), () => this.bridge(B), () => this.halls(B), () => this.shrine(B)]) { j(); await breath() }
    this.add(B.mesh(this.solid)).frustumCulled = false
    await this.forest(); this.cabins(); this.walkers(); await this.cattle(); this.lamps(); this.jets(); this.clouds(); this.bronze(statue)
    this.root.traverse((q) => q.layers.set(SOLID)) // not drawn again for a mirror that is not there
  }
  private add<T extends THREE.Object3D>(o: T) { this.root.add(o); return o }

  // -------------------------------------------------------------- the ground
  private grid(x: number, z: number, room = 0) {
    for (const k of ['near', 'mid', 'far'] as const) { const g = this.g[k], a = (g.x - x) / g.step, b = (g.z - z) / g.step; if (a > room && b > room && a < g.w - 1 - room && b < g.h - 1 - room) return g }
    return null
  }
  /** How high the land is. Below nothing it is the sea. */
  ground(x: number, z: number) {
    const g = this.grid(x, z); if (!g) return -4
    const a = (g.x - x) / g.step, b = (g.z - z) / g.step, i = Math.floor(a), j = Math.floor(b), u = a - i, v = b - j, y = g.y, o = j * g.w + i
    return (y[o] * (1 - u) + y[o + 1] * u) * (1 - v) + (y[o + g.w] * (1 - u) + y[o + g.w + 1] * u) * v
  }
  /** What grows there, and how high the hills stand towards the sunrise, seen from there. */
  cover(x: number, z: number) {
    const g = this.grid(x, z); if (!g) return { wood: 0, rim: 0, town: 0, dry: 0 }
    const o = (Math.round((g.z - z) / g.step) * g.w + Math.round((g.x - x) / g.step)) * 4, c = g.c, b = c[o + 2]
    return { wood: c[o] / 255, rim: (c[o + 1] / 255) ** 2 * 0.5, town: b > 126 ? (b - 128) / 127 : 0, dry: b > 126 ? 0.2 : b / 120 }
  }
  private async hills() {
    const EDGE = 3200, C = 16
    const leaves = (x: number, z: number, s: number, put: (x: number, z: number, s: number) => void) => {
      const [d] = off(x + s / 2, z + s / 2), want = Math.max(10, (d - s * 0.7) * 0.019)
      if (s / C > want * 1.01) { const h = s / 2; for (const [a, b] of [[0, 0], [h, 0], [0, h], [h, h]]) leaves(x + a, z + b, h, put) } else put(x, z, s)
    }
    const m = new THREE.ShaderMaterial({ uniforms: this.box,
      vertexShader: 'attribute vec4 cov; varying vec3 w; varying vec3 n; varying vec4 q; void main() { w = position; n = normal; q = cov; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }',
      fragmentShader: `varying vec3 w; varying vec3 n; varying vec4 q; ${WORLD} ${SHINE}
        void main() {
          if ( w.y < 0.02 ) discard; // the sea is drawn already, and lies below everything
          float d = distance( w, eye ), rim = q.y * q.y * 0.5; vec3 N = normalize( n ), E = normalize( eye - w );
          vec2 p = w.xz / 330.0; vec4 a = texture2D( grain, p ), b = texture2D( grain, p * 0.21 + 0.3 ), e = texture2D( grain, p * 6.3 );
          float wood = smoothstep( 0.36, 0.62, q.x + ( a.r - 0.5 ) * 0.9 + ( b.r - 0.5 ) * 0.35 ), town = q.z, bare = smoothstep( 0.55, 1.0, 1.0 - N.y + q.w * 0.30 + ( b.r - 0.5 ) * 0.5 );
          // tree tops: each one a dome, its own green
          vec2 h = vec2( 1.0 / 512.0, 0.0 ); float up_ = a.g; vec2 dome = vec2( up_ - texture2D( grain, p + h.xy ).g, up_ - texture2D( grain, p + h.yx ).g );
          vec3 leaf = mix( vec3( 0.020, 0.042, 0.016 ), vec3( 0.062, 0.088, 0.026 ), a.a * 0.75 + e.b * 0.35 ) * ( 0.30 + 0.95 * up_ );
          vec3 grass = mix( mix( vec3( 0.078, 0.092, 0.034 ), vec3( 0.170, 0.128, 0.058 ), clamp( q.w * 0.9 + ( b.b - 0.5 ) * 0.7, 0.0, 1.0 ) ), vec3( 0.045, 0.062, 0.024 ), smoothstep( 0.52, 0.66, a.r ) * 0.7 ) * ( 0.66 + 0.7 * e.b );
          vec4 z_ = texture2D( grain, w.xz * 0.0125 + a.r * 0.06 ); float brush = smoothstep( 0.35, 0.60, q.x * 0.75 + ( e.r - 0.5 ) * 0.9 + 0.12 ) * ( 1.0 - wood * 0.4 ) * ( 1.0 - smoothstep( 260.0, 700.0, d ) );
          grass = mix( grass, mix( vec3( 0.026, 0.044, 0.016 ), vec3( 0.070, 0.082, 0.028 ), z_.a ) * ( 0.25 + 1.0 * z_.g ) * ( 0.75 + 0.5 * e.b ), brush ); float close_ = 1.0 - smoothstep( 220.0, 620.0, d ); leaf *= mix( 1.0, ( 0.22 + 0.95 * z_.g ) * ( 0.70 + 0.5 * z_.a ), close_ ); grass *= mix( vec3( 1.0 ), vec3( 0.92, 0.80, 0.86 ), close_ ); vec3 rock = mix( vec3( 0.110, 0.098, 0.086 ), vec3( 0.190, 0.168, 0.142 ), e.r ) * ( 0.6 + 0.7 * e.b );
          vec3 c = mix( mix( grass, rock, bare * 0.75 ), leaf, wood ); c = mix( c, vec3( 0.125, 0.120, 0.115 ) * ( 0.6 + 0.8 * a.b ), town * 0.85 );
          N = normalize( N + vec3( dome.x, 0.0, dome.y ) * wood * 3.4 + ( vec3( e.b - 0.5, 0.0, e.r - 0.5 ) * 0.42 + vec3( z_.g - texture2D( grain, w.xz * 0.0125 + a.r * 0.06 + h.xy ).g, 0.0, z_.g - texture2D( grain, w.xz * 0.0125 + a.r * 0.06 + h.yx ).g ) * 2.6 * max( brush, close_ * wood ) ) * ( 1.0 - wood * ( 1.0 - close_ ) ) + vec3( b.r - 0.5, 0.0, b.b - 0.5 ) * 0.30 );
          float s = lit( rim, w ), l = max( dot( N, S ) * 0.85 + 0.15 * wood, 0.0 ), thru = pow( max( dot( -E, S ), 0.0 ), 3.0 ) * wood * 0.35;
          vec3 o = c * ( fill( N ) * 1.15 + sun() * ( l + thru ) * s );
          vec2 i = floor( w.xz / 26.0 ), f = fract( w.xz / 26.0 ) - 0.5; float lamp = step( 0.60, h1( i ) ) * town * dark(); // streets before dawn
          o += vec3( 1.0, 0.66, 0.32 ) * lamp * mix( 0.03, 0.55 * exp( -dot( f, f ) * 150.0 ), 1.0 - smoothstep( 900.0, 3000.0, d ) );
          gl_FragColor = vec4( air( o, w ), 1.0 );
        }` })
    for (let tx = -16300; tx < 9500; tx += EDGE) for (let tz = -13000; tz < 25000; tz += EDGE) {
      const pos: number[] = [], cov: number[] = [], nor: number[] = [], idx: number[] = []
      leaves(tx, tz, EDGE, (x, z, s) => {
        const c = s / C, e = Math.max(6, c * 0.75), y: number[] = []; let dry = false
        for (let j = 0; j <= C; j++) for (let i = 0; i <= C; i++) { const v = this.ground(x + i * c, z + j * c); y.push(v); dry ||= v > 0.3 }
        if (!dry) return
        const o = pos.length / 3, vert = (i: number, j: number, down: number) => {
          const X = x + i * c, Z = z + j * c, v = y[j * (C + 1) + i], q = this.cover(X, Z), a = this.ground(X - e, Z) - this.ground(X + e, Z), b = this.ground(X, Z - e) - this.ground(X, Z + e), l = Math.hypot(a, 2 * e, b)
          let Y = v
          if (v < 3) { const f = Math.max(10, c); Y = 0; for (const j of [-f, 0, f]) for (const i of [-f, 0, f]) { const q = this.ground(X + i, Z + j); Y += (q <= 0 ? -3 : Math.min(q, 4)) / 9 } } // the shore, without the steps of the grid
          pos.push(X, Y - down, Z); nor.push(Math.round((a / l) * 127), Math.round((2 * e / l) * 127), Math.round((b / l) * 127), 0); cov.push(q.wood * 255, Math.sqrt(Math.min(1, q.rim * 2)) * 255, q.town * 255, q.dry * 255)
        }
        for (let j = 0; j <= C; j++) for (let i = 0; i <= C; i++) vert(i, j, 0)
        for (let j = 0; j < C; j++) for (let i = 0; i < C; i++) { const a = j * (C + 1) + i; if (Math.max(y[a], y[a + 1], y[a + C + 1], y[a + C + 2]) <= 0) continue; const k = o + a; idx.push(k, k + C + 1, k + 1, k + 1, k + C + 1, k + C + 2) }
        // a skirt round each piece, so no sky shows between a fine piece and a coarse one
        const ring: [number, number][] = []; for (let i = 0; i < C; i++) ring.push([i, 0]); for (let j = 0; j < C; j++) ring.push([C, j]); for (let i = C; i > 0; i--) ring.push([i, C]); for (let j = C; j > 0; j--) ring.push([0, j])
        const low = pos.length / 3; for (const [i, j] of ring) vert(i, j, c * 0.9)
        ring.forEach(([i, j], n) => { const m_ = (n + 1) % ring.length, [p, q] = ring[m_], a = o + j * (C + 1) + i, b = o + q * (C + 1) + p; if (Math.max(y[j * (C + 1) + i], y[q * (C + 1) + p]) <= 0) return; idx.push(a, b, low + n, b, low + m_, low + n) })
      })
      if (!idx.length) continue
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(nor), 4, true)); g.setAttribute('cov', new THREE.BufferAttribute(new Uint8Array(cov), 4, true)); g.setIndex(idx); g.computeBoundingSphere()
      this.add(new THREE.Mesh(g, m)).renderOrder = -1; await breath()
    }
  }

  // -------------------------------------------------------------- the forest under the line
  private async forest() {
    const near = new Map<string, number[]>(), r = this.r, seen: [number, number][] = [[2060, 3080], [3700, 4980], [5060, LENGTH + 260]]
    for (let s = 2060; s < LENGTH + 260; s += 5) {
      if (!seen.some(([a, b]) => s >= a && s <= b)) continue
      const q = Math.min(s, LENGTH), [cx, cz] = spot(q), a = heading(q), over = s - q
      for (let o = -300; o <= 300; o += 5) {
        const x = cx + Math.cos(a) * o + Math.sin(a) * over + (r() - 0.5) * 5, z = cz - Math.sin(a) * o + Math.cos(a) * over + (r() - 0.5) * 5, far = Math.abs(o)
        if (r() < THREE.MathUtils.smoothstep(far, 170, 300) || (this.bare.has(`${Math.round(x / 4)},${Math.round(z / 4)}`) || this.slim.has(`${Math.round(x / 2)},${Math.round(z / 2)}`))) continue
        const c = this.cover(x, z), y = this.ground(x, z); if (y < 1.5 || c.town > 0.05 && r() < 0.93) continue
        const lush = THREE.MathUtils.clamp(c.wood * 1.3 - 0.35 - c.dry * 0.6 + (Math.sin(x * 0.021 + 1) + Math.sin(z * 0.026 + x * 0.008)) * 0.16, 0, 1), roll = r()
        let size: number, kind = 0
        if (roll < lush * 0.98) size = 2.0 + 2.2 * r() ** 1.6 * (0.55 + 0.45 * lush); else if (roll < lush + 0.42) size = 0.6 + 1.2 * r(); else if (roll > 0.992) { size = 0.4 + 1.2 * r() ** 2; kind = 1 } else continue
        const key = `${Math.floor(s / 90)}:${far < 78 ? 0 : o < 0 ? 1 : 2}`; let list = near.get(key); if (!list) near.set(key, (list = []))
        list.push(x, y + size * (kind ? 0.1 : 0.55), z, size, size * (kind ? 0.6 : 0.72 + r() * 0.4), r() * 6.28, kind, Math.sqrt(Math.min(1, c.rim * 2)))
      }
      if (s % 200 === 0) await breath()
    }
    const fine = crown(64, 0.62), rough = crown(20, 0.95), leaves = sprig()
    const mat = () => new THREE.ShaderMaterial({ uniforms: { ...this.box, leaves: { value: leaves } }, side: THREE.DoubleSide,
      vertexShader: `attribute vec4 spot, size; attribute vec3 card; varying vec3 w; varying vec3 o; varying vec3 q; varying vec3 k; uniform float t; void main() {
        float a = cos( size.y ), b = sin( size.y ), rock = size.z, leafy = step( 0.0, card.z ); vec3 p = position;
        p *= 1.0 + 0.16 * sin( normal.x * 3.6 + size.y ) * sin( normal.y * 3.1 + size.y * 2.0 ) + 0.10 * sin( normal.z * 5.4 + size.y * 3.0 ) * cos( normal.x * 4.7 + size.y );
        if ( rock > 0.5 ) p = leafy > 0.5 ? vec3( 0.0 ) : p * 1.25;
        p = vec3( p.x * a + p.z * b, p.y, p.z * a - p.x * b ); o = vec3( normal.x * a + normal.z * b, normal.y, normal.z * a - normal.x * b );
        w = p * vec3( spot.w, size.x, spot.w ) + spot.xyz; w.xz += leafy * 0.05 * sin( t * 1.6 + w.x * 0.35 + card.z * 6.0 ); q = size.yzw; k = card; gl_Position = projectionMatrix * modelViewMatrix * vec4( w, 1.0 ); }`,
      fragmentShader: `varying vec3 w; varying vec3 o; varying vec3 q; varying vec3 k; uniform sampler2D leaves; ${WORLD} ${SHINE}
        void main() {
          vec3 K = normalize( o ), E = normalize( eye - w ), c; float tint = fract( q.x * 7.0 ), leafy = step( 0.0, k.z ), l = 0.10, d = distance( w, eye );
          if ( leafy > 0.5 ) { vec4 a = texture2D( leaves, k.xy ); if ( a.a < 0.42 - 0.12 * smoothstep( 60.0, 300.0, d ) ) discard; l = 0.35 + 0.90 * a.r; K = normalize( K + vec3( a.g - 0.5, 0.0, a.b - 0.5 ) * 1.1 ); }
          c = mix( vec3( 0.026, 0.048, 0.017 ), vec3( 0.088, 0.104, 0.032 ), clamp( tint * 0.65 + 0.35 * fract( k.z * 7.3 ), 0.0, 1.0 ) ); if ( tint > 0.97 ) c = mix( c, vec3( 0.105, 0.066, 0.030 ), 0.6 ); else if ( tint < 0.10 ) c = mix( c, vec3( 0.082, 0.090, 0.040 ), 0.6 );
          if ( q.y > 0.5 ) { vec4 b = texture2D( grain, ( abs( K.y ) > 0.6 ? w.xz : abs( K.x ) > abs( K.z ) ? w.zy : w.xy ) * 0.06 ); c = vec3( 0.150, 0.135, 0.118 ) * ( 0.55 + 0.8 * b.b ); K = normalize( K + 0.7 * vec3( b.r - 0.5, b.b - 0.5, b.g - 0.5 ) ); }
          else c *= l * ( 0.30 + 0.80 * smoothstep( -0.6, 0.8, o.y ) );
          float s = lit( q.z * q.z * 0.5, w ), thru = pow( max( dot( -E, S ), 0.0 ), 3.0 ) * leafy;
          gl_FragColor = vec4( air( c * ( fill( K ) * 1.25 + sun() * s * ( max( dot( K, S ) * 0.75 + 0.25, 0.0 ) + thru * 1.2 ) ), w ), 1.0 );
        }` })
    const green = mat()
    for (const [key, l] of near) {
      const close = key.endsWith(':0'), g = new THREE.InstancedBufferGeometry(), src = close ? fine : rough, n = l.length / 8, sp = new Float32Array(n * 4), sz = new Float32Array(n * 4), box = new THREE.Box3(), v = new THREE.Vector3()
      for (let i = 0; i < n; i++) { sp.set([l[i * 8], l[i * 8 + 1], l[i * 8 + 2], l[i * 8 + 3]], i * 4); sz.set([l[i * 8 + 4], l[i * 8 + 5], l[i * 8 + 6], l[i * 8 + 7]], i * 4); box.expandByPoint(v.set(l[i * 8], l[i * 8 + 1], l[i * 8 + 2])) }
      g.index = src.index; for (const k of ['position', 'normal', 'card']) g.setAttribute(k, src.getAttribute(k)); g.setAttribute('spot', new THREE.InstancedBufferAttribute(sp, 4)); g.setAttribute('size', new THREE.InstancedBufferAttribute(sz, 4)); g.instanceCount = n
      g.boundingSphere = box.expandByScalar(6).getBoundingSphere(new THREE.Sphere())
      const m = this.add(new THREE.Mesh(g, green)); m.renderOrder = -2; this.groves.push({ m, at: g.boundingSphere.center, near: close })
    }
  }

  // -------------------------------------------------------------- the line
  private line(B: Bag) {
    const dark = hue('#23262b', 0.6), steel = hue('#9aa0a6', 0.62), pad = hue('#9b968c', 0.55)
    const at = (s: number, o: number, y = 0): Three => { const [x, z] = spot(s), a = heading(s); return [x + Math.cos(a) * o, rope(s) + y, z - Math.sin(a) * o] }
    for (const side of [-SIDE, SIDE]) for (let s = MARKS[3]; s < LENGTH; s += 15) { // two ropes to run on, and one that pulls
      const e = Math.min(LENGTH, s + 15); for (const [o, y] of [[-0.32, 0], [0.32, 0], [0, -0.34]]) B.rod(at(s, side + o, y), at(e, side + o, y), 0.03, dark, 4, ROPE, 0, 0.03, 0.5)
    }
    POSTS.forEach((p, i) => {
      if (p.kind !== 'tower' || i < 1) return
      const s = MARKS[i], a = heading(s), g = this.ground(p.x, p.z), h = p.y - g - 1.2, c = Math.cos(a), n = Math.sin(a), foot = Math.min(6.5, 2.4 + h * 0.075), rim = this.cover(p.x, p.z).rim
      const q = (o: number, y: number, f: number): Three => [p.x + c * o + n * f, g + y, p.z - n * o + c * f], w = (y: number) => foot + (1.35 - foot) * Math.min(1, y / h), rod = (f: Three, t: Three, r: number) => { B.rod(f, t, r, steel, 6, STEEL, 0, r, 1); this.rims(B, 12, rim) }
      const floors = Math.max(3, Math.round(h / 5.2)), y = (k: number) => -3 + (h + 3) * (k / floors)
      for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        rod(q(u * foot, -3, v * foot), q(u * 1.35, h, v * 1.35), 0.24); B.box(...q(u * foot, 0.1, v * foot), 1.8, 1.6, 1.8, pad, GROUND, 0, 1)
        for (let k = 0; k < floors; k++) { const [f, t] = [w(y(k)), w(y(k + 1))], [u2, v2] = [-v, u]; rod(q(u * f, y(k), v * f), q(u2 * t, y(k + 1), v2 * t), 0.09); rod(q(u2 * f, y(k), v2 * f), q(u * t, y(k + 1), v * t), 0.09); rod(q(u * t, y(k + 1), v * t), q(u2 * t, y(k + 1), v2 * t), 0.09) }
      }
      for (const f of [-1.2, 1.2]) { rod(q(-SIDE - 1.2, h + 0.1, f), q(SIDE + 1.2, h + 0.1, f), 0.22); rod(q(-SIDE - 1, h + 0.1, f), q(0, h - 2.6, f), 0.12); rod(q(SIDE + 1, h + 0.1, f), q(0, h - 2.6, f), 0.12) }
      for (const o of [-SIDE, SIDE]) for (const e of [-0.32, 0.32]) for (let f = -5; f < 5; f += 2) rod([...at(s + f, o + e, -0.16)] as Three, [...at(s + f + 2, o + e, -0.16)] as Three, 0.13) // the shoes the ropes lie on
      for (const o of [-SIDE - 1.1, SIDE + 1.1]) { rod(q(o, h, -3), q(o, h, 3), 0.06); rod(q(o, h + 1.1, -3), q(o, h + 1.1, 3), 0.035); for (const f of [-3, 0, 3]) rod(q(o, h, f), q(o, h + 1.1, f), 0.035) }
    })
  }
  /** The last few points of a bag learn how high the hills stand in front of the sun there. */
  private rims(B: Bag, n: number, rim: number) { for (let i = Math.max(0, B.v - n); i < B.v; i++) B.k[i * 4 + 3] = rim }
  /** The halls the line passes through: a floor, a roof on posts, lamps, the big wheels, open at both ends. */
  private halls(B: Bag) {
    const wall = hue('#c9c5bc', 0.6), roof = hue('#7c8288', 0.5), deck = hue('#8d8a84', 0.5), lamp: Three = [2.6, 2.1, 1.5]
    for (const [i, half, wide] of [[3, 17, 11], [8, 15, 11], [11, 24, 13]] as const) {
      const s = MARKS[i], p = POSTS[i], a = i === 11 ? heading(s - 1) : heading(s), c = Math.cos(a), n = Math.sin(a), y = p.y - HANG, rim = this.cover(p.x, p.z).rim
      const q = (o: number, h: number, f: number): Three => [p.x + c * o + n * f, y + h, p.z - n * o + c * f], from = B.v
      const slab = (o0: number, o1: number, h0: number, h1: number, f0: number, f1: number, col: Three, kind = GROUND, own = 0) => {
        const N = (x: number, h: number, z: number): Three => [c * x + n * z, h, -n * x + c * z]
        B.quad(q(o0, h1, f1), q(o1, h1, f1), q(o1, h1, f0), q(o0, h1, f0), [0, 1, 0], col, kind, own, 1); B.quad(q(o0, h0, f0), q(o1, h0, f0), q(o1, h0, f1), q(o0, h0, f1), [0, -1, 0], col, kind, own, 1)
        B.quad(q(o0, h0, f1), q(o1, h0, f1), q(o1, h1, f1), q(o0, h1, f1), N(0, 0, 1), col, kind, own, 1); B.quad(q(o1, h0, f0), q(o0, h0, f0), q(o0, h1, f0), q(o1, h1, f0), N(0, 0, -1), col, kind, own, 1)
        B.quad(q(o1, h0, f1), q(o1, h0, f0), q(o1, h1, f0), q(o1, h1, f1), N(1, 0, 0), col, kind, own, 1); B.quad(q(o0, h0, f0), q(o0, h0, f1), q(o0, h1, f1), q(o0, h1, f0), N(-1, 0, 0), col, kind, own, 1)
      }
      const low = Math.min(...[-half, 0, half].flatMap((f) => [-wide, wide].map((o) => { const e = q(o, 0, f); return this.ground(e[0], e[2]) }))) - y - 3
      slab(-wide, wide, low, -1.5, -half, half, deck); for (const o of [-wide, 0, wide]) slab(o - (o ? 0.6 : 1.9), o + (o ? 0.6 : 1.9), -1.5, -0.12, -half, half, deck) // the platform between the ropes
      for (const o of [-wide, wide]) { slab(o - 0.2, o + 0.2, -0.2, 1.1, -half, half, wall); slab(o - 0.2, o + 0.2, 5.6, 8.4, -half, half, wall) }
      for (let f = -half + 1; f <= half; f += (half * 2 - 2) / 5) for (const o of [-wide, wide]) slab(o - 0.3, o + 0.3, -1, 8, f - 0.3, f + 0.3, roof, STEEL)
      slab(-wide - 1.4, wide + 1.4, 8.3, 8.9, -half - 2.5, half + 2.5, roof)
      for (const o of [-SIDE - 3.4, 0, SIDE + 3.4]) for (let f = -half + 3; f < half - 2; f += 5) slab(o - 0.12, o + 0.12, 8.12, 8.22, f, f + 3.2, lamp, GLOW, 1)
      for (const f of i === 11 ? [half - 8] : [-6, 6]) for (let k = 0; k < 28; k++) { const e = (j: number, r: number): Three => q(Math.sin((j / 28) * 6.2832) * r, 6.6, f + Math.cos((j / 28) * 6.2832) * r); B.rod(e(k, 3.6), e(k + 1, 3.6), 0.2, hue('#b8862c', 0.7), 5, STEEL, 0, 0.2, 1); if (k % 4 === 0) B.rod(e(k, 0.2), e(k, 3.6), 0.1, roof, 4, STEEL, 0, 0.1, 1) }
      if (i === 11) slab(-wide, wide, 4.4, 8.3, half - 0.4, half, wall) // people walk out under it
      this.rims(B, B.v - from, rim)
      for (let f = -half - 6; f <= half + 6; f += 4) for (let o = -wide - 5; o <= wide + 5; o += 4) { const e = q(o, 0, f); this.bare.add(`${Math.round(e[0] / 4)},${Math.round(e[2] / 4)}`) }
    }
  }
  /** Paths, laid over the ground: the one people walk up beside the ropes, and those round the plateau. */
  private paths: { x: number; y: number; z: number; a: number; s: number; d: number }[] = []
  private trail(B: Bag) {
    const c = hue('#b3a78f', 0.55)
    for (const l of this.lines.trail) {
      const p: [number, number][] = []; for (let i = 0; i < l.length; i += 2) p.push([l[i] / 10, l[i + 1] / 10])
      let last: [Three, Three] | null = null
      for (let i = 0; i + 1 < p.length; i++) {
        const [ax, az] = p[i], [bx, bz] = p[i + 1], d = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(d / 5)); if (d < 0.05) continue
        const ox = (-(bz - az) / d) * 0.95, oz = ((bx - ax) / d) * 0.95
        for (let k = last ? 1 : 0; k <= n; k++) {
          const x = ax + ((bx - ax) * k) / n, z = az + ((bz - az) * k) / n, y = this.ground(x, z)
          const now: [Three, Three] = [[x + ox, Math.max(y, this.ground(x + ox, z + oz)) + 0.42, z + oz], [x - ox, Math.max(y, this.ground(x - ox, z - oz)) + 0.42, z - oz]]
          if (last) { B.quad(last[1], last[0], now[0], now[1], [0, 1, 0], c, PATH, 0, 1); this.rims(B, 4, this.cover(x, z).rim) }
          last = now; const [q, s] = off(x, z); this.paths.push({ x, y: y + 0.42, z, a: Math.atan2(bx - ax, bz - az), s, d: q })
          for (const e of [-1, 0, 1]) for (const f of [-1, 0, 1]) this.slim.add(`${Math.round(x / 2) + e},${Math.round(z / 2) + f}`)
        }
      }
    }
  }

  // -------------------------------------------------------------- what people have built
  private extrude(B: Bag, p: [number, number][], y0: number, y1: number, c: Three, kind: number, own: number, rim: number, top: Three | null) {
    let area = 0; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; area += a[0] * b[1] - b[0] * a[1] }
    if (area > 0) p = [...p].reverse()
    const from = B.v; let u = 0
    for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 0.05) continue; B.quad([a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]], [-(b[1] - a[1]) / l, 0, (b[0] - a[0]) / l], c, kind, own, 1, 0, [u, 0, u + l, y1 - y0]); u += l }
    if (top) for (const [a, b, d] of THREE.ShapeUtils.triangulateShape(p.map((q) => new THREE.Vector2(q[0], q[1])), [])) B.quad([p[a][0], y1, p[a][1]], [p[b][0], y1, p[b][1]], [p[d][0], y1, p[d][1]], [p[d][0], y1, p[d][1]], [0, 1, 0], top, GROUND, 0, 1)
    this.rims(B, B.v - from, rim)
  }
  private town(B: Bag) {
    const r = this.r, flats = ['#cfc4b4', '#c4b49c', '#b9c0c2', '#d2c8bb', '#c9b8ae', '#bfc4b8'], low = ['#d8d2c6', '#cbbfa9', '#c7c2b8']
    for (const b of this.lines.build) {
      const h = b[0] / 10, hill = b[1] === 1, p: [number, number][] = []; for (let i = 2; i < b.length; i += 2) p.push([b[i] / 10, b[i + 1] / 10])
      const x = p.reduce((a, q) => a + q[0], 0) / p.length, z = p.reduce((a, q) => a + q[1], 0) / p.length, y = this.ground(x, z), rim = this.cover(x, z).rim, own = r()
      if (Math.hypot(x - POSTS[11].x, z - POSTS[11].z) < 45 || Math.hypot(x - POSTS[3].x, z - POSTS[3].z) < 40) continue // the halls are built further down
      if (!hill) { this.extrude(B, p, y - 6, y + h, hue(flats[Math.floor(own * 6)], 0.5), HOUSE, own, rim, hue('#8e8b85', 0.45)); if (h > 60) this.extrude(B, p.map(([a, q]) => [x + (a - x) * 0.4, z + (q - z) * 0.4]), y + h, y + h + 5, hue('#a5a19a', 0.45), GROUND, 0, rim, hue('#8e8b85', 0.45)); continue }
      const temple = x < 1080 && z < -1960, wall = hue(temple ? '#b5533a' : low[Math.floor(own * 3)], temple ? 0.5 : 0.6), tiles = hue(temple ? '#d99a2b' : own < 0.6 ? '#4a4f55' : '#7a4a38', temple ? 0.62 : 0.6)
      this.extrude(B, p, y - 4, y + h, wall, HOUSE, own + 2, rim, tiles); for (let i = 0; i < p.length; i++) this.bare.add(`${Math.round(p[i][0] / 4)},${Math.round(p[i][1] / 4)}`)
      this.gable(B, p, y + h, tiles, rim, temple ? 0.62 : 0.42)
    }
  }
  /** A pitched roof with wide eaves over the box a house fits in, along its longer side. */
  private gable(B: Bag, p: [number, number][], y: number, c: Three, rim: number, pitch: number) {
    let best = 1e9, A = 0, bx: number[] = []
    for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length], t = Math.atan2(b[1] - a[1], b[0] - a[0]), co = Math.cos(t), si = Math.sin(t); let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9; for (const q of p) { const u = q[0] * co + q[1] * si, v = q[1] * co - q[0] * si; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v) } const s = (u1 - u0) * (v1 - v0); if (s < best) { best = s; A = t; bx = [u0, u1, v0, v1] } }
    let area = 0; p.forEach((a, i) => { const b = p[(i + 1) % p.length]; area += a[0] * b[1] - b[0] * a[1] })
    if (Math.abs(area) / 2 < best * 0.66) return // round a yard, or along a bend: a flat roof
    let [u0, u1, v0, v1] = bx; if (u1 - u0 < v1 - v0) { A += Math.PI / 2; [u0, u1, v0, v1] = [v0, v1, -u1, -u0] }
    const e = 1.1, co = Math.cos(A), si = Math.sin(A), P = (u: number, h: number, v: number): Three => [u * co - v * si, y + h, u * si + v * co]; u0 -= e; u1 += e; v0 -= e; v1 += e
    const m = (v0 + v1) / 2, h = Math.min((v1 - m) * pitch, 3.4), hip = Math.min(h * 1.1, (u1 - u0) * 0.3), l = Math.hypot(h, v1 - m), N = (v: number): Three => [-v * si * (h / l), (v1 - m) / l, v * co * (h / l)], from = B.v
    for (const [v, s] of [[v1, 1], [v0, -1]] as const) { const q: [Three, Three, Three, Three] = [P(u0, -0.25, v), P(u1, -0.25, v), P(u1 - hip, h, m), P(u0 + hip, h, m)]; B.quad(...q, N(s), c, ROOF, 0, 1, 0, [0, 0, u1 - u0, l]) }
    for (const [u, s] of [[u0, 1], [u1, -1]] as const) B.quad(P(u, -0.25, v0), P(u, -0.25, v1), P(u + hip * s, h, m), P(u + hip * s, h, m), [-s * co * 0.6, 0.8, -s * si * 0.6], c, ROOF, 0, 1, 0, [0, 0, v1 - v0, l])
    this.rims(B, B.v - from, rim)
  }
  private airport(B: Bag) {
    const tar = hue('#3a3c40', 0.5), white = hue('#d8d8d4', 0.6)
    for (const [ax, az, bx, bz] of this.lines.run.map((q) => q.map((v) => v / 10))) {
      const d = Math.hypot(bx - ax, bz - az), o: [number, number] = [-(bz - az) / d, (bx - ax) / d], n = 12, y = (k: number) => Math.max(5, this.ground(ax + (bx - ax) * k, az + (bz - az) * k)) + 0.9, P = (k: number, w: number, h = 0): Three => [ax + (bx - ax) * k + o[0] * w, y(k) + h, az + (bz - az) * k + o[1] * w]
      for (let i = 0; i < n; i++) B.quad(P(i / n, -30), P((i + 1) / n, -30), P((i + 1) / n, 30), P(i / n, 30), [0, 1, 0], tar, PATH, 0, 1)
      for (let i = 0; i < 60; i++) if (i % 2) B.quad(P(i / 60, -0.9, 0.4), P((i + 1) / 60, -0.9, 0.4), P((i + 1) / 60, 0.9, 0.4), P(i / 60, 0.9, 0.4), [0, 1, 0], white, GROUND, 0, 1)
    }
    for (const t of this.lines.term) { const p: [number, number][] = []; for (let i = 0; i < t.length; i += 2) p.push([t[i] / 10, t[i + 1] / 10]); const big = p.length > 100; this.extrude(B, p, 3, big ? 30 : 20, hue('#b8c0c6', 0.55), HOUSE, 0.3, 0.01, hue('#cfd3d6', 0.6)) }
  }
  /** The long bridge to the other side of the estuary. */
  private bridge(B: Bag) {
    const c = hue('#b9b5ac', 0.55)
    for (const l of this.lines.bridge) for (let i = 0; i + 3 < l.length; i += 2) {
      const [ax, az, bx, bz] = [l[i] / 10, l[i + 1] / 10, l[i + 2] / 10, l[i + 3] / 10], d = Math.hypot(bx - ax, bz - az); if (d < 1) continue
      const ox = (-(bz - az) / d) * 7, oz = ((bx - ax) / d) * 7, y = 17
      B.quad([ax - ox, y, az - oz], [bx - ox, y, bz - oz], [bx + ox, y, bz + oz], [ax + ox, y, az + oz], [0, 1, 0], c, PATH, 0, 1)
      for (const s of [-1, 1]) B.quad([ax + ox * s, y - 2.6, az + oz * s], [bx + ox * s, y - 2.6, bz + oz * s], [bx + ox * s, y + 1.1, bz + oz * s], [ax + ox * s, y + 1.1, az + oz * s], [ox * s / 7, 0, oz * s / 7], c, GROUND, 0, 1)
      for (let k = 30; k < d; k += 60) { const x = ax + ((bx - ax) * k) / d, z = az + ((bz - az) * k) / d; if (this.ground(x, z) < 3) B.box(x, y / 2 - 2, z, 3, y + 1, 5, c, GROUND, 0, 1) }
    }
  }
  /** What he sits on, and the long stairs up to him. */
  private shrine(B: Bag) {
    const stone = hue('#c9c1b0', 0.48), step = hue('#a39c8f', 0.48), { x, y, z } = BUDDHA, cz = z + SEAT[2], from = B.v
    const drum = (r0: number, r1: number, h0: number, h1: number, c: Three) => { for (let k = 0; k < 48; k++) { const p = (j: number, r: number, h: number): Three => [x + Math.sin((j / 48) * 6.2832) * r, y + h, cz + Math.cos((j / 48) * 6.2832) * r], a = ((k + 0.5) / 48) * 6.2832; B.quad(p(k, r0, h0), p(k + 1, r0, h0), p(k + 1, r1, h1), p(k, r1, h1), [Math.sin(a), 0, Math.cos(a)], c, GROUND, 0, 1); B.quad(p(k, r1, h1), p(k + 1, r1, h1), p(k + 1, 0.1, h1), p(k, 0.1, h1), [0, 1, 0], c, GROUND, 0, 1) } }
    for (const [i, r] of [20.5, 17, 13.6].entries()) { drum(r, r, 9 + i * 1.9 - (i ? 0 : 14), 9 + (i + 1) * 1.9, stone); drum(r + 0.3, r + 0.3, 9 + (i + 1) * 1.9 - 0.25, 9 + (i + 1) * 1.9 + 0.9, stone) }
    drum(8.6, 9.8, 14.4, 15.2, hue('#6a5636', 0.5)); drum(9.8, 9.2, 15.2, 16.6, hue('#6a5636', 0.5))
    const N: Three = [0, 0.97, 0.25], steps = 34, z0 = z + 21, z1 = z - 13 // and on down to the square, as the real ones go
    for (let i = 0; i < steps; i++) { const a = i / steps, b = (i + 1) / steps, P = (k: number, o: number): Three => [x + o, y + 9 * k + 0.3, z0 + (z1 - z0) * k]; B.quad(P(a, -4.2), P(a, 4.2), P(b, 4.2), P(b, -4.2), N, i % 2 ? step : stone, GROUND, 0, 1) }
    B.quad([x - 13, y + 9, z1], [x + 13, y + 9, z1], [x + 13, y + 9, cz], [x - 13, y + 9, cz], [0, 1, 0], step, GROUND, 0, 1)
    for (const s of [-1, 1]) B.quad([x + s * 4.2, y - 4, z0], [x + s * 4.2, y + 1.2, z0], [x + s * 4.2, y + 10.2, z1], [x + s * 4.2, y - 4, z1], [s, 0, 0], stone, GROUND, 0, 1)
    this.rims(B, B.v - from, 0.02)
    for (let a = 0; a < 6.28; a += 0.1) for (let r = 0; r < 24; r += 3) this.bare.add(`${Math.round((x + Math.sin(a) * r) / 4)},${Math.round((cz + Math.cos(a) * r) / 4)}`)
    for (let k = z1 - 20; k < z0 + 30; k += 3) for (let o = -9; o <= 9; o += 3) this.bare.add(`${Math.round((x + o) / 4)},${Math.round(k / 4)}`)
  }
  private bronze(statue: THREE.BufferGeometry[]) {
    const at = new THREE.Vector3(BUDDHA.x, BUDDHA.y, BUDDHA.z), box = { ...this.box, off: { value: at } }
    for (const g of statue) { const m = this.add(new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: box, vertexShader: `varying vec3 w; varying vec3 n; void main() { w = position + vec3( ${SEAT.map((v) => v.toFixed(2)).join(', ')} ); n = normal; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }`, fragmentShader: BRONZE.replace(COMMON, WORLD) }))); m.position.set(at.x + SEAT[0], at.y + SEAT[1], at.z + SEAT[2]); m.layers.set(SOLID) }
  }

  // -------------------------------------------------------------- water, sky, cloud
  private sky() {
    const m = this.add(new THREE.Mesh(new THREE.SphereGeometry(3000, 40, 24), new THREE.ShaderMaterial({ uniforms: this.box, side: THREE.BackSide, depthWrite: false,
      vertexShader: 'varying vec3 d; void main() { d = position; vec4 p = projectionMatrix * mat4( mat3( modelViewMatrix ) ) * vec4( position, 1.0 ); gl_Position = p.xyww; }',
      fragmentShader: `varying vec3 d; ${WORLD} void main() { ${SKY}
        float y1 = eye.y < ${BASE}.0 ? ${BASE}.0 : eye.y, way = max( v.y, 0.012 ), run = max( 0.0, ${TOP}.0 - y1 ) / way; vec2 p1 = eye.xz + v.xz * ( y1 - eye.y ) / way;
        float ragged = texture2D( grain, p1 * 0.00045 ).r + texture2D( grain, p1 * 0.0021 ).r * 0.4, thick = min( run, 1200.0 ) * 0.011 * land( p1 ) * smoothstep( 0.42, 0.72, ragged ) * smoothstep( 6500.0, 2500.0, distance( p1, eye.xz ) );
        c = mix( c, mist( v ) * ( 0.80 + 0.45 * ragged * 0.7 ), 1.0 - exp( -thick - cloud * 40.0 ) ); gl_FragColor = vec4( c, 1.0 ); }` })))
    m.renderOrder = -5; m.frustumCulled = false
  }
  private sea() {
    const g = new THREE.PlaneGeometry(60000, 60000).rotateX(-Math.PI / 2).translate(-3000, 0, 6000)
    const m = this.add(new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: this.box, depthWrite: false, vertexShader: 'varying vec3 w; void main() { w = position; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }',
      fragmentShader: `varying vec3 w; ${WORLD} void main() {
        float d = distance( w, eye ); vec3 v = ( w - eye ) / d; vec4 a = texture2D( grain, w.xz * 0.011 + t * vec2( 0.006, 0.003 ) ), b = texture2D( grain, w.xz * 0.0031 - t * vec2( 0.0013, 0.0021 ) ), e = texture2D( grain, w.xz * 0.00047 );
        float calm = 0.13 / ( 1.0 + d * 0.0011 ); vec3 N = normalize( vec3( ( a.b - 0.5 ) + ( b.r - 0.5 ) * 0.9, 1.0 / calm * 0.35, ( a.r - 0.5 ) + ( b.b - 0.5 ) * 0.9 ) ), R = reflect( v, N ); R.y = abs( R.y );
        float fr = 0.03 + 0.97 * pow( 1.0 - max( dot( -v, N ), 0.0 ), 5.0 ); vec3 deep = mix( vec3( 0.006, 0.016, 0.026 ), vec3( 0.045, 0.095, 0.100 ), up ) * ( 0.8 + 0.5 * e.r );
        { vec2 q = w.xz + 1.6 * ( b.rb - 0.5 ); float small = texture2D( grain, q * vec2( 0.034, 0.052 ) + t * vec2( 0.010, 0.022 ) ).r * 0.6 + texture2D( grain, q.yx * vec2( 0.11, 0.075 ) - t * vec2( 0.018, 0.027 ) ).r * 0.4; deep *= 1.0 + ( smoothstep( 0.38, 0.62, small ) - 0.45 ) * 1.1 * exp( -d * 0.0035 ); } // the waves, from close above
        vec3 c = mix( deep, sky( R ), fr ) + sun() * pow( max( dot( R, S ), 0.0 ), 220.0 ) * 2.2; gl_FragColor = vec4( air( c, w ), 1.0 ); }` })))
    m.renderOrder = -4; m.frustumCulled = false
  }
  private clouds() {
    const R = 120, A = 168, pos = new Float32Array((R + 1) * A * 3), idx: number[] = []
    for (let i = 0; i <= R; i++) for (let j = 0; j < A; j++) { const r = 30 * 1.055 ** i - 28, a = (j / A) * 6.2832; pos.set([Math.sin(a) * r, 0, Math.cos(a) * r], (i * A + j) * 3); }
    for (let i = R - 1; i >= 0; i--) for (let j = 0; j < A; j++) { const n = (j + 1) % A, o = i * A; idx.push(o + j, o + A + j, o + n, o + n, o + A + j, o + A + n) } // the far ones first, so that near billows melt into those behind
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(idx)
    const F = `float heads( vec2 q, float m ) { float a = textureLod( grain, q, m ).g; return 1.0 - ( 1.0 - a ) * ( 1.0 - a ); }
    float puff( vec2 p, float m ) { vec2 q = p + vec2( t * 3.4, t * 1.3 ); float a = textureLod( grain, q * 0.00042, m ).r, b = textureLod( grain, q * 0.0017 + 0.4, m ).r; vec2 e = q + ( b - 0.5 ) * 70.0; float k = smoothstep( 0.34, 0.66, a );
      return a * 0.62 + ( heads( e * 0.00012, m ) * 0.24 + heads( e * 0.00033 + 0.3, m ) * 0.13 + heads( e * 0.00090 + 0.7, m ) * 0.055 ) * ( 0.35 + 0.65 * k ) + ( textureLod( grain, e * 0.0052, m ).r - 0.5 ) * 0.035; }`
    const m = this.puffs = this.add(new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: this.box, side: THREE.DoubleSide, transparent: true,
      vertexShader: `varying vec3 w; uniform vec3 eye; uniform float t; uniform sampler2D grain; ${F} void main() { vec2 p = position.xz + eye.xz; float h = puff( p, 0.0 ); w = vec3( p.x, ${TOP - 8}.0 + ( h - 0.55 ) * 96.0, p.y ); gl_Position = projectionMatrix * modelViewMatrix * vec4( w, 1.0 ); }`,
      fragmentShader: `varying vec3 w; uniform sampler2D land_; ${WORLD} ${F}
        void main() { float d = distance( w, eye ), e = 5.0 + d * 0.012, m = max( 0.0, log2( d / 700.0 ) ), a = puff( w.xz, m ); vec3 N = normalize( vec3( ( a - puff( w.xz + vec2( e, 0.0 ), m ) ) * 130.0, e, ( a - puff( w.xz + vec2( 0.0, e ), m ) ) * 130.0 ) );
          vec3 v = ( w - eye ) / d; float l = dot( N, normalize( S + vec3( 0.0, 0.08, 0.0 ) ) ), hid = smoothstep( 0.16, -0.10, puff( w.xz + normalize( S.xz ) * 130.0, m + 1.0 ) - a ), deep_ = smoothstep( 0.36, 0.74, a ), lit = smoothstep( -0.30, 0.80, l ) * ( 0.30 + 0.70 * hid ) * ( 0.45 + 0.55 * deep_ ), thin = smoothstep( 0.34, 0.68, a );
          vec3 shade = mix( vec3( 0.060, 0.068, 0.135 ), vec3( 0.330, 0.330, 0.450 ), up ), glow = mix( vec3( 0.22, 0.105, 0.110 ), vec3( 1.10, 0.690, 0.450 ), up );
          vec3 c = mix( shade, glow, lit * 0.9 ) * ( 0.50 + 0.58 * deep_ ); c += glow * pow( max( dot( v, S ), 0.0 ), 6.0 ) * ( 0.10 + 0.6 * deep_ * hid ) * 0.40;
          // opposite the sun, on the cloud: the cabin's shadow in a small ring of colours
          float r = acos( clamp( -dot( v, S ), -1.0, 1.0 ) ) * 57.3; vec3 ring_ = vec3( exp( -pow( ( r - 3.1 ) * 1.9, 2.0 ) ), exp( -pow( ( r - 2.5 ) * 1.9, 2.0 ) ), exp( -pow( ( r - 1.9 ) * 1.9, 2.0 ) ) ) + 0.45 * vec3( exp( -pow( ( r - 5.6 ) * 1.4, 2.0 ) ), exp( -pow( ( r - 4.9 ) * 1.4, 2.0 ) ), exp( -pow( ( r - 4.2 ) * 1.4, 2.0 ) ) );
          c *= 1.0 - 0.34 * smoothstep( 1.3, 0.5, r ) * step( 0.0, S.y ); c += ring_ * 0.16 * up * smoothstep( 0.0, 0.05, S.y );
          c = mix( c, sky( normalize( vec3( v.x, 0.015, v.z ) ) ), 1.0 - exp( -d * 0.00012 ) );
          float there = smoothstep( 0.0, 0.16, land( w.xz ) * 0.62 + a - 0.53 ) * smoothstep( ${TOP - 20}.0, ${TOP + 14}.0, eye.y ) * smoothstep( 0.0, 0.10, abs( dot( N, v ) ) ) * smoothstep( 0.0, 46.0 + d * 0.01, w.y + ( texture2D( grain, w.xz * 0.004 ).r - 0.5 ) * 60.0 - texture2D( land_, ( ( 7500.0 - w.xz ) / 25.0 + 0.5 ) / vec2( ${GRIDS.mid.w}.0, ${GRIDS.mid.h}.0 ) ).r );
          gl_FragColor = vec4( mix( c, mist( v ), 1.0 - exp( -max( 0.0, d - 3.0 ) * cloud * 0.35 ) ), there ); }` })))
    m.frustumCulled = false; m.renderOrder = 2
  }

  // -------------------------------------------------------------- what moves, and who is there
  /** The other cabins: ours follow at the same distance all the way, those coming down pass by. */
  private cabins() {
    const B = new Bag(), G = new Bag(); shell(B, 0); panes(G)
    const make = (b: Bag, clear: boolean) => { const m = b.mesh(new THREE.ShaderMaterial({ uniforms: this.box, side: clear ? THREE.FrontSide : THREE.DoubleSide, transparent: clear, depthWrite: !clear, fragmentShader: clear ? SOLID_F.replace(/, 1\.0 \);\s*}$/, ', 0.20 + 0.75 * pow( 1.0 - max( dot( N, E ), 0.0 ), 4.0 ) );\n  }') : SOLID_F,
      vertexShader: 'attribute vec3 color; attribute vec4 look; varying vec3 w; varying vec3 n; varying vec3 c; varying vec2 u; flat varying vec4 k; void main() { vec4 p = instanceMatrix * vec4( position, 1.0 ); w = p.xyz; n = mat3( instanceMatrix ) * normal; c = color; u = uv; k = look; gl_Position = projectionMatrix * modelViewMatrix * p; }' })), i = this.add(new THREE.InstancedMesh(m.geometry, m.material, 40)); i.frustumCulled = false; return i }
    this.others = make(B, false); this.glazed = make(G, true); this.glazed.instanceMatrix = this.others.instanceMatrix; this.glazed.renderOrder = 3
  }
  private glazed!: THREE.InstancedMesh
  private m4 = new THREE.Matrix4()
  private hang(s: number) {
    let n = 0
    const put = (q: number, up: boolean) => { if (n >= 40 || q < MARKS[3] + 4 || q > LENGTH - 4) return; const c = cabin(q, up); this.others.setMatrixAt(n++, this.m4.makeRotationY(c.a).setPosition(c.x, c.y, c.z)) }
    for (let k = -8; k <= 12; k++) { if (k) put(s + k * GAP, true); put((Math.round((2 * s) / GAP) + k) * GAP + 40 - s, false) }
    this.others.count = this.glazed.count = n; this.others.instanceMatrix.needsUpdate = true
  }
  /** Walkers on the path below, who stop and wave as the cabin goes over. */
  private walkers() {
    const B = new Bag(), W: Three = [1, 1, 1], skin = hue('#c99873', 0.6), body = (a: Three, b: Three, r: number, c: Three, k = 0, r2 = r) => B.rod(a, b, r, c, 8, k, 0, r2, 1)
    body([0, 0.86, 0], [0, 1.42, 0], 0.17, W, 0, 0.21); body([0, 1.42, 0], [0, 1.5, 0], 0.21, W, 0, 0.07); body([0, 1.48, 0], [0, 1.58, 0], 0.06, skin); B.shape(new THREE.IcosahedronGeometry(0.125, 1).toNonIndexed().translate(0, 1.67, 0).setIndex([...Array(240).keys()]), () => [skin, 0]); B.shape(new THREE.SphereGeometry(0.14, 8, 4, 0, 6.3, 0, 1.5).translate(0, 1.7, -0.01), () => [hue('#1a1512', 0.6), 0])
    B.box(0, 1.18, -0.24, 0.32, 0.5, 0.2, hue('#b5432e', 0.6), 0, 0, 1); for (const s of [-1, 1]) { body([s * 0.1, 0.9, 0], [s * 0.12, 0.05, s * 0.06], 0.085, hue('#2b303a', 0.6), 0, 0.06); B.box(s * 0.12, 0.05, s * 0.06 + 0.05, 0.1, 0.1, 0.26, hue('#3a3029', 0.5)) }
    body([0.22, 1.4, 0], [0.3, 1.12, 0.03], 0.055, W); body([0.3, 1.12, 0.03], [0.28, 0.86, 0.1], 0.042, skin); body([-0.22, 1.4, 0], [-0.40, 1.60, 0.02], 0.055, W, 1); body([-0.40, 1.60, 0.02], [-0.36, 1.88, 0.05], 0.042, skin, 1)
    const src = B.mesh(this.solid).geometry, g = new THREE.InstancedBufferGeometry(); g.index = src.index; for (const k of ['position', 'normal', 'color', 'look']) g.setAttribute(k, src.getAttribute(k))
    const at: number[] = [], coat: number[] = [], C = ['#c8442f', '#2f6fa8', '#d9a53a', '#3f8a5a', '#d8d4cc', '#7a4a90', '#e07b39', '#2d3440'], r = this.r
    for (const s of [2215, 2330, 2415, 2500, 2590, 3860, 3930, 3990, 4060, 4330, 4440, 4560, 5190, 5290, 5400, 5480, 5560]) {
      const p = this.paths.filter((q) => Math.abs(q.s - s) < 45 && q.d < 95).sort((a, b) => a.d + Math.abs(a.s - s) * 0.5 - b.d - Math.abs(b.s - s) * 0.5)[0]; if (!p) continue
      const n = 2 + Math.floor(r() * 2.4), c = cabin(s - 60), face = Math.atan2(c.x - p.x, c.z - p.z)
      for (let i = 0; i < n; i++) { const o = (i - (n - 1) / 2) * 0.95, x = p.x + Math.sin(p.a) * o, z = p.z + Math.cos(p.a) * o; at.push(x, this.ground(x, z) + 0.45, z, face + (r() - 0.5) * 0.8); const q = new THREE.Color(C[Math.floor(r() * 8)]); coat.push(q.r * 0.6, q.g * 0.6, q.b * 0.6, r()) }
    }
    g.setAttribute('at', new THREE.InstancedBufferAttribute(new Float32Array(at), 4)); g.setAttribute('coat', new THREE.InstancedBufferAttribute(new Float32Array(coat), 4)); g.instanceCount = at.length / 4; this.folk = g.instanceCount
    const m = this.add(new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: this.box, side: THREE.DoubleSide, fragmentShader: SOLID_F,
      vertexShader: `attribute vec3 color; attribute vec4 look, at, coat; varying vec3 w; varying vec3 n; varying vec3 c; varying vec2 u; flat varying vec4 k; uniform float t;
        void main() { vec3 p = position; float a = ( 0.42 * sin( t * 6.2 + coat.w * 6.28 ) - 0.1 ) * step( 0.5, look.x ) * step( 0.35, coat.w ), q = cos( a ), s = sin( a ); if ( look.x > 0.5 ) { if ( coat.w < 0.35 ) p.y = 2.8 - p.y; p -= vec3( -0.22, 1.4, 0.0 ); p.xy = vec2( q * p.x - s * p.y, s * p.x + q * p.y ); p += vec3( -0.22, 1.4, 0.0 ); }
          float e = cos( at.w ), f = sin( at.w ); w = vec3( p.x * e + p.z * f, p.y, p.z * e - p.x * f ) * 1.02 + at.xyz; n = vec3( normal.x * e + normal.z * f, normal.y, normal.z * e - normal.x * f ); c = color.r > 0.99 ? coat.rgb : color; u = vec2( 0.0 ); k = vec4( 0.0, 0.0, 1.0, 0.03 ); gl_Position = projectionMatrix * modelViewMatrix * vec4( w, 1.0 ); }` })))
    m.frustumCulled = false
  }
  /** how many people are out walking */
  folk = 0
  /** The brown cattle that wander about the plateau. */
  private async cattle() {
    const herd: [number, number, number, number, number][] = [] // which, x, z, facing, size
    const r = this.r, put = (x: number, z: number, n: number, wide: number) => { for (let i = 0; i < n; i++) herd.push([Math.floor(r() * 2.6), x + (r() - 0.5) * wide, z + (r() - 0.5) * wide, r() * 6.28, i % 4 === 3 ? 0.68 : 0.95 + r() * 0.12]) }
    // on open grass beside the line, near the village
    const open = (s: number) => { let best = [1e9, 0, 0]; for (let o = -70; o <= 90; o += 7) for (let q = -30; q <= 30; q += 10) { const [x, z] = spot(Math.min(LENGTH, s + q)), a = heading(s), X = x + Math.cos(a) * o, Z = z - Math.sin(a) * o, c = this.cover(X, Z), v = c.wood + c.town * 3 + Math.abs(o - 18) * 0.006 + Math.abs(this.ground(X + 6, Z) - this.ground(X - 6, Z)) * 0.08; if (v < best[0]) best = [v, X, Z] } return [best[1], best[2]] }
    for (const [s, n] of [[5420, 4], [5560, 5], [5660, 3]]) { const [x, z] = open(s); put(x, z, n, 15); for (let a = -20; a <= 20; a += 4) for (let b = -20; b <= 20; b += 4) if (Math.hypot(a, b) < 17) this.pasture.push([x + a, z + b]) }
    const kinds = await cows()
    kinds.forEach((g, i) => {
      const own = herd.filter((h) => Math.min(2, h[0]) === i); if (!own.length) return
      const q = new THREE.InstancedBufferGeometry(); q.index = g.index; q.setAttribute('position', g.getAttribute('position')); q.setAttribute('normal', g.getAttribute('normal')); q.instanceCount = own.length
      q.setAttribute('at', new THREE.InstancedBufferAttribute(new Float32Array(own.flatMap(([, x, z]) => [x, this.ground(x, z) + 0.05, z, this.cover(x, z).rim])), 4)); q.setAttribute('how', new THREE.InstancedBufferAttribute(new Float32Array(own.flatMap(([, , , a, s]) => [a, s, r()])), 3))
      const m = this.add(new THREE.Mesh(q, hide(this.box, `${WORLD} ${SHINE}`, 'lit( rim, w )'))); m.frustumCulled = false
    })
  }
  private pasture: [number, number][] = []

  /** Lamps on the runways, the bridge, the towers: points of light, brighter before dawn. */
  private lamps() {
    const p: number[] = [], c: number[] = [], add = (x: number, y: number, z: number, hex: string, k: number, size: number, blink = 0) => { const q = new THREE.Color(hex); p.push(x, y, z); c.push(q.r * k, q.g * k, q.b * k, size + blink * 100) }
    this.lines.run.map((q) => q.map((v) => v / 10)).forEach(([ax, az, bx, bz], i) => {
      const d = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / d, uz = (bz - az) / d
      for (let k = 0; k <= d; k += 60) for (const w of [-31, 31]) add(ax + ux * k - uz * w, 9, az + uz * k + ux * w, k > d - 600 ? '#ffd080' : '#fff2d8', 1, 1.5)
      for (let k = 15; k < d; k += 30) add(ax + ux * k, 8.5, az + uz * k, k > d - 900 && k % 60 < 30 ? '#ff4030' : '#fff8ea', 0.8, 1.1)
      for (const [x, z, s] of [[ax, az, -1], [bx, bz, 1]]) { for (let w = -30; w <= 30; w += 6) add(x - uz * w, 9, z + ux * w, i ? '#40ff70' : '#ff4838', 1, 1.6); for (let k = 30; k < 720; k += 30) for (const w of k === 300 ? [-14, -9, -4, 0, 4, 9, 14] : [-2, 2]) add(x + ux * k * s - uz * w, 8 + k * 0.01, z + uz * k * s + ux * w, '#fff6e6', 1.3, 1.8, k % 120 === 0 ? 1 : 0) } // the approach lights run towards it
      for (let k = 100; k < d - 100; k += 45) add(ax + ux * k - uz * 190, 8, az + uz * k + ux * 190, k % 90 ? '#3f7bff' : '#3dff8a', 0.8, 1.1)
    })
    const r = this.r
    for (const t of this.lines.term) for (let i = 0; i < t.length; i += 2) if (r() < 0.5) add(t[i] / 10 + (r() - 0.5) * 30, 22, t[i + 1] / 10 + (r() - 0.5) * 30, '#ffc37a', 1.2, 2.6)
    for (let i = 0; i < 900; i++) { const x = -3400 + r() * 5600, z = 2350 + r() * 4300, y = this.ground(x, z); if (y > 2 && y < 14) add(x, y + 9, z, r() < 0.7 ? '#ffb765' : '#e8f0ff', 0.7 + r(), 1.2 + r()) }
    for (const l of this.lines.bridge) { let left = 0; for (let i = 0; i + 3 < l.length; i += 2) { const [ax, az, bx, bz] = [l[i] / 10, l[i + 1] / 10, l[i + 2] / 10, l[i + 3] / 10], d = Math.hypot(bx - ax, bz - az); for (let k = left; k < d; k += 42) { add(ax + ((bx - ax) * k) / d, 26, az + ((bz - az) * k) / d, '#ffd9a0', 0.9, 1.4); left = k + 42 - d } } }
    for (const [x, z] of [[1190, -2085], [1322, -2085], [1240, -2060], [1272, -2060], [1236, -2030], [1276, -2030]]) add(x, this.ground(x, z) + 5, z, '#ffc37a', 1, 1.8)
    POSTS.forEach((q) => { if (q.kind === 'tower' && q.h! > 30) add(q.x, q.y + 2, q.z, '#ff3a28', 1.6, 2.2, 2) })
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 4))
    const u = { ...this.box, px: { value: 900 } }, size = new THREE.Vector2()
    const m = this.add(new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `attribute vec4 color; varying vec3 c; uniform float px, high; ${WORLD} void main() { float d = distance( position, eye ), kind = floor( color.a / 100.0 ), s = mod( color.a, 100.0 ), on = kind == 1.0 ? step( 0.86, fract( t * 1.9 + position.x * 0.0021 ) ) * 2.4 : kind == 2.0 ? 0.35 + 0.65 * smoothstep( 0.2, 0.6, abs( fract( t * 0.55 ) - 0.5 ) * 2.0 ) : 1.0;
        float thick = within( position, d ) + max( 0.0, d - 3.0 ) * cloud * 0.35; c = color.rgb * on * exp( -thick - d * 0.00006 ) * ( kind == 2.0 ? 0.5 : 0.04 + 0.96 * dark() ); vec4 v = modelViewMatrix * vec4( position, 1.0 ); gl_PointSize = clamp( px * projectionMatrix[1][1] * s * 1.6 / max( 1.0, -v.z ), 2.6 * px / 900.0, 26.0 ); gl_Position = projectionMatrix * v; }`,
      fragmentShader: 'varying vec3 c; void main() { float d = length( gl_PointCoord - 0.5 ) * 2.0; if ( d > 1.0 ) discard; gl_FragColor = vec4( c * ( 1.5 * smoothstep( 0.55, 0.0, d ) + 0.30 * ( 1.0 - d ) ), 1.0 ); }' })))
    m.frustumCulled = false; m.renderOrder = 1; m.onBeforeRender = (q) => { u.px.value = q.getRenderTarget()?.height ?? q.getDrawingBufferSize(size).y }
  }
  /** Two aircraft: one comes in to the south runway, one climbs away over the cloud. Others stand at the gates. */
  private jets() {
    const B = new Bag(), white = hue('#e4e6e8', 0.72), grey = hue('#8f959c', 0.6), blue = hue('#24497f', 0.6), rod = (a: Three, b: Three, r: number, c: Three, r2 = r) => B.rod(a, b, r, c, 12, HULL, 0, r2, 1)
    rod([0, 0, -22], [0, 0, 24], 2.8, white); rod([0, 0, 24], [0, -0.5, 29], 2.8, white, 1.7); rod([0, -0.5, 29], [0, -0.9, 31.4], 1.7, white, 0.1); rod([0, 0, -22], [0, 1.3, -33], 2.8, white, 0.4)
    const wing = (a: Three, b: Three, c: Three, d: Three, h: number, col: Three) => { const u = (p: Three): Three => [p[0], p[1] + h, p[2]]; B.quad(u(a), u(b), u(c), u(d), [0, 1, 0], col, HULL, 0, 1); B.quad(d, c, b, a, [0, -1, 0], col, HULL, 0, 1); B.quad(a, b, u(b), u(a), [0, 0, 1], col, HULL, 0, 1) }
    for (const s of [-1, 1]) { wing([s * 2.4, -1.4, 9], [s * 30, 1.2, -8], [s * 30, 1.2, -10.6], [s * 2.4, -1.4, -4], 0.5, grey); wing([s * 1.4, 0.9, -25], [s * 10, 1.9, -31.5], [s * 10, 1.9, -33.6], [s * 1, 0.9, -31], 0.3, grey); rod([s * 9.6, -2.7, 9], [s * 9.6, -2.6, 3.4], 1.55, white, 1.1); rod([s * 9.6, -2.6, 3.4], [s * 9.6, -2.5, 1.4], 1.0, grey, 0.5); rod([s * 3.4, -2, -1], [s * 3.4, -5, -1], 0.3, grey); B.box(s * 3.4, -5, -1, 1.2, 1.4, 3, hue('#1a1b1e', 0.5)) }
    B.quad([0.2, 2, -22], [0.2, 2.2, -31], [0.2, 11.4, -33.5], [0.2, 11.4, -29.8], [1, 0, 0], blue, HULL, 0, 1); B.quad([-0.2, 2, -22], [-0.2, 2.2, -31], [-0.2, 11.4, -33.5], [-0.2, 11.4, -29.8], [-1, 0, 0], blue, HULL, 0, 1); rod([0, -2, 22], [0, -5, 22], 0.2, grey)
    const src = B.mesh(this.solid).geometry, box = this.box, mat = new THREE.ShaderMaterial({ uniforms: box, side: THREE.DoubleSide, fragmentShader: SOLID_F, vertexShader: 'attribute vec3 color; attribute vec4 look; varying vec3 w; varying vec3 n; varying vec3 c; varying vec2 u; flat varying vec4 k; void main() { vec4 p = instanceMatrix * vec4( position, 1.0 ); w = p.xyz; n = mat3( instanceMatrix ) * normal; c = color; u = uv; k = look; gl_Position = projectionMatrix * modelViewMatrix * p; }' })
    this.fleet = this.add(new THREE.InstancedMesh(src, mat, 26)); this.fleet.frustumCulled = false
    // round the long hall in the middle of the airfield, noses to it
    const m = new THREE.Matrix4(), t = this.lines.term.reduce((a, b) => (b.length > a.length && b[0] > 0 ? b : a), this.lines.term[0]); let n = 2
    for (let i = 0; i < t.length && n < 26; i += Math.max(2, Math.floor(t.length / 48) * 2)) { const x = t[i] / 10, z = t[i + 1] / 10, cx = t.filter((_, j) => j % 2 === 0).reduce((a, v) => a + v, 0) / (t.length / 2) / 10, cz = t.filter((_, j) => j % 2).reduce((a, v) => a + v, 0) / (t.length / 2) / 10, a = Math.atan2(cx - x, cz - z); this.fleet.setMatrixAt(n++, m.makeRotationY(a).setPosition(x - Math.sin(a) * 48, 13.4, z - Math.cos(a) * 48)) }
    this.fleet.count = n
    // its lights
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(2 * 5 * 3), 3)); const cs = [[1, 0.95, 0.85, 34], [0.2, 1, 0.4, 5], [1, 0.15, 0.1, 5], [1, 1, 1, 107], [1, 0.12, 0.08, 206]]; g.setAttribute('color', new THREE.Float32BufferAttribute([...cs, ...cs].flat(), 4)); this.beacons = g
    const lamps = this.root.children.find((o) => o instanceof THREE.Points) as THREE.Points, q = this.add(new THREE.Points(g, (lamps.material as THREE.ShaderMaterial).clone())); q.frustumCulled = false; q.renderOrder = 1
    const u = (q.material as THREE.ShaderMaterial).uniforms; for (const k of Object.keys(this.box) as (keyof typeof this.box)[]) u[k] = this.box[k]
    ;(q.material as THREE.ShaderMaterial).vertexShader = (q.material as THREE.ShaderMaterial).vertexShader.replace('0.04 + 0.96 * dark()', '0.45 + 0.55 * dark()').replace('26.0 )', '64.0 )'); q.onBeforeRender = (r_) => { u.px.value = r_.getRenderTarget()?.height ?? 900 }
    // in the winter wind they come in from the west: ahead of the cabin and to its right, their lights on
    const [ax, az, bx, bz] = this.lines.run.map((l) => l.map((v) => v / 10)).sort((a, b) => a[1] - b[1])[0], d = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / d, dz = (bz - az) / d
    const c = cabin(along(17)), a = c.a + 0.95, far = 2300, h = Math.PI + 0.35
    this.planes = [
      { o: this.fleet, way: (t_) => { const s = -1950 + t_ * 215, down = s - 330; return { x: ax + dx * s, z: az + dz * s, y: 14 + Math.max(0, -down * 0.052), a: Math.atan2(dx, dz), tip: down < 0 ? 0.045 : 0.045 * Math.max(0, 1 - down / 220) } } },
      { o: this.fleet, way: (t_) => { const s = (t_ - 17) * 150; return { x: c.x + Math.sin(a) * far + Math.sin(h) * s, z: c.z + Math.cos(a) * far + Math.cos(h) * s, y: c.y + 330 + s * 0.12, a: h, tip: 0.13 } } }, // and climb out over the cloud
    ]
  }
  private fleet!: THREE.InstancedMesh
  private beacons!: THREE.BufferGeometry
  private fly(t: number) {
    const m = this.m4, e = new THREE.Euler(0, 0, 0, 'YXZ'), q = new THREE.Quaternion(), v = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), p = this.beacons.getAttribute('position') as THREE.BufferAttribute
    this.planes.forEach((l, i) => {
      const w = l.way(t), shown = i ? t > 11 : t < 11.6; m.compose(shown ? v.set(w.x, w.y, w.z) : v.set(0, -500, 90000), q.setFromEuler(e.set(-w.tip, w.a, 0)), one); this.fleet.setMatrixAt(i, m)
      for (const [j, at] of ([[0, -2.5, 14], [-30, 1.6, -9], [30, 1.6, -9], [0, 1.6, -33], [0, 3, 0]] as Three[]).entries()) { v.set(...at).applyMatrix4(m); p.setXYZ(i * 5 + j, v.x, v.y, v.z) }
    })
    this.fleet.instanceMatrix.needsUpdate = p.needsUpdate = true
  }
  /** How loud the aircraft is, 0 to 1. */
  roar(t: number) { const w = this.planes[0]?.way(t); return w && t < 11.6 ? 1 / (1 + (Math.hypot(w.x - this.box.eye.value.x, w.z - this.box.eye.value.z) / 1500) ** 2) : 0 }

  /** Everything where it is after `t` seconds of the ride, with the eye at `eye` out there. */
  at(t: number, clock: number, eye: THREE.Vector3) {
    const b = this.box, s = along(t), c = cabin(s), e = read(SUN, t)
    b.t.value = clock; b.up.value = read(HOURS, t); b.S.value.set(-Math.sin(EAST) * Math.cos(e), Math.sin(e), Math.cos(EAST) * Math.cos(e)); b.high.value = Math.tan(e)
    b.eye.value.copy(eye); b.cab.value.set(c.x, c.y + 1.2, c.z); b.cloud.value = veil(t) ** 2 * 0.16
    b.bright.value = THREE.MathUtils.smoothstep(eye.y, BASE + 40, TOP + 10)
    this.puffs.visible = eye.y > TOP - 20
    const far = [1100, 850, 620, 450][effort.level], wide = [900, 520, 260, 0][effort.level]
    for (const g of this.groves) g.m.visible = g.at.distanceTo(eye) < (g.near ? far : wide)
    this.hang(s); this.fly(t)
    return c
  }
  /** Whether the sun reaches the cabin, 0 to 1. */
  sunlit() { const e = this.box.eye.value, q = this.cover(e.x, e.z), y = this.ground(e.x, e.z), rise = q.rim - Math.max(0, e.y - y) / 1500; return THREE.MathUtils.smoothstep(this.box.high.value, rise - 0.01, rise + 0.02) }
}

/** A cabin: glass on every side and underfoot, a frame, two benches, and the arm it hangs from. Its floor is at 0 and it
 * faces +z. `open` leaves out what is painted as glass from inside. */
export const HALF: Three = [1.22, 2.2, 1.42]
export function shell(B: Bag, inside: 0 | 1) {
  const [X, H, Z] = HALF, frame = hue('#d9dcdf', 0.7), dim = hue('#3b4046', 0.6), seat = hue('#c9ced2', 0.62), k = STEEL, bar = (a: Three, b: Three, r: number, c = frame) => B.rod(a, b, r, c, 6, k, 0, r, 1)
  for (const x of [-X, X]) for (const z of [-Z, Z]) { bar([x, 0.02, z], [x, H, z], 0.045); }
  for (const x of [-X, X]) { bar([x, 0.03, -Z], [x, 0.03, Z], 0.05); bar([x, 0.92, -Z], [x, 0.92, Z], 0.018); bar([x, H, -Z], [x, H, Z], 0.05) }
  for (const z of [-Z, Z]) { bar([-X, 0.03, z], [X, 0.03, z], 0.05); bar([-X, 0.92, z], [X, 0.92, z], 0.018); bar([-X, H, z], [X, H, z], 0.05) }
  bar([X, 0.03, 0.02], [X, H, 0.02], 0.028); bar([X, 0.03, -0.72], [X, H, -0.72], 0.022); bar([X, 0.03, 0.76], [X, H, 0.76], 0.022) // the doors
  bar([-X, 0.0, 0], [X, 0.0, 0], 0.035) // under the glass floor
  B.box(0, H + 0.07, 0, X * 2 + 0.06, 0.16, Z * 2 + 0.06, frame, HULL, 0, 1); B.box(0, H - 0.02, 0, X * 2 - 0.1, 0.03, Z * 2 - 0.1, inside ? hue('#aeb3b8', 0.55) : dim, GROUND, 0, 1)
  // benches along both sides, their feet out of the way of the view down
  for (const s of [-1, 1]) { const z0 = s > 0 ? -Z + 0.12 : -Z + 0.12, z1 = s > 0 ? -0.42 : Z - 0.12, m = (z0 + z1) / 2, l = z1 - z0; B.box(s * (X - 0.24), 0.46, m, 0.40, 0.035, l, seat, STEEL, 0, 1); B.box(s * (X - 0.07), 0.70, m, 0.025, 0.30, l, seat, STEEL, 0, 1); for (const z of [z0 + 0.12, z1 - 0.12]) { bar([s * (X - 0.10), 0.03, z], [s * (X - 0.24), 0.44, z], 0.018) } }
  if (inside) { for (const x of [-0.42, 0.42]) { B.box(x, H - 0.05, 0, 0.07, 0.02, 1.9, [1.5, 1.15, 0.72], GLOW, 0, 1); bar([x * 0.55, H - 0.16, -0.95], [x * 0.55, H - 0.16, 0.95], 0.016); for (const z of [-0.95, 0.95]) bar([x * 0.55, H - 0.02, z], [x * 0.55, H - 0.16, z], 0.012) } return }
  // a few people, no more than shapes at that distance
  const coat = ['#28405f', '#8c3b2e', '#c9b48a', '#3d4a3a'], skin = hue('#c0906c', 0.6), R = (a: Three, b: Three, r: number, q: Three, e = r) => B.rod(a, b, r, q, 8, GROUND, 0, e, 1)
  ;([[-0.86, -0.5, 1], [0.86, -0.85, -1], [0.1, 0.75, 0]] as const).forEach(([x, z, s], i) => { const y = s ? 0.50 : 0.88, q = hue(coat[i], 0.6), e = hue('#22262e', 0.6); R([x, y, z], [x, y + 0.56, z], 0.15, q, 0.2); R([x, y + 0.56, z], [x, y + 0.66, z], 0.18, q, 0.06); R([x, y + 0.64, z], [x, y + 0.74, z], 0.05, skin); B.shape(new THREE.SphereGeometry(0.105, 10, 8).scale(0.9, 1.18, 1).translate(x + s * 0.02, y + 0.82, z + (s ? 0 : 0.02)), () => [skin, 0]); B.shape(new THREE.SphereGeometry(0.118, 10, 7, 0, 6.2832, 0, 1.75).scale(0.95, 1.12, 1).translate(x - s * 0.018, y + 0.845, z - (s ? 0 : 0.018)), () => [hue('#17120f', 0.6), 0]); for (const o of [-1, 1]) if (s) R([x, y + 0.5, z + o * 0.21], [x + s * 0.30, y + 0.12, z + o * 0.14], 0.05, q); else R([x + o * 0.21, y + 0.5, z], [x + o * 0.23, y - 0.06, z + 0.06], 0.05, q); for (const o of [-0.09, 0.09]) if (s) { R([x, y + 0.02, z + o], [x + s * 0.44, y + 0.02, z + o], 0.075, e); R([x + s * 0.44, y, z + o], [x + s * 0.44, 0.05, z + o], 0.06, e) } else R([x + o, y, z], [x + o, 0.05, z], 0.08, e) })
  arm(B)
}
/** Its glass, apart, because one sees through it. */
export function panes(B: Bag) { const [X, H, Z] = HALF; for (const [x, z, w, d] of [[X, 0, 0.01, Z * 2], [-X, 0, 0.01, Z * 2], [0, Z, X * 2, 0.01], [0, -Z, X * 2, 0.01]] as const) B.box(x, H / 2, z, w, H - 0.1, d, hue('#0c1114', 0.5), PANE, 0, 1); B.box(0, 0.02, 0, X * 2, 0.01, Z * 2, hue('#0c1114', 0.5), PANE, 0, 1) }
/** From the roof up to the wheels on the ropes. */
export function arm(B: Bag) {
  const c = hue('#8f959b', 0.6), H = HALF[1]
  B.rod([0, H + 0.1, -0.55], [0, H + 0.75, 0], 0.06, c, 6, STEEL, 0, 0.06, 1); B.rod([0, H + 0.1, 0.55], [0, H + 0.75, 0], 0.06, c, 6, STEEL, 0, 0.06, 1); B.rod([0, H + 0.7, 0], [0, 5.0, 0], 0.09, c, 8, STEEL, 0, 0.075, 1)
  B.box(0, 5.12, 0, 0.26, 0.2, 2.1, hue('#c2c6ca', 0.6), HULL, 0, 1)
  for (const x of [-0.32, 0.32]) for (const z of [-0.85, -0.45, 0.45, 0.85]) B.rod([x - 0.04, 5.28, z], [x + 0.04, 5.28, z], 0.17, hue('#33373c', 0.6), 12, STEEL, 0, 0.17, 1)
}
export { WORLD, SHINE, SOLID_F, GLOW as LIGHT }

/** The cattle, three ways: grazing, looking up, lying down. */
let herd: Promise<THREE.BufferGeometry[]> | undefined
export const cows = () => (herd ??= raw('/station/cable/cattle.bin').then((b) => {
  const out: THREE.BufferGeometry[] = []; let o = 0; const d = new DataView(b.buffer, b.byteOffset, b.byteLength)
  while (o < b.byteLength) {
    const n = d.getUint32(o, true), m = d.getUint32(o + 4, true); o += 8
    const p = new Float32Array(n * 3), q = new Float32Array(n * 3), i = new Uint32Array(m)
    for (let k = 0; k < n * 3; k++) p[k] = d.getInt16(o + k * 2, true) / 5000
    o += n * 6; for (let k = 0; k < n * 3; k++) q[k] = d.getInt8(o + k) / 127
    o += n * 3; o += (4 - ((n * 9) % 4)) % 4; for (let k = 0; k < m; k++) i[k] = d.getUint32(o + k * 4, true)
    o += m * 4; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(q, 3)); g.setIndex(new THREE.BufferAttribute(i, 1)); out.push(g)
  }
  return out
}).catch((e) => { herd = undefined; throw e }))
/** Short brown hair, darker along the back and at the knees, pale round the nose. */
export const hide = (uniforms: Record<string, THREE.IUniform>, head: string, lit: string) => new THREE.ShaderMaterial({ uniforms,
  vertexShader: `attribute vec4 at; attribute vec3 how; varying vec3 w; varying vec3 n; varying vec3 o; varying vec2 h; varying float rim; uniform float t;
    void main() { o = position; rim = at.w; h = how.yz; vec3 p = position; float tail = smoothstep( -0.90, -1.0, p.z ) * smoothstep( 1.1, 0.5, p.y ); p.x += tail * 0.16 * sin( t * 1.7 + how.z * 9.0 ) * smoothstep( 0.1, 0.8, sin( t * 0.45 + how.z * 20.0 ) );
      p.y += smoothstep( 0.75, 1.1, p.z ) * 0.035 * sin( t * 0.9 + how.z * 12.0 ); float a = cos( how.x ), b = sin( how.x ); p = vec3( p.x * a + p.z * b, p.y, p.z * a - p.x * b ) * how.y; n = vec3( normal.x * a + normal.z * b, normal.y, normal.z * a - normal.x * b ); w = p + at.xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4( w, 1.0 ); }`,
  fragmentShader: `varying vec3 w; varying vec3 n; varying vec3 o; varying vec2 h; varying float rim; ${head}
    void main() { vec3 N = normalize( n ), E = normalize( cameraPosition - w ); vec2 q = abs( n.y ) > 0.7 ? o.xz : o.zy; float a = fb( q * 3.0 + h.y * 9.0 ), f = ns( q * vec2( 150.0, 45.0 ) );
      vec3 c = mix( vec3( 0.072, 0.036, 0.018 ), vec3( 0.128, 0.070, 0.036 ), a ) * ( 0.65 + 0.7 * h.y ) * ( 0.82 + 0.36 * f ); c = mix( c, vec3( 0.050, 0.026, 0.016 ), 0.55 * smoothstep( 0.45, 0.10, o.y ) * step( 0.2, abs( o.x ) + 0.1 ) + 0.35 * smoothstep( 1.15, 1.30, o.y ) );
      c = mix( c, vec3( 0.200, 0.142, 0.096 ), 0.5 * smoothstep( 0.62, 0.40, o.y ) * smoothstep( 0.14, 0.02, abs( o.x ) ) ); N = normalize( N + 0.22 * vec3( f - 0.5, a - 0.5, f - 0.5 ) );
      float l = max( dot( N, S ) * 0.9 + 0.1, 0.0 ) * ${lit}, edge = pow( 1.0 - max( dot( N, E ), 0.0 ), 3.0 ); gl_FragColor = vec4( air( c * ( fill( N ) * 1.2 + sun() * l ) + sun() * edge * 0.06 * ${lit} * max( dot( -E, S ), 0.0 ), w ), 1.0 ); }` })
