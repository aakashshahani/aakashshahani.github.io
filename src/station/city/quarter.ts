import * as THREE from 'three'
import { breath } from '../breath'
import { compiled } from '../compiled'
import type { Engine } from '../engine'
import { load } from '../net'
import { Sight } from '../placing'
import { Blocks } from './blocks'
import { shine } from './ground'
import { paving } from './paving'
import { FIELD } from './light'
import { hang, type Hook } from './neon'
import { Plants } from './plants'
import { Posts } from './street'
import { deep, every, Ground, kept, pages, within, type Beat, type Box, type Edge, type Pt } from './quarter-map'
import { at, DAYLIGHT, NOISE, type Part } from './where'

/** A piece of the city where one can get down and walk or drive: its ground, what is painted on it, lamps, trees and signs. The houses are the big
 * map's own. The harbour front is made by hand (ground.ts); the island (isle.ts) and the road to the north (nathan.ts) are this. */

const TILE = 40
/** what is different from place to place */
export interface Area {
  /** where its files are */
  from: string
  box: Box
  edge: Edge
  /** the way its paving lies, as an angle */
  turn: number
  /** its sheet ends here, where the harbour front has its own */
  south?: number
}
const VERT = `uniform sampler2D uGround; uniform vec4 uArea; varying vec3 w; void main() { w = vec3( position.x + instanceMatrix[3].x, 0.0, position.z + instanceMatrix[3].z ); w.y = textureLod( uGround, ( w.xz - uArea.xy ) / uArea.zw, 0.0 ).r; gl_Position = projectionMatrix * viewMatrix * vec4( w, 1.0 ); }`
const FRAG = paving(`uniform sampler2D map; uniform float uSouth; const float LAWN = 1.0; vec2 spot( vec2 p ) { return ( p - AREA.xy ) / AREA.zw; } float floor_( vec2 p ) { return textureLod( uGround, spot( p ), 0.0 ).r; }
  vec3 photo( vec2 p, float wide ) { return wide > 0.0 ? textureLod( map, spot( p ), 4.0 ).rgb : texture2D( map, spot( p ) ).rgb; } bool gone( vec3 p ) { return p.z > uSouth; }`)
/** What is painted on the road and the rails in it: thin strips that follow the ground, a hair above it. */
const PAINT_V = 'attribute float what; attribute vec2 q; varying vec3 w; varying vec2 u; flat varying float k; void main() { w = position; u = q; k = what; vec4 v = viewMatrix * vec4( position, 1.0 ); float l = length( v.xyz ); v.xyz *= 1.0 - ( 0.03 + 0.008 * l ) / l; gl_Position = projectionMatrix * v; }'
const PAINT_F = `varying vec3 w; varying vec2 u; flat varying float k; ${NOISE} ${DAYLIGHT}
  void main() { vec3 E = cameraPosition - w; float dist = length( E ), px = length( fwidth( w.xz ) ), worn = ns( w.xz * 3.1 ) * 0.5 + ns( w.xz * 11.0 ) * 0.5, much, side = smoothstep( 1.0, 1.0 - clamp( fwidth( u.x ) * 1.5, 0.02, 1.0 ), abs( u.x ) ); vec3 a, o; E /= dist;
    if ( k < 0.5 ) { a = vec3( 0.50, 0.49, 0.46 ); much = 0.86 * smoothstep( 0.22, 0.42, worn ); } // white paint
    else if ( k < 1.5 ) { a = vec3( 0.16, 0.155, 0.15 ) * ( 0.8 + 0.4 * worn ); much = 0.8; } // the concrete the tracks lie in
    else { a = vec3( 0.30, 0.29, 0.28 ); much = 1.0; }
    o = a * light( w, vec3( 0.0, 1.0, 0.0 ) );
    if ( k > 1.5 ) { vec3 r = reflect( -E, normalize( vec3( ( ns( w.xz * 9.0 ) - 0.5 ) * 0.1, 1.0, ( ns( w.zx * 9.0 ) - 0.5 ) * 0.1 ) ) ); o += ( heaven( r ) * 0.55 + lamps( w + r * 5.0, vec3( 0.0, 1.0, 0.0 ) ) * 0.10 ) * ( 0.25 + 0.75 * pow( 1.0 - max( E.y, 0.0 ), 3.0 ) ); }
    gl_FragColor = vec4( air( o, w ), much * side * min( 1.0, 0.13 / max( px, 0.001 ) + ( k == 1.0 ? 1.0 : 0.0 ) ) ); }`

/** a line along `p`, in dashes, left out over these stretches of it */
export type Line = (p: Pt[], dash: [number, number] | null, over: [number, number][]) => void
export class Strips {
  /** side by side with others, only the outermost edges are soft */
  p: number[] = []; q: number[] = []; k: number[] = []; id: number[] = []
  private level: (x: number, z: number) => number
  constructor(level: (x: number, z: number) => number) { this.level = level }
  /** A strip `half` metres to each side of a line, from `from` to `to` metres along it. */
  line(at: ReturnType<typeof every>, half: number, kind: number, from = 0, to = 1e9, by = 0) {
    let was = -1
    for (const s of at) { if (s.s < from || s.s > to) { was = -1; continue } const n = this.p.length / 3; for (const e of [-1, 1]) { const x = s.x + s.dz * half * e, z = s.z - s.dx * half * e; this.p.push(x, this.level(x, z), z); this.q.push(by ? (by - e * half) / 0.95 : e, s.s); this.k.push(kind) } if (was >= 0) this.id.push(was, was + 1, n, n, was + 1, n + 1); was = n }
  }
  mesh(part: Part) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('q', new THREE.Float32BufferAttribute(this.q, 2)); g.setAttribute('what', new THREE.Float32BufferAttribute(this.k, 1)); g.setIndex(this.id)
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: at(part), vertexShader: PAINT_V, fragmentShader: PAINT_F, side: THREE.DoubleSide, transparent: true, depthWrite: false })); m.frustumCulled = false; m.renderOrder = 1; return m
  }
}

const unzip = async (f: string) => {
  const b = new Uint8Array(await (await load(f)).arrayBuffer())
  return b[0] === 0x1f && b[1] === 0x8b ? new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()) : b
}

export abstract class Streets {
  readonly area: Area
  root = new THREE.Group()
  ground!: Ground
  beat!: Beat
  posts: [number, number, number, number][] = []
  stand!: Posts
  part: Part & { uGround: { value: THREE.Texture | null } } = { uArea: { value: new THREE.Vector4() }, uTall: { value: null }, uLamp: { value: null }, uGround: { value: null } }
  trees: Pt[] = []
  /** all of it stands */
  ready = false
  /** what lies on the ground and is left out of the mirror */
  flat: THREE.Object3D[] = []
  protected e: Engine
  private tiles: { x: number; z: number; box: THREE.Box3 }[] = []
  private sheets: THREE.InstancedMesh[] = []
  protected near = new THREE.Group()
  private plants!: Plants
  private sees = new Sight()
  constructor(e: Engine, area: Area) { this.e = e; this.area = area; const { x, z, w, d } = area.box; this.part.uArea.value.set(x, z, w, d); this.root.visible = false } // a shader first met while drawing stops the picture for half a second

  /** where the cars and the people go */
  protected abstract lanes(): Beat
  /** the lines along the road */
  protected abstract lines(line: Line, s: Strips): void
  /** where signs hang */
  protected abstract hooks(): Hook[]
  /** whatever only this place has */
  protected async more(): Promise<void> {}

  async build() {
    const { from: FROM, box } = this.area, { w: W, d: D } = box, json = (f: string) => load(`${FROM}/${f}`).then((r) => r.json()), pics = new Blocks(this.e.renderer, FROM, true)
    const [w, t, k, l, lamps, trees, map] = await Promise.all([unzip(`${FROM}/walk.gz`), unzip(`${FROM}/tall.gz`), unzip(`${FROM}/kerb.gz`), unzip(`${FROM}/lamp.gz`), json('lamps.json'), json('trees.json'), pics.picture(`${FROM}/ground.ktx2`, 8)])
    const g = this.ground = new Ground(deep(w, W * 2, D * 2), deep(t, W, D), pages(k, W * 2, D * 2, 2), box, this.area.edge); await breath()
    const half = THREE.DataUtils.toHalfFloat, pic = (d: Uint16Array | Uint8Array<ArrayBuffer>, a: number, b: number, form: THREE.PixelFormat, mips: boolean) => { const x = new THREE.DataTexture(d as Uint8Array<ArrayBuffer>, a, b, form, d instanceof Uint16Array ? THREE.HalfFloatType : THREE.UnsignedByteType); x.unpackAlignment = 1; x.magFilter = THREE.LinearFilter; x.minFilter = mips ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter; x.generateMipmaps = mips; x.needsUpdate = true; return x }
    this.part.uTall.value = pic(g.high.map((v) => half(v / 50 / FIELD.high)), W, D, THREE.RedFormat, true); await breath()
    this.part.uGround.value = pic(g.low.map((v) => half(v / 200 - 5)), W, D, THREE.RedFormat, false); await breath()
    this.part.uLamp.value = pic(pages(l, W, D, 4) as Uint8Array<ArrayBuffer>, W, D, THREE.RGBAFormat, true); await breath()
    this.beat = this.lanes(); for (const q of this.beat.lanes) if (!q.tram) q.p = kept(q.p, (x, z) => g.kerb(x, z), 1.5, (x, z) => within(box, x, z, 2))
    g.clear(this.beat.lanes.map((q) => q.p)); await breath()
    this.floor(map, pic(g.kerbs as Uint8Array<ArrayBuffer>, W * 2, D * 2, THREE.RGFormat, true)); await breath()
    this.posts = (lamps as typeof this.posts).filter(([x, , z]) => g.kerb(x, z) < -0.3)
    this.stand = new Posts(this.posts, (x, z) => g.kerb(x, z), this.part)
    this.trees = (trees as number[][]).map((q) => [q[0], q[1]])
    this.plants = new Plants((trees as number[][]).map(([x, z, , h, r]) => ({ x, z, y: this.level(x, z), h, r, palm: r < 2.1 && h > 5 && h / r > 3.4 })), at(this.part)); await breath()
    const paint = this.paint(), signs = hang(this.hooks(), at(this.part)); this.flat = [...this.sheets, paint, this.stand.root, this.plants.root]
    this.near.add(paint, this.stand.root, signs); this.root.add(this.near, this.plants.root); await this.more()
    await compiled(this.e.renderer, this.root, this.e.camera, this.e.scene); this.root.visible = true
    this.e.floor.push(...this.flat); this.ready = true
  }
  level(x: number, z: number) { return this.ground.level(x, z) }

  /** The ground, in squares with a step every metre close by and every four further off. */
  private floor(map: THREE.Texture, kerb: THREE.Texture) {
    const { x: X, z: Z, w: W, d: D } = this.area.box, south = this.area.south ?? 1e9
    for (let z = Z; z < Z + D; z += TILE) for (let x = X; x < X + W; x += TILE) {
      let lo = 1e9, hi = -1e9; for (let j = 0; j <= TILE; j += 4) for (let i = 0; i <= TILE; i += 4) { const y = this.level(Math.min(X + W - 2, x + i), Math.min(Z + D - 2, z + j)); lo = Math.min(lo, y); hi = Math.max(hi, y) }
      if (hi > 1.7 && z < south) this.tiles.push({ x, z, box: new THREE.Box3(new THREE.Vector3(x, lo - 1, z), new THREE.Vector3(x + TILE, hi + 1, z + TILE)) })
    }
    const m = new THREE.ShaderMaterial({ uniforms: { ...at(this.part), ...shine, uGround: this.part.uGround, map: { value: map }, uKerb: { value: kerb }, uSouth: { value: south }, uTurn: { value: new THREE.Vector2(Math.cos(this.area.turn), Math.sin(this.area.turn)) } }, vertexShader: VERT, fragmentShader: FRAG })
    for (const n of [TILE, TILE / 4]) { const s = new THREE.InstancedMesh(new THREE.PlaneGeometry(TILE, TILE, n, n).rotateX(-Math.PI / 2).translate(TILE / 2, 0, TILE / 2), m, this.tiles.length); s.frustumCulled = false; s.renderOrder = 200; this.sheets.push(s); this.root.add(s) }
  }
  /** Lane lines, tram tracks, stop lines and the ways over for people on foot. */
  private paint() {
    const s = new Strips((x, z) => this.level(x, z)), g = this.ground, b = this.beat, { box } = this.area, bar = (x: number, z: number, u: number, v: number, half: number) => s.line(every([[x, z], [x + u, z + v]], 0.5), half, 0)
    const lines: Line = (p, dash, over) => {
      const q = every(p, 1); let on: typeof q = []
      const put = () => { if (on.length > 1) s.line(on, 0.055, 0); on = [] }
      for (const c of q) { const free = g.kerb(c.x, c.z) > 1.2 && !over.some(([u, v]) => c.s > u && c.s < v) && (!dash || c.s % (dash[0] + dash[1]) < dash[0]); if (free) on.push(c); else put() }
      put()
    }
    this.lines(lines, s)
    for (const l of b.lanes) if (!l.tram) for (const at of l.stop) { const q = every(l.p, 1, at + 0.6)[0]; if (q && within(box, q.x, q.z, 2)) bar(q.x + q.dz * 1.55, q.z - q.dx * 1.55, -q.dz * 3.1, q.dx * 3.1, 0.12) }
    // where people cross, two rows of short marks from kerb to kerb
    for (const way of b.zebra) for (const c of every(way, 1)) if (g.kerb(c.x, c.z) > 0.3) for (const by of [-1.5, 1.5]) bar(c.x + c.dz * by, c.z - c.dx * by, c.dx * 0.5, c.dz * 0.5, 0.09)
    return s.mesh(this.part)
  }
  /** along a street straight to the side, up to a wall of some height */
  protected walls(p: Pt[], gap: number, from: number, to: number) {
    const out: Hook[] = [], g = this.ground
    for (const side of [1, -1]) for (const c of every(p, gap, from + (side > 0 ? 0 : gap / 2))) {
      if (c.s > to) break
      const nx = c.dz * side, nz = -c.dx * side, y = this.level(c.x, c.z)
      for (let o = 6; o < 24; o += 0.5) if (g.tall(c.x + nx * o, c.z + nz * o) > y + 9.5) { const top = Math.min(...[1, 2, 3].map((q) => g.tall(c.x + nx * (o + q), c.z + nz * (o + q)))) - y; if (o > 6.5 && top > 14 && g.kerb(c.x + nx * (o - 1), c.z + nz * (o - 1)) < 0) out.push({ top: Math.min(top, 24), x: c.x + nx * (o - 0.4), y: this.level(c.x + nx * (o - 1), c.z + nz * (o - 1)), z: c.z + nz * (o - 0.4), nx: -nx, nz: -nz }); break }
    }
    return out
  }
  /** Whatever post stands in the way of the taxi's outline goes over. */
  hit(x: number, z: number, a: number, u: number, v: number) { return this.ready ? this.stand.hit(x, z, a, u, v) : 0 }
  step(dt: number, him: THREE.Vector3 | null) {
    if (!this.ready) return
    const { x: X, z: Z, w: W, d: D } = this.area.box, cam = this.e.camera.position, d = Math.hypot(Math.max(X - cam.x, 0, cam.x - X - W), Math.max(Z - cam.z, 0, cam.z - Z - D)), sight = this.sees.look(this.e.camera, this.e.level), n = [0, 0]
    this.near.visible = d < 350; this.plants.root.visible = d < 500; if (this.plants.root.visible) this.plants.step(cam)
    for (const t of this.tiles) if (sight.box(t.box)) { const k = t.box.distanceToPoint(cam) < 90 ? 0 : 1; this.sheets[k].instanceMatrix.array.set([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, t.x, 0, t.z, 1], n[k]++ * 16) }
    this.sheets.forEach((s, k) => { s.count = n[k]; s.visible = n[k] > 0; s.instanceMatrix.needsUpdate = true })
    this.stand.step(dt, him)
  }
}
