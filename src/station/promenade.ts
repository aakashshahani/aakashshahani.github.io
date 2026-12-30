import * as THREE from 'three'
import { compiled } from './compiled.ts'
import type { Engine, Pose } from './engine'
import type { Crowd, Passers, Stop } from './people'
import { Blocks } from './city/blocks'
import { FIELD, DAYLIGHT, NOISE, sky } from './city/light'
import { MASK, Pavement, shine } from './city/ground'
import { Plants } from './city/plants'
import { Posts } from './city/street'
import type { Cars } from './city/cars'
import { load } from './net'
import { Sight } from './placing'
import type { Quay } from './quay'
import { aloft, along, between, moved, unpack, within, type Row, type Ways } from './ways'

/** The way to the harbour front on foot: down the footbridge beside the road, with the water on the left, to the promenade
 * at its foot. It is a piece of the city itself, further east, from the same 3D map and under the same sky, and it is only
 * fetched for somebody who comes this way. Its shapes and maps are in public/city/east. */

/** What it needs of the city it is a part of. */
export interface Host {
  root: THREE.Object3D; blocks: Blocks; north: Blocks
  walk: Uint16Array; high: Uint16Array; low: Uint16Array
  /** the ground's height as the shaders read it */
  wet: { uGround: { value: THREE.Texture | null } }
  posts: Row[]
  hour: number
  /** of the harbour front, and too far off to be made out from here */
  plants: Plants; stand: Posts; table: { root: THREE.Object3D }; others: { root: THREE.Object3D } | null
  cars: Cars
  level(x: number, z: number): number
}

const V = new THREE.Vector3(), X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), SEA = 1.25
const DECK_V = `attribute vec3 how; varying vec3 w, n, k; void main() { w = position; n = normal; k = how; gl_Position = projectionMatrix * viewMatrix * vec4( w, 1.0 ); }`
const DECK_F = `varying vec3 w, n, k; ${NOISE} ${DAYLIGHT}
  float seam( vec2 f, vec2 half_, vec2 px, float wide ) { vec2 e = half_ - abs( f ); return max( 1.0 - smoothstep( wide, wide + px.x, e.x ), 1.0 - smoothstep( wide, wide + px.y, e.y ) ); }
  void main() {
    vec3 E = cameraPosition - w; float dist = length( E ); E /= dist; vec3 N = normalize( n ); if ( dot( N, E ) < 0.0 ) N = -N; vec3 a; float gloss = 0.0; vec2 q = k.xy, px = fwidth( q ) + 1e-4; float far = max( px.x, px.y ), near = smoothstep( 0.02, 0.003, far );
    vec2 wg = mod( w.xz, 16.0 ); float g1 = grit( wg * 55.0 ), g2 = grit( wg * 160.0 ), big = ns( q * 0.45 ) * 0.6 + ns( q * 1.9 + 7.0 ) * 0.4, damp = smoothstep( 0.45, 0.75, ns( q * vec2( 0.5, 0.9 ) + 3.0 ) * 0.6 + ns( q * 2.6 ) * 0.4 );
    if ( k.z < 0.5 ) {
      // small granite setts, a smooth band along either side, and every so often a yellow strip that can be felt underfoot
      float edge = abs( q.y ) - 1.12, at = mod( q.x + 4.0, 10.8 ), strip = step( at, 0.4 ) * step( edge, 0.0 );
      vec2 c = q / vec2( 0.1, 0.2 ); c.y += 0.5 * mod( floor( c.x ), 2.0 ); vec2 id = floor( c ), f = ( fract( c ) - 0.5 ) * vec2( 0.1, 0.2 ); float joint = seam( f, vec2( 0.05, 0.1 ), px, 0.0022 ) * smoothstep( 0.05, 0.012, far );
      a = mix( vec3( 0.235, 0.218, 0.198 ), vec3( 0.315, 0.285, 0.250 ), h2( id ) ) * ( 0.88 + 0.24 * h2( id + 7.0 ) );
      // now and then a row of darker ones
      a *= 1.0 - 0.30 * step( mod( q.x, 2.7 ), 0.2 );
      if ( edge > 0.0 ) { vec2 d = vec2( mod( q.x, 0.6 ) - 0.3, edge - 0.2 ); a = vec3( 0.27, 0.255, 0.235 ) * ( 0.94 + 0.12 * h2( vec2( floor( q.x / 0.6 ), sign( q.y ) ) ) ); joint = max( seam( d, vec2( 0.3, 0.2 ), px, 0.003 ) * smoothstep( 0.08, 0.02, far ), 0.0 ); }
      if ( strip > 0.5 ) { vec2 d = ( fract( vec2( at, q.y ) / 0.0571 ) - 0.5 ) * 0.0571; float stud = smoothstep( 0.0150, 0.0110, length( d ) ), rim = smoothstep( 0.0185, 0.0150, length( d ) ) - stud; a = vec3( 0.52, 0.36, 0.075 ) * ( 0.80 + 0.25 * big ) * ( 1.0 + near * ( 0.22 * stud - 0.40 * rim ) ); joint = seam( vec2( mod( at, 0.4 ) - 0.2, mod( q.y, 0.4 ) - 0.2 ), vec2( 0.2 ), px, 0.002 ); }
      a *= 1.0 - 0.45 * joint; a *= 0.80 + 0.34 * big; a *= 1.0 + near * ( ( g1 - 0.5 ) * 0.26 + ( g2 - 0.5 ) * 0.30 );
      // dirt gathers where the walls stand on it, and gum in the middle
      float foot = smoothstep( 0.22, 0.0, k.y > 0.0 ? 1.5 - k.y : 1.5 + k.y ); a *= 1.0 - 0.35 * foot; vec2 gum = q * 1.7; a *= 1.0 - 0.4 * near * step( 0.90, h2( floor( gum ) + 3.0 ) ) * smoothstep( 0.045, 0.03, length( fract( gum ) - 0.5 ) );
      N = normalize( N + near * vec3( g1 - 0.5, 0.0, g2 - 0.5 ) * 0.10 ); gloss = 0.35 + 0.65 * damp;
    } else if ( k.z < 1.5 ) {
      // concrete, cast in lengths, streaked by rain
      float run = ns( vec2( q.x * 5.0, q.y * 0.6 ) ), len = abs( mod( q.x, 3.0 ) - 1.5 ); a = vec3( 0.335, 0.315, 0.285 ) * ( 0.86 + 0.26 * big ) * ( 0.92 + 0.16 * run ); a *= 1.0 - 0.28 * smoothstep( 0.55, 0.95, ns( vec2( q.x * 9.0, 0.3 ) ) ) * smoothstep( 0.0, 0.75, q.y ); a *= 1.0 - 0.6 * smoothstep( 1.488 - px.x, 1.492, len ); a *= 1.0 + near * ( ( g1 - 0.5 ) * 0.20 + ( grit( vec2( q.x, q.y ) * 90.0 ) - 0.5 ) * 0.22 ); a *= 1.0 - 0.4 * smoothstep( 0.10, 0.0, q.y ); gloss = 0.05;
    } else { a = vec3( 0.30, 0.31, 0.32 ); gloss = 1.0; }
    vec3 o = a * light( w, N ), r = reflect( -E, N );
    if ( k.z > 1.5 ) o = o * 0.5 + heaven( vec3( r.x, abs( r.y ), r.z ) ) * 0.24 + lamps( w, r ) * 0.10;
    else { float f = 0.03 + 0.55 * pow( 1.0 - max( dot( N, E ), 0.0 ), 5.0 ), wet_ = gloss * smoothstep( 0.2, 0.75, uDusk ) + uRain; o *= 1.0 - 0.22 * min( wet_, 1.0 ); vec3 up = vec3( r.x, abs( r.y ) + 0.04, r.z ); o += min( heaven( normalize( up ) ), vec3( 3.0 ) ) * f * min( wet_, 1.2 ) * 0.7 + lamps( w + r * 1.6, vec3( 0.0, 1.0, 0.0 ) ) * f * wet_ * 0.5; }
    gl_FragColor = vec4( air( o, w ), 1.0 );
  }`

/** A mesh in the making: corners with a normal and where on which part of it they are. */
export class Built {
  p: number[] = []; n: number[] = []; h: number[] = []; i: number[] = []
  corner(p: THREE.Vector3, n: THREE.Vector3, a: number, b: number, k: number) { this.p.push(p.x, p.y, p.z); this.n.push(n.x, n.y, n.z); this.h.push(a, b, k); return this.p.length / 3 - 1 }
  /** a round bar from one spot to another */
  bar(a: THREE.Vector3, b: THREE.Vector3, r: number, sides = 7) {
    const d = b.clone().sub(a).normalize(), u = new THREE.Vector3(Math.abs(d.y) > 0.9 ? 1 : 0, Math.abs(d.y) > 0.9 ? 0 : 1, 0).cross(d).normalize(), v = d.clone().cross(u), o = this.p.length / 3
    for (const e of [a, b]) for (let j = 0; j < sides; j++) { const t = (j / sides) * 6.2832, m = u.clone().multiplyScalar(Math.cos(t)).addScaledVector(v, Math.sin(t)); this.corner(e.clone().addScaledVector(m, r), m, 0, 0, 2) }
    for (let j = 0; j < sides; j++) { const k = (j + 1) % sides; this.i.push(o + j, o + sides + j, o + k, o + k, o + sides + j, o + sides + k) }
  }
  mesh() {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('how', new THREE.Float32BufferAttribute(this.h, 3)); g.setIndex(this.i); g.computeBoundingSphere()
    return new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { ...sky }, vertexShader: DECK_V, fragmentShader: DECK_F, side: THREE.DoubleSide }))
  }
}
/** at which point of the way he starts: just past where the footway leaves the road */
const TOP = 9
/** The parapets: how thick and how high, and the handrail over them. */
const WALL = { thick: 0.26, high: 0.80, rail: 1.06 }

export class Promenade {
  root = new THREE.Group()
  /** at the top of the footbridge, the harbour on his left */
  start = { x: 0, z: 0, heading: 0 }
  ways!: Ways
  people: Passers | null = null
  /** he has come to the end of it and the walk along the water is not there (its files did not come): on to the harbour front in one step */
  get over() { return !this.quay?.ready && this.gone_ > this.long + 13 }
  /** the walk along the water, from the foot of this footbridge to the harbour front */
  quay: Quay | null = null
  private longer: Promise<void> | null = null
  /** Have that ready too. Asked twice it is built once; a failed download may be tried again. */
  extend(crowd?: Crowd) {
    return this.longer ??= (async () => { await this.build(crowd); const { Quay } = await import('./quay'), q = new Quay(this.e, this.city); await q.build(crowd, this.ways.road); this.quay = q })().catch((err) => { this.longer = null; throw err })
  }
  private gone_ = 0
  private long = 1e3
  blocks: Blocks
  private floor!: Pavement
  private plants!: Plants
  private posts!: Posts
  private near = new THREE.Group()
  private sees = new Sight()
  private e: Engine
  private city: Host
  private made: Promise<void> | null = null
  constructor(e: Engine, city: Host) { this.e = e; this.city = city; this.blocks = new Blocks(e.renderer, '/city/east') }
  /** Have it ready; asked twice it is built once, and a failed download may be tried again. */
  build(crowd?: Crowd) { return this.made ??= this.make(crowd).catch((err) => { this.made = null; throw err }) }
  private async make(crowd?: Crowd) {
    const [buf] = await Promise.all([load('/city/east/ways.gz').then((r) => r.arrayBuffer()), this.blocks.open().then(() => this.blocks.outline())])
    const raw = new Uint8Array(buf), open_ = raw[0] === 0x1f && raw[1] === 0x8b ? new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()) : raw
    const m = this.ways = unpack(open_), { city, e } = this, first = m.way[TOP], next = m.way[TOP + 2]
    this.start = { x: first[0], z: first[1], heading: Math.atan2(next[0] - first[0], next[1] - first[1]) }; this.long = along(m.way, first[0], first[1]).long; this.edge = null
    this.maps(); this.clear()
    const mask = new THREE.DataTexture(m.mask, m.w * 4, m.d * 4); mask.magFilter = THREE.LinearFilter; mask.minFilter = THREE.LinearMipmapLinearFilter; mask.generateMipmaps = true; mask.needsUpdate = true
    this.floor = new Pavement(city.blocks, '/city/east')
    await this.floor.build([[6, -5], [7, -5], [6, -4], [7, -4], [6, -3]], city.wet.uGround.value!, mask, m.quay, (x, z) => city.level(x, z))
    // the same ground as everywhere, with the picture of what is road, land and grass from here
    for (const t of this.floor.meshes) { const s = t.material as THREE.ShaderMaterial; s.fragmentShader = moved(s.fragmentShader, MASK, m) }
    e.floor.push(...this.floor.meshes)
    this.plants = new Plants(m.trees.map(([x, z, y, h, r]) => ({ x, z, y, h, r, palm: false })))
    this.posts = this.lamps(m.lamps)
    // too small and too far from the water to show in it. People have to stay: they are bent for the mirror, once for both pictures
    const fixed = [this.deck(), this.rails(), this.posts.root]; e.floor.push(...fixed, this.plants.root)
    this.near.add(...fixed)
    if (crowd) await this.folk(crowd)
    this.root.add(this.blocks.root, this.floor.root, this.plants.root, this.near); city.root.add(this.root)
    this.blocks.step(e.camera); await compiled(e.renderer, this.root, e.camera, e.scene)
  }
  /** Write the heights of here into the city's own maps, where he, the camera and the shaders look them up. */
  private maps() {
    const { city, ways: m } = this, ox = m.x - FIELD.x, oz = m.z - FIELD.z, W = FIELD.w
    for (let j = 0; j < m.d * 2; j++) city.walk.set(m.walk.subarray(j * m.w * 2, (j + 1) * m.w * 2), (oz * 2 + j) * W * 2 + ox * 2)
    const tall = sky.uTall.value!, lamp = sky.uLamp.value!, low = city.wet.uGround.value!, half = THREE.DataUtils.toHalfFloat, data = (x: THREE.Texture) => (x.image as { data: Uint16Array }).data, T = data(tall), L = data(lamp), G = data(low)
    for (let j = 0; j < m.d; j++) for (let i = 0; i < m.w; i++) {
      const k = (oz + j) * W + ox + i, q = j * m.w + i
      city.high[k] = m.tall[q]; T[k] = half(m.tall[q] / 50 / FIELD.high); city.low[k] = m.ground[q]; G[k] = half(m.ground[q] / 200 - 5); for (let c = 0; c < 4; c++) L[k * 4 + c] = m.lit[q * 4 + c]
    }
    tall.needsUpdate = lamp.needsUpdate = low.needsUpdate = true
  }
  /** Take the coarse shapes of the far city away where the detailed ones stand. */
  private clear() {
    const { ways: m } = this
    for (const o of this.city.north.root.children as THREE.Mesh[]) {
      const g = o.geometry, at = g.getAttribute('position') as THREE.InterleavedBufferAttribute, v = at.data.array, w = at.data.stride, I = g.index!, a = I.array, keep: number[] = []
      const { x: sx, z: sz } = o.scale, { x: px, z: pz } = o.position; let cut = false
      for (let i = 0; i < a.length; i += 3) {
        const x = ((v[a[i] * w] + v[a[i + 1] * w] + v[a[i + 2] * w]) / 3) * sx + px, z = ((v[a[i] * w + 2] + v[a[i + 1] * w + 2] + v[a[i + 2] * w + 2]) / 3) * sz + pz, u = Math.floor(x - m.x), t = Math.floor(z - m.z)
        if ((u >= 0 && t >= 0 && u < m.w && t < m.d && m.gone[t * m.w + u]) || within(m.house, x, z)) cut = true; else keep.push(a[i], a[i + 1], a[i + 2])
      }
      if (cut) g.setIndex(new THREE.BufferAttribute(new Uint32Array(keep), 1))
    }
  }
  /** The city's own lamp posts. Theirs only stand where its ground does, so these are set up there and moved. */
  private lamps(rows: Row[]) {
    const by = 600, p = new Posts(rows.map(([x, y, z, k]) => [x - by, y, z + by, k ? 1 : 0]), () => 0), road = rows.filter((r) => !r[3])
    for (const o of p.root.children as THREE.Mesh[]) {
      const a = o.geometry.getAttribute('where') as THREE.InstancedBufferAttribute
      for (let i = 0; i < a.count; i++) { a.setX(i, a.getX(i) + by); a.setZ(i, a.getZ(i) - by); if (road.length && !this.low(a.getX(i), a.getZ(i))) { const w = along(this.ways.way, a.getX(i), a.getZ(i)); a.setW(i, Math.sin(w.s) > 0 ? 0.76 : -2.38) } }
    }
    this.city.posts.push(...rows)
    return p
  }
  private low(x: number, z: number) { return this.ways.lamps.some((l) => l[3] && Math.abs(l[0] - x) < 0.1 && Math.abs(l[2] - z) < 0.1) }
  /** Middle, direction and the way to the water's side, at each point of the footbridge. */
  private spine() {
    const { way } = this.ways; let s = 0
    return way.map(([x, z, y, w], i) => {
      const a = way[Math.max(0, i - 1)], b = way[Math.min(way.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]), dx = (b[0] - a[0]) / l, dz = (b[1] - a[1]) / l; if (i) s += Math.hypot(x - way[i - 1][0], z - way[i - 1][1])
      return { p: new THREE.Vector3(x, y, z), sea: new THREE.Vector3(dz, 0, -dx), up: new THREE.Vector3((-dx * (b[2] - a[2])) / l, 1, (-dz * (b[2] - a[2])) / l).normalize(), w, s }
    })
  }
  /** The footbridge as he walks on it: paving, a parapet on either side and a handrail. What carries it is from the map. */
  private deck() {
    const b = new Built(), S = this.spine(), T = WALL.thick, H = WALL.high
    // across, for the water's side: how far out, how high, which way it faces (out, up), and what it is
    const wall: [number, number, number, number][] = [[0, 0.0, -1, 0], [0, H - 0.03, -1, 0], [0, H - 0.03, -0.7, 0.7], [0.03, H, -0.7, 0.7], [0.03, H, 0, 1], [T - 0.03, H, 0, 1], [T - 0.03, H, 0.7, 0.7], [T, H - 0.03, 0.7, 0.7], [T, H - 0.03, 1, 0], [T, -0.55, 1, 0]]
    // where it runs low its sides go down to the ground: the map has holes there
    const down = S.map((q) => { const y = q.p.y - this.city.level(q.p.x + q.sea.x * (q.w + 2.5), q.p.z + q.sea.z * (q.w + 2.5)); return y < 4.2 ? Math.max(0.55, y + 0.1) : 0.55 })
    for (const side of [1, -1]) {
      const from = b.p.length / 3
      for (const [i, q] of S.entries()) for (const [o, y_, nx, ny] of wall) { const y = y_ < -0.5 ? -down[i] : y_; b.corner(V.copy(q.p).addScaledVector(q.sea, side * (q.w + o)).setY(q.p.y + y + 0.02), new THREE.Vector3().copy(q.sea).multiplyScalar(side * nx).setY(ny), q.s, y > H - 0.01 ? o : Math.max(0, y), 1) }
      const n = wall.length; for (let i = 0; i + 1 < S.length; i++) for (let j = 0; j < n - 1; j += 2) { const u = from + i * n + j; b.i.push(u, u + 1, u + n, u + n, u + 1, u + n + 1) }
      // the end of it, at the foot
      const e = from + (S.length - 1) * n; for (let j = 1; j < n - 1; j++) b.i.push(e, e + j, e + j + 1)
    }
    const from = b.p.length / 3; for (const q of S) for (const o of [-1, 1]) b.corner(V.copy(q.p).addScaledVector(q.sea, o * (q.w + 0.01)).setY(q.p.y + 0.025), q.up, q.s, o * q.w, 0)
    for (let i = 0; i + 1 < S.length; i++) { const u = from + i * 2; b.i.push(u, u + 1, u + 2, u + 2, u + 1, u + 3) }
    return b.mesh()
  }
  /** Handrails on the footbridge, and the railing along the water. */
  private rails() {
    const b = new Built(), S = this.spine(), at = (i: number, side: number, y: number) => { const q = S[i]; return q.p.clone().addScaledVector(q.sea, side * (q.w + 0.10)).setY(q.p.y + y) }
    for (const side of [1, -1]) for (let i = 0; i < S.length; i++) { b.bar(at(i, side, WALL.high), at(i, side, WALL.rail), 0.014, 5); if (i) { b.bar(at(i - 1, side, WALL.rail), at(i, side, WALL.rail), 0.026, 8); b.bar(at(i - 1, side, WALL.high + 0.12), at(i, side, WALL.high + 0.12), 0.010, 5) } }
    const L = this.shore; for (let i = 0; i < L.length; i++) {
      const [x, z] = L[i], y = this.city.level(x - 0.9, z - 0.9), p = (h: number, q = L[i]) => new THREE.Vector3(q[0], y + h, q[1]); if (Math.hypot(x, z) === 0) continue
      b.bar(p(-0.3), p(1.08), 0.030, 6); if (i) for (const [h, r] of [[1.08, 0.030], [0.84, 0.012], [0.62, 0.012], [0.40, 0.012], [0.18, 0.012]]) b.bar(p(h, L[i - 1]), p(h), r, r > 0.02 ? 7 : 4)
    }
    return b.mesh()
  }
  private edge: [number, number][] | null = null
  /** The railing's line along the water: straight, half a metre in from the edge of the quay, a post every metre and a half. */
  private get shore() {
    if (this.edge) return this.edge
    const { way, w, d, x: X, z: Z, mask } = this.ways, a = way[way.length - 7], b = way[way.length - 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]), dx = (b[0] - a[0]) / l, dz = (b[1] - a[1]) / l, out: [number, number, number][] = []
    const land = (x: number, z: number) => { const i = Math.floor((x - X) * 4), j = Math.floor((z - Z) * 4); return i >= 0 && j >= 0 && i < w * 4 && j < d * 4 && mask[(j * w * 4 + i) * 4 + 1] > 128 }
    for (let s = -96; s < 62; s += 1.5) { const x = b[0] + dx * s, z = b[1] + dz * s; for (let o = 2; o < 16; o += 0.1) if (!land(x + dz * o, z - dx * o)) { out.push([s, o, 0]); break } }
    // the scan's edge is ragged: a straight line through its middle
    const off = out.map((q) => q[1]), smooth = off.map((_, i) => { const r = off.slice(Math.max(0, i - 9), i + 10).sort((p, q) => p - q); return r[r.length >> 1] })
    return (this.edge = out.map(([s], i) => { const r = smooth.slice(Math.max(0, i - 6), i + 7), o = r.reduce((p, q) => p + q, 0) / r.length - 0.45; return [b[0] + dx * s + dz * o, b[1] + dz * s - dx * o] as [number, number] }))
  }
  /** A spot on the footbridge, `s` metres down it and `o` of the way from its middle to the water's side. */
  spot(s: number, o: number): [number, number] {
    const S = this.spine(); let i = 1; while (i < S.length - 1 && S[i].s < s) i++
    const a = S[i - 1], b = S[i], u = (s - a.s) / (b.s - a.s), w = (a.w + (b.w - a.w) * u - 0.35) * o; return [a.p.x + (b.p.x - a.p.x) * u + a.sea.x * w, a.p.z + (b.p.z - a.p.z) * u + a.sea.z * w]
  }
  /** Others out for the evening: somebody running, two walking up, somebody on the phone, two fishing. */
  private async folk(crowd: Crowd) {
    const { Passers } = await import('./people'), at = (s: number, o: number, ...r: [Stop[2]?, number?, number?]) => [...this.spot(s, o), ...r] as Stop, sea = Math.atan2(this.spine()[30].sea.x, this.spine()[30].sea.z), L = this.long
    const S = this.shore, by = (i: number, back: number) => { const q = this.spine()[40].sea, [x, z] = S[Math.min(S.length - 1, i)]; return [x - q.x * back, z - q.z * back] as [number, number] }
    this.people = new Passers(crowd, [
      { who: 0, pace: 2.7, stops: [at(L - 1, 0.55), at(60, 0.6), at(14, 0.5), at(60, 0.5), at(L - 1, 0.6)] },
      { who: 5, pace: 1.2, stops: [at(L - 4, -0.55), at(70, -0.55), at(12, -0.5), at(70, -0.55)] },
      { who: 3, stops: [[...this.spot(58, 0.86), 'stand', 0, sea + 0.3]], rest: 'ftext', phone: true },
      { who: 4, stops: [[...by(52, 0.62), 'stand', 0, sea]], rest: 'idle', does: ['look', 'scratch'] },
      { who: 7, stops: [[...by(61, 0.66), 'stand', 0, sea - 0.25]], rest: 'idle', does: ['look', 'talk'] },
      { who: 1, pace: 1.25, stops: [[...by(40, 2.6)], [...by(76, 2.9)], [...by(88, 1.2), 'look', 8, sea]] as Stop[] },
    ])
    // whoever steps aside on the footbridge stays up on it, and is not measured by the quay below
    this.people.height = (x, z) => aloft(this.ways.way, x, z) ?? this.city.level(x, z); this.near.add(this.people.root); this.near.add(this.rods([52, 54, 61]))
  }
  /** Fishing rods leaning on the railing, their lines out over the water, and a bucket. */
  private rods(at: number[]) {
    const b = new Built(), out = this.spine()[40].sea
    for (const [n, i] of at.entries()) {
      const [x, z] = this.shore[i], [x1, z1] = this.shore[i + 1], y = this.city.level(x - out.x, z - out.z), mid = new THREE.Vector3((x + x1) / 2, y, (z + z1) / 2), from = mid.clone().addScaledVector(out, -0.42).setY(y + 0.02), over = mid.clone().setY(y + 1.12), d = over.clone().sub(from).normalize()
      let a = from; for (let k = 1; k <= 6; k++) { const l = k * 0.52, bend = 0.012 * k * k * k * 0.5, q = from.clone().addScaledVector(d, l).add(new THREE.Vector3(out.x * bend, -bend * 0.55, out.z * bend)); b.bar(a, q, 0.012 - k * 0.0016, 5); a = q }
      b.bar(a, a.clone().addScaledVector(out, 1.4 + n * 0.3).setY(1.2), 0.0016, 3)
      if (n !== 1) { const c = mid.clone().addScaledVector(out, -0.5); c.x += 0.55; c.z -= 0.55; b.bar(c, c.clone().setY(y + 0.27), 0.13, 14) }
    }
    return b.mesh()
  }
  /** Where the railing over the water is best leaned on, half way down, and what the camera sees then. */
  get rest(): { at: [number, number]; look: [number, number, number]; pose: Pose } {
    if (this.him && this.quay?.here(this.him)) return this.quay.rest(this.him)
    const q = this.spine()[24], [x, z] = this.spot(q.s, 0.98), e = q.p.clone().addScaledVector(q.sea, -0.5); return { at: [x, z], look: [x + q.sea.x * 60, q.p.y, z + q.sea.z * 60], pose: { p: [e.x + 1.9, q.p.y + 1.72, e.z - 1.75], t: [x - 9 + q.sea.x * 9, q.p.y + 1.25, z + 9 + q.sea.z * 9], fov: 56 } }
  }
  /** The harbour front's cars, lent to the road beside him: a few along its two lanes, and nobody draws the others. */
  private slot = new Map<object, number>()
  private clock = 0
  private jolt: Cars['jolt'] = null
  private pass: Cars['jolt'] = (c, M) => {
    let n = this.slot.get(c); if (n === undefined) this.slot.set(c, (n = this.slot.size))
    const roads = this.quay?.ready ? this.quay.lanes : this.ways.road, R = roads.length
    if (n > (R > 2 ? 15 : 6)) { M.setPosition(0, -900, 0); return }
    const line = roads[n % R], long = (line.length - 1) * 3, s = (Math.floor(n / R) * long * (R > 2 ? 0.26 : 0.29) + (n % R) * 21 + this.clock * (n % 2 ? 11.5 : 10.5)) % long, i = Math.min(line.length - 2, Math.floor(s / 3)), u = s / 3 - i, a = line[i], b = line[i + 1]
    X.set(b[0] - a[0], b[2] - a[2], b[1] - a[1]).normalize(); Z.crossVectors(X, Y.set(0, 1, 0)).normalize(); Y.crossVectors(Z, X)
    // it comes into view and goes out of it small, at either end of the road
    const k = Math.min(1, s / 14, (long - s) / 14) + 0.001
    M.makeBasis(X, Y, Z).scale(V.setScalar(k)).setPosition(a[0] + (b[0] - a[0]) * u, a[2] + (b[2] - a[2]) * u + 0.03, a[1] + (b[1] - a[1]) * u)
  }
  /** What cannot be made out from the other end is not drawn while he is at this one. */
  private away = false
  private lend(on: boolean) {
    // the nearer he comes to the harbour front the more of it there is: its houses first, its trees, its lamps, its people
    const { city } = this, x = this.him?.x ?? 0, show = this.quay?.ready ? [850, 760, 700, 600, 640] : [0, 0, 0, 0, 0]
    for (const [i, o] of [city.blocks.root, city.plants.root, city.stand.root, city.table.root, city.others?.root].entries()) if (o && (on || this.away)) o.visible = !on || x < show[i]
    if (on !== this.away) {
      this.away = on
      // the houses on the land side stand too far back to show in the water from here
      const { floor } = this.e, out = [city.north.root, this.blocks.root, city.cars.root]; if (on) floor.push(...out); else for (const o of out) floor.splice(floor.indexOf(o), 1)
      if (on) { this.jolt = city.cars.jolt; city.cars.jolt = this.pass } else city.cars.jolt = this.jolt
    }
  }
  /** Is he on this side of the city at all? */
  here(p: { x: number; z: number }) { return this.quay?.ready ? p.x > 545 && p.z < -97 : p.x > 700 }
  private him: THREE.Vector3 | null = null
  private was = -1
  /** `him` is where he is. The evening comes on as he goes down: by the foot of the footbridge all the lamps are lit. */
  step(dt: number, him: THREE.Vector3 | null, man?: Parameters<Passers['step']>[1]) {
    if (!this.root.parent) return
    const cam = this.e.camera.position, close = Math.hypot(cam.x - 890, cam.z + 440) < 420; this.near.visible = close
    this.blocks.step(this.e.camera); this.floor.step(cam, this.sees.look(this.e.camera, this.e.level)); if (close) this.plants.step(cam)
    this.him = him; this.lend(!!him && this.here(him)); this.clock += dt; this.quay?.step(dt, him, man)
    if (!him || !this.here(him)) { this.gone_ = 0; this.was = -1; return }
    const { s } = along(this.ways.way, him.x, him.z); this.gone_ = s
    // up here the mirror is the sea's; on the promenade it lies on the paving again, where the puddles are
    if (him.y > 5.4 && him.x > 845) this.e.level = shine.uLevel.value = SEA
    if (this.was < 0) this.was = this.city.hour
    if (this.was < 0.6) this.city.hour = Math.max(this.city.hour, Math.min(0.62, this.was + (0.62 - this.was) * THREE.MathUtils.clamp(s / this.long, 0, 1)))
    if (!man || !this.people) return
    this.people.step(dt, man)
    // who goes round him keeps inside the walls
    for (const { who } of this.people.all) { const p = who.move.pos, [x, z] = between(this.ways.way, p.x, p.z, 0.36); if (x !== p.x || z !== p.z) { p.x = x; p.z = z; who.place() } }
  }
}
