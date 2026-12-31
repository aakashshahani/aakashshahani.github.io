import * as THREE from 'three'
import { breath } from '../breath'
import type { Engine } from '../engine'
import { load } from '../net'
import { Sight } from '../placing'
import { LEFT_OUT } from './big/earth'
import { BIG, type Ways } from './big/plan'
import { wide } from './big/wide'
import { shine } from './ground'
import { ACROSS, Land, SPAN } from './land'
import { half, SIDE, type Tile } from './land-tile'
import { PAINT, Paint, paintVert } from './paint'
import { paving } from './paving'
import { Plants } from './plants'
import { Posts } from './street'
import { at, type Place } from './where'

/** The ground round the visitor, wherever on the map he goes: squares of it come before he gets there and go behind him (land.ts keeps the
 * numbers). Its pictures lie on the graphics card in rolls, and one sheet with a step every metre follows them, let into the big map's own. */

const FROM = '/city/land', CELL = 32, REACH = 288, CLOSE = 72, FADE = 48
/** the way slabs lie; most streets here run a little off north */
const TURN = 0.07
const HEAD = `uniform sampler2D uLand, uAir; uniform vec4 uRect;
  vec2 roll( vec2 p ) { return p / ${SPAN}.0; }
  float coarse( vec2 p ) { return textureLod( uLand, ( p - vec2( ${BIG.x}.0, ${BIG.z}.0 ) ) / vec2( ${BIG.w}.0, ${BIG.d}.0 ), 0.0 ).r; }
  // towards the rim of the sheet it takes on the heights of the map round it
  float rim( vec2 p ) { vec2 a = min( p - uRect.xy, uRect.zw - p ); return smoothstep( ${FADE}.0, 2.0, min( a.x, a.y ) ); }
  // how far inside what the harbour front draws: the sheet runs a little way under its edge, a few centimetres lower, so that no gap shows
  uniform float uFront; float inner( vec2 p ) { vec2 a = min( p - vec2( ${LEFT_OUT[0]}.0, ${LEFT_OUT[1]}.0 ), vec2( ${LEFT_OUT[2]}.0, ${LEFT_OUT[3]}.0 ) - p ); return uFront > 0.5 ? min( a.x, a.y ) : -99.0; }`
const VERT = `uniform sampler2D uGround; varying vec3 w; ${HEAD}
  void main() { vec2 p = position.xz + instanceMatrix[3].xz; float k = rim( p ), y = textureLod( uGround, roll( p ), 0.0 ).r; if ( k > 0.0 ) y = mix( y, coarse( p ), k ); y -= 0.05 * smoothstep( -1.0, 1.0, inner( p ) ); w = vec3( p.x, y - position.y * 0.6, p.y ); gl_Position = projectionMatrix * viewMatrix * vec4( w, 1.0 ); }`
const frag = (what: string, more = '', edge = '2.0') => `#define ${what}
${paving(`${HEAD} ${more} const float LAWN = 0.7; vec2 spot( vec2 p ) { return roll( p ); } float floor_( vec2 p ) { return textureLod( uGround, roll( p ), 0.0 ).r; }
  vec3 photo( vec2 p, float wide ) { vec2 u = ( p - vec2( ${BIG.x}.0, ${BIG.z}.0 ) ) / vec2( ${BIG.w}.0, ${BIG.d}.0 ); return wide > 0.0 ? textureLod( uAir, u, 2.5 ).rgb : texture2D( uAir, u ).rgb; }
  bool gone( vec3 p ) { return p.y < 1.3 || inner( p.xz ) > ${edge}; }`)}`
/** the road of a bridge: a sheet of its own over the ground, where the picture of bridges has one */
const DECK = 'uniform sampler2D uDeck; float deck_( vec2 p ) { return texture2D( uDeck, roll( p ) ).g; }'
const DECK_V = `uniform sampler2D uDeck; varying vec3 w; ${HEAD} void main() { vec2 p = position.xz + instanceMatrix[3].xz; w = vec3( p.x, textureLod( uDeck, roll( p ), 0.0 ).r + 0.03 - position.y * 0.3, p.y ); vec4 v = viewMatrix * vec4( w, 1.0 ); float l = length( v.xyz ); v.xyz *= 1.0 - ( 0.05 + 0.007 * l ) / l; gl_Position = projectionMatrix * v; }`

/** a piece of the sheet in `n` steps, its edge turned down so that no gap shows beside a coarser one */
function sheet(n: number) {
  const p: number[] = [], id: number[] = [], m = n + 3, s = CELL / n
  for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) p.push(Math.min(n, Math.max(0, i - 1)) * s, i === 0 || j === 0 || i === m - 1 || j === m - 1 ? 1 : 0, Math.min(n, Math.max(0, j - 1)) * s)
  for (let j = 0; j < m - 1; j++) for (let i = 0; i < m - 1; i++) { const a = j * m + i; id.push(a, a + m, a + 1, a + 1, a + m, a + m + 1) }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(id); return g
}
type Lamp = [number, number, number, number]
interface Piece { posts: Posts; lamps: Lamp[]; x: number; z: number }

export class Terrain {
  root = new THREE.Group()
  land!: Land
  part: Place & { uRoll: { value: THREE.Vector2 } }
  /** the lamps of the squares that are there, and told when that changes */
  lamps: Lamp[] = []
  onChange: (() => void) | null = null
  /** where the sheet lies: x0, z0, x1, z1 */
  rect: [number, number, number, number] = [0, 0, 0, 0]
  /** how long the slowest square took, unpacking it off the page and laying it on it, in milliseconds */
  took = { apart: 0, here: 0, bytes: 0, count: 0 }
  private uRect = { value: new THREE.Vector4() }
  private e: Engine
  private pics!: Record<'low' | 'high' | 'glow' | 'kerb' | 'deck', THREE.DataTexture>
  private glow = new Uint8Array((SPAN / 2) ** 2 * 4)
  private sheets: THREE.InstancedMesh[] = []
  private near = new THREE.Group()
  private decks: THREE.InstancedMesh[] = []
  /** which places in the picture of bridges have one */
  private bridged = new Set<string>()
  private paint!: Paint
  private ways: Ways
  get painted() { return this.paint.took }
  private pieces = new Map<string, Piece>()
  private plants: Plants | null = null
  private sees = new Sight()
  private help: Worker | null = null
  private asked = new Map<string, number>()
  private back = new Map<number, (r: { tile?: Tile; ms?: number; wrong?: string }) => void>()
  private due: { name: string; tile: Tile }[] = []
  private count = 0
  private box = new THREE.Box3()
  private air: { value: THREE.Texture | null }
  /** 1 while the harbour front draws its own ground */
  front = { value: 1 }
  constructor(e: Engine, air: { value: THREE.Texture | null }, ways: Ways) {
    this.e = e; this.ways = ways; this.air = air; const q = this.glow, S = SPAN / 2, out = new Uint8Array(4)
    this.part = { uArea: { value: new THREE.Vector4(1e6, 1e6, SPAN, SPAN) }, uRoll: { value: new THREE.Vector2() }, uTall: { value: null }, uLamp: { value: null }, uGround: { value: null }, glow: (x, z) => { const i = ((Math.floor(z / 2) & (S - 1)) * S + (Math.floor(x / 2) & (S - 1))) * 4; for (let k = 0; k < 4; k++) out[k] = q[i + k]; return out } }
  }
  private making: Promise<void> | null = null
  ready = false
  build() { return this.making ??= this.make().catch((err) => { this.making = null; throw err }) }
  private async make() {
    const names = await (await load(`${FROM}/index.json`)).json() as string[]; this.land = new Land(names); await breath()
    const pic = (n: number, d: Uint16Array | Uint8Array, form: THREE.PixelFormat, mips: boolean) => { const t = new THREE.DataTexture(d as Uint8Array<ArrayBuffer>, n, n, form, d instanceof Uint16Array ? THREE.HalfFloatType : THREE.UnsignedByteType); t.unpackAlignment = 1; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = mips ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter; t.generateMipmaps = mips; t.needsUpdate = true; return t }
    this.pics = { low: pic(SPAN, new Uint16Array(SPAN * SPAN), THREE.RedFormat, false), high: pic(SPAN, new Uint16Array(SPAN * SPAN), THREE.RedFormat, true), glow: pic(SPAN / 2, this.glow, THREE.RGBAFormat, true), kerb: pic(SPAN * 2, this.land.kerbs, THREE.RGFormat, true), deck: pic(SPAN, new Uint16Array(SPAN * SPAN * 2).fill(half(-50)), THREE.RGFormat, false) }
    for (const t of Object.values(this.pics)) { this.e.renderer.initTexture(t); await breath() }
    this.part.uGround.value = this.pics.low; this.part.uTall.value = this.pics.high; this.part.uLamp.value = this.pics.glow
    const all = { ...at(this.part), ...shine, uGround: this.part.uGround, uKerb: { value: this.pics.kerb }, uLand: wide.uLand, uAir: this.air, uRect: this.uRect, uFront: this.front, uTurn: { value: new THREE.Vector2(Math.cos(TURN), Math.sin(TURN)) } }
    const m = new THREE.ShaderMaterial({ uniforms: all, vertexShader: VERT, fragmentShader: frag('WOODS') }), up = new THREE.ShaderMaterial({ uniforms: { ...all, uDeck: { value: this.pics.deck } }, vertexShader: DECK_V, fragmentShader: frag('DECK', DECK) })
    for (const n of [CELL, CELL / 4]) { const s = new THREE.InstancedMesh(sheet(n), m, 420); s.count = 0; s.frustumCulled = false; s.renderOrder = 200; this.sheets.push(s); this.root.add(s); const d = new THREE.InstancedMesh(s.geometry, up, 160); d.count = 0; d.frustumCulled = false; d.renderOrder = 199; this.decks.push(d); this.root.add(d) }
    this.paint = new Paint(this.e, this.ways, this.land, all, paintVert(HEAD), frag('PAINTED', PAINT, '0.0')); this.root.add(this.paint.mesh)
    this.plants_(1); const post = new Posts([[0, -50, 0, 0], [0, -50, 0, 1]], () => 0, this.part); this.near.add(post.root); this.root.add(this.near)
    await this.e.ahead('city', this.root); post.root.removeFromParent(); this.e.floor.push(...this.sheets, ...this.decks, this.paint.mesh, this.near); this.ready = true
  }
  private plants_(most: number) { this.plants?.root.removeFromParent(); this.plants = new Plants([], at(this.part), most); this.near.add(this.plants.root) }

  private read(b: ArrayBuffer) {
    if (!this.help) { this.help = new Worker(new URL('./land-worker.ts', import.meta.url), { type: 'module' }); this.help.onmessage = ({ data }) => { this.back.get(data.id)?.(data); this.back.delete(data.id) }; this.help.onerror = () => { for (const f of this.back.values()) f({ wrong: 'the reader of the ground does not work' }); this.back.clear(); this.help = null } }
    const id = ++this.count; return new Promise<{ tile?: Tile; ms?: number; wrong?: string }>((ok) => { this.back.set(id, ok); this.help!.postMessage({ id, b }, [b]) })
  }
  private async fetch(name: string) {
    const b = await (await load(`${FROM}/${name}.gz`)).arrayBuffer(); this.took.bytes += b.byteLength; const r = await this.read(b); if (!r.tile) throw new Error(r.wrong)
    this.took.apart = Math.max(this.took.apart, r.ms!); this.due.push({ name, tile: r.tile })
  }
  /** Squares he will want are sent for, two at a time and the nearest first: seen from where he will be in a moment. `most`: only those this near. */
  private send(x: number, z: number, vx: number, vz: number, most: number) {
    const land = this.land, now = performance.now(); let going = -this.due.length; for (const t of this.asked.values()) if (t < 0) going++
    for (const q of land.missing(x + vx * 4, z + vz * 4)) {
      if (going >= 2) return; const t = this.asked.get(q.name); if (t !== undefined && (t < 0 || t > now)) continue
      if (Land.off(q.x, q.z, x, z) > most) continue
      this.asked.set(q.name, -1); going++
      void this.fetch(q.name).catch((err) => { console.warn(`the ground ${q.name} did not load`, err); this.asked.set(q.name, performance.now() + 5000) }) // asked for until it lies there
    }
  }
  /** One square goes where it belongs, a frame each. */
  private lay() {
    const q = this.due.shift(); if (!q) return; this.asked.delete(q.name)
    const at = performance.now(); if (!this.land.put(q.name, q.tile)) return
    const [tx, tz] = q.name.split('_').map(Number), t = q.tile, r = this.e.renderer, M = SPAN - 1, x = (tx * SIDE) & M, z = (tz * SIDE) & M, S = SPAN / 2, G = SIDE / 2, to = new THREE.Vector2()
    for (let j = 0; j < G; j++) this.glow.set(t.glow.subarray(j * G * 4, (j + 1) * G * 4), ((z / 2 + j) * S + x / 2) * 4)
    const put = (d: Uint16Array | Uint8Array, n: number, into: THREE.DataTexture, u: number, v: number) => { const s = new THREE.DataTexture(d as Uint8Array<ArrayBuffer>, n, n, into.format as THREE.PixelFormat, into.type); s.unpackAlignment = 1; r.copyTextureToTexture(s, into, null, to.set(u, v)) }
    put(t.lowPic, SIDE, this.pics.low, x, z); put(t.highPic, SIDE, this.pics.high, x, z); put(t.glow, G, this.pics.glow, x / 2, z / 2); put(t.kerb, SIDE * 2, this.pics.kerb, x * 2, z * 2)
    if (t.deckPic || this.bridged.has(`${x}_${z}`)) { put(t.deckPic ?? new Uint16Array(SIDE * SIDE * 2).fill(half(-50)), SIDE, this.pics.deck, x, z); if (t.deckPic) this.bridged.add(`${x}_${z}`); else this.bridged.delete(`${x}_${z}`) }
    const lamps: Lamp[] = []; for (let i = 0; i < t.lamps.length; i += 3) { const u = tx * SIDE + t.lamps[i] + 0.5, v = tz * SIDE + t.lamps[i + 1] + 0.5; if (!this.mine(u, v)) lamps.push([u, t.low[t.lamps[i + 1] * SIDE + t.lamps[i]] / 100 - 5, v, t.lamps[i + 2]]) }
    this.drop(q.name); const posts = new Posts(lamps, (a, b) => this.land.kerb(a, b), this.part); this.near.add(posts.root); this.pieces.set(q.name, { posts, lamps, x: (tx + 0.5) * SIDE, z: (tz + 0.5) * SIDE })
    this.changed(); this.took.count++; this.took.here = Math.max(this.took.here, performance.now() - at)
  }
  /** does the harbour front draw what stands there? */
  private mine(x: number, z: number) { return !!this.front.value && x > LEFT_OUT[0] && x < LEFT_OUT[2] && z > LEFT_OUT[1] && z < LEFT_OUT[3] }
  private drop(name: string) { const p = this.pieces.get(name); if (!p) return; p.posts.root.removeFromParent(); p.posts.root.traverse((o) => { const g = (o as THREE.Mesh).geometry; if (g) for (const k of ['where', 'fall']) g.deleteAttribute(k) }); this.pieces.delete(name) }
  private changed() {
    for (const n of [...this.pieces.keys()]) if (!this.land.tiles.has(n)) this.drop(n)
    this.lamps = [...this.pieces.values()].flatMap((p) => p.lamps); const all: ConstructorParameters<typeof Plants>[0] = []
    for (const [n, t] of this.land.tiles) { const [tx, tz] = n.split('_').map(Number); for (let i = 0; i < t.trees.length; i += 4) { const x = tx * SIDE + t.trees[i] + 0.5, z = tz * SIDE + t.trees[i + 1] + 0.5, h = t.trees[i + 2] / 8, r = t.trees[i + 3] / 40; if (!this.mine(x, z)) all.push({ x, z, y: t.low[t.trees[i + 1] * SIDE + t.trees[i]] / 100 - 5, h, r, palm: r < 2.1 && h > 5 && h / r > 3.4 }) } }
    this.plants!.plant(all, REACH - 24); this.onChange?.()
  }
  hit(x: number, z: number, a: number, u: number, v: number) { let n = 0; for (const p of this.pieces.values()) if (Math.abs(p.x - x) < SIDE && Math.abs(p.z - z) < SIDE) n += p.posts.hit(x, z, a, u, v); return n }
  /** `him`: where the ground is wanted, and how fast that goes; `most`: only squares this near, for whoever may never come further. */
  step(dt: number, him: { x: number; z: number; vx: number; vz: number }, most: number) {
    if (!this.ready) return
    const { land } = this
    if (land.follow(him.x, him.z)) { this.part.uArea.value.set(land.ox * SIDE, land.oz * SIDE, SPAN, SPAN); this.part.uRoll.value.set(land.ox / ACROSS, land.oz / ACROSS); this.changed() }
    this.send(him.x, him.z, him.vx, him.vz, most); this.lay()
    const cam = this.e.camera.position, b = land.box(him.x, him.z, REACH, CELL); if (b.some((v, i) => v !== this.rect[i])) { this.rect = b; this.uRect.value.fromArray(b); this.onChange?.() }
    const n = [0, 0], m = [0, 0], sight = this.sees.look(this.e.camera, this.e.level)
    for (let z = b[1]; z < b[3]; z += CELL) for (let x = b[0]; x < b[2]; x += CELL) {
      const t = land.tiles.get(Land.name(x + 1, z + 1)); if (!t) continue
      if (this.mine(x, z) && this.mine(x + CELL, z + CELL)) continue
      const s = (((z & (SIDE - 1)) >> 5) * 8 + ((x & (SIDE - 1)) >> 5)) * 2, lo = t.span[s], hi = Math.max(t.span[s + 1], t.over ? t.over[s >> 1] : 0); if (hi < 1.5) continue
      this.box.min.set(x, lo - 2, z); this.box.max.set(x + CELL, hi + 2, z + CELL); if (!sight.box(this.box)) continue
      const k = this.box.distanceToPoint(cam) < CLOSE ? 0 : 1; if (n[k] < 420) this.sheets[k].instanceMatrix.array.set([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, 0, z, 1], n[k]++ * 16)
      if (t.over && t.over[s >> 1] && m[k] < 160) this.decks[k].instanceMatrix.array.set([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, 0, z, 1], m[k]++ * 16)
    }
    this.sheets.forEach((s, k) => { s.count = n[k]; s.visible = n[k] > 0; s.instanceMatrix.needsUpdate = true }); this.decks.forEach((s, k) => { s.count = m[k]; s.visible = m[k] > 0; s.instanceMatrix.needsUpdate = true })
    this.paint.mesh.visible = cam.y < 420; this.paint.step(him.x, him.z, `${land.tiles.size} ${this.took.count}`)
    for (const p of this.pieces.values()) { p.posts.root.visible = Math.hypot(p.x - cam.x, p.z - cam.z) < REACH + 120 && cam.y < 260; p.posts.step(dt, new THREE.Vector3(him.x, 0, him.z)) }
    this.near.visible = cam.y < 420; this.plants!.step(cam)
  }
}
