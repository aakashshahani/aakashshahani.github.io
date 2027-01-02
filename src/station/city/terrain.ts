import * as THREE from 'three'
import { breath } from '../breath'
import type { Engine } from '../engine'
import { load } from '../net'
import { line, MOST } from '../pour'
import { Sight } from '../placing'
import { LEFT_OUT } from './big/earth'
import { BIG, type Ways } from './big/plan'
import { wide } from './big/wide'
import { shine } from './ground'
import { ACROSS, Land, SPAN } from './land'
import { half, SIDE, type Tile } from './land-tile'
import { PAINT, Paint, paintVert } from './paint'
import { paving } from './paving'
import { Plants, type Plant } from './plants'
import { Posts } from './street'
import { at, type Place } from './where'

/** The ground round the visitor, wherever on the map he goes: squares of it come before he gets there and go behind him (land.ts keeps the
 * numbers). Its pictures lie on the graphics card in rolls, and one sheet with a step every metre follows them, let into the big map's own. */

const ONE = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]
const FROM = '/city/land', CELL = 32, REACH = 288, CLOSE = 72, FADE = 48
/** the way slabs lie; most streets here run a little off north */
const TURN = 0.07
const HEAD = `uniform sampler2D uLand, uAir, uWays; uniform vec4 uRect;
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
  // the sea bed is not drawn; a road that dips under the sea's height on dry land is
  bool wet_( vec2 p ) { return textureLod( uWays, ( p - vec2( ${BIG.x}.0, ${BIG.z}.0 ) ) / vec2( ${BIG.w}.0, ${BIG.d}.0 ), 0.0 ).g < 0.58; }
  bool gone( vec3 p ) { return ( p.y < 1.3 && wet_( p.xz ) ) || inner( p.xz ) > ${edge}; }`)}`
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
interface Piece { posts: Posts; lamps: Lamp[]; trees: Plant[]; x: number; z: number }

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
  /** which places in the picture of bridges have to be cleared for a square without one: at first all of them */
  private bridged = new Set<string>()
  private paint!: Paint
  private ways: Ways
  get painted() { return this.paint.took }
  /** the most that went to the graphics card between two pictures, and how long that took */
  get poured() { return line.took }
  private pieces = new Map<string, Piece>()
  private plants: Plants | null = null
  private sees = new Sight()
  private help: Worker | null = null
  private asked = new Map<string, number>()
  private back = new Map<number, (r: { tile?: Tile; ms?: number; wrong?: string }) => void>()
  private due: { name: string; tile: Tile }[] = []
  private laying = 0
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
    // the rolls start empty: seventeen megabytes of nothing need not go to the graphics card
    const pic = (n: number, type: THREE.TextureDataType, form: THREE.PixelFormat, mips: boolean) => { const t = new THREE.DataTexture(null, n, n, form, type); t.source.dataReady = false; t.unpackAlignment = 1; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = mips ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter; t.generateMipmaps = mips; t.needsUpdate = true; return t }
    const H = THREE.HalfFloatType, B = THREE.UnsignedByteType; for (let z = 0; z < SPAN; z += SIDE) for (let x = 0; x < SPAN; x += SIDE) this.bridged.add(`${x}_${z}`)
    this.pics = { low: pic(SPAN, H, THREE.RedFormat, false), high: pic(SPAN, H, THREE.RedFormat, true), glow: pic(SPAN / 2, B, THREE.RGBAFormat, true), kerb: pic(SPAN * 2, B, THREE.RGFormat, true), deck: pic(SPAN, H, THREE.RGFormat, false) }
    for (const t of Object.values(this.pics)) { this.e.renderer.initTexture(t); await breath() }
    this.part.uGround.value = this.pics.low; this.part.uTall.value = this.pics.high; this.part.uLamp.value = this.pics.glow
    const all = { ...at(this.part), ...shine, uGround: this.part.uGround, uKerb: { value: this.pics.kerb }, uLand: wide.uLand, uWays: wide.uWays, uAir: this.air, uRect: this.uRect, uFront: this.front, uTurn: { value: new THREE.Vector2(Math.cos(TURN), Math.sin(TURN)) } }
    const m = new THREE.ShaderMaterial({ uniforms: all, vertexShader: VERT, fragmentShader: frag('WOODS') }), up = new THREE.ShaderMaterial({ uniforms: { ...all, uDeck: { value: this.pics.deck } }, vertexShader: DECK_V, fragmentShader: frag('DECK', DECK) })
    for (const n of [CELL, CELL / 4]) { const s = new THREE.InstancedMesh(sheet(n), m, 420); s.count = 0; s.frustumCulled = false; s.renderOrder = 200; this.sheets.push(s); this.root.add(s); const d = new THREE.InstancedMesh(s.geometry, up, 160); d.count = 0; d.frustumCulled = false; d.renderOrder = 199; this.decks.push(d); this.root.add(d) }
    this.paint = new Paint(this.e, this.ways, this.land, all, paintVert(HEAD), frag('PAINTED', PAINT, '0.0')); this.root.add(this.paint.mesh)
    this.plants_(1400); const post = new Posts([[0, -50, 0, 0], [0, -50, 0, 1]], () => 0, this.part); this.near.add(post.root); this.root.add(this.near)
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
    const land = this.land; if (!land.short) return
    const now = performance.now(); let going = -this.due.length - this.laying; for (const t of this.asked.values()) if (t < 0) going++
    for (const q of land.missing(x + vx * 4, z + vz * 4)) {
      if (going >= 2) return; const t = this.asked.get(q.name); if (t !== undefined && (t < 0 || t > now)) continue
      if (Land.off(q.x, q.z, x, z) > most) continue
      this.asked.set(q.name, -1); going++
      void this.fetch(q.name).catch((err) => { console.warn(`the ground ${q.name} did not load`, err); this.asked.set(q.name, performance.now() + 5000) }) // asked for until it lies there
    }
  }
  /** A square goes where it belongs: first its pictures, a few hundred kilobytes between two frames, and once they are all there its numbers, from which on it is drawn. */
  private lay() {
    const q = this.due.shift(); if (!q) return
    const [tx, tz] = q.name.split('_').map(Number), t = q.tile, r = this.e.renderer, M = SPAN - 1, x = (tx * SIDE) & M, z = (tz * SIDE) & M, S = SPAN / 2, G = SIDE / 2, to = new THREE.Vector2(), here = `${x}_${z}`; let on = true
    const put = (d: Uint16Array | Uint8Array, n: number, into: THREE.DataTexture, u: number, v: number) => { const s = new THREE.DataTexture(d as Uint8Array<ArrayBuffer>, n, n, into.format as THREE.PixelFormat, into.type); s.unpackAlignment = 1; r.copyTextureToTexture(s, into, null, to.set(u, v)) }
    // he may have gone on since it was sent for, and its place belong to another
    const then = (bytes: number, f: () => void) => line.add(bytes, () => { if (!(on &&= this.land.holds(tx, tz))) return; const at = performance.now(); f(); this.took.here = Math.max(this.took.here, performance.now() - at) }, true)
    const all = [then(t.lowPic.byteLength * 2 + t.glow.byteLength, () => { put(t.lowPic, SIDE, this.pics.low, x, z); put(t.highPic, SIDE, this.pics.high, x, z); put(t.glow, G, this.pics.glow, x / 2, z / 2) }), then(t.kerb.byteLength, () => put(t.kerb, SIDE * 2, this.pics.kerb, x * 2, z * 2))]
    if (t.deckPic || this.bridged.has(here)) all.push(then(SIDE * SIDE * 4, () => { put(t.deckPic ?? new Uint16Array(SIDE * SIDE * 2).fill(half(-50)), SIDE, this.pics.deck, x, z); if (t.deckPic) this.bridged.add(here); else this.bridged.delete(here) }))
    all.push(then(MOST / 2, () => this.land.put(q.name, t, 1)), then(MOST / 2, () => {
      for (let j = 0; j < G; j++) this.glow.set(t.glow.subarray(j * G * 4, (j + 1) * G * 4), ((z / 2 + j) * S + x / 2) * 4)
      this.land.put(q.name, t, 2); t.high = t.lowPic = t.highPic = new Uint16Array(0); t.shut = t.kerb = t.glow = new Uint8Array(0); t.deck = t.deckPic = null // all of it lies in the rolls now: a megabyte and a half
    }), then(MOST / 2, () => {
      const lamps: Lamp[] = [], trees: Plant[] = [], y = (i: number, a: Uint8Array) => t.low[a[i + 1] * SIDE + a[i]] / 100 - 5
      for (let i = 0; i < t.lamps.length; i += 3) { const u = tx * SIDE + t.lamps[i] + 0.5, v = tz * SIDE + t.lamps[i + 1] + 0.5; if (!this.mine(u, v)) lamps.push([u, y(i, t.lamps), v, t.lamps[i + 2]]) }
      for (let i = 0; i < t.trees.length; i += 4) { const u = tx * SIDE + t.trees[i] + 0.5, v = tz * SIDE + t.trees[i + 1] + 0.5, h = t.trees[i + 2] / 8, r = t.trees[i + 3] / 40; if (!this.mine(u, v)) trees.push({ x: u, z: v, y: y(i, t.trees), h, r, palm: r < 2.1 && h > 5 && h / r > 3.4, n: i / 4 + (tx & 15) * 7 + (tz & 15) * 5 }) }
      this.drop(q.name); const posts = new Posts(lamps, (a, b) => this.land.kerb(a, b), this.part); this.near.add(posts.root); this.pieces.set(q.name, { posts, lamps, trees, x: (tx + 0.5) * SIDE, z: (tz + 0.5) * SIDE }); this.took.count++
    }), then(MOST / 2, () => this.changed()))
    this.laying++; void Promise.all(all).catch((err) => console.warn(`the ground ${q.name} could not be laid`, err)).finally(() => { this.laying--; this.asked.delete(q.name) })
  }
  /** does the harbour front draw what stands there? */
  private mine(x: number, z: number) { return !!this.front.value && x > LEFT_OUT[0] && x < LEFT_OUT[2] && z > LEFT_OUT[1] && z < LEFT_OUT[3] }
  private drop(name: string) { const p = this.pieces.get(name); if (!p) return; p.posts.root.removeFromParent(); p.posts.root.traverse((o) => { const g = (o as THREE.Mesh).geometry; if (g) for (const k of ['where', 'fall']) g.deleteAttribute(k) }); this.pieces.delete(name) }
  private changed() {
    for (const n of [...this.pieces.keys()]) if (!this.land.tiles.has(n)) this.drop(n)
    this.lamps = [...this.pieces.values()].flatMap((p) => p.lamps); this.plants!.plant([...this.pieces.values()].flatMap((p) => p.trees), REACH - 24); this.onChange?.()
  }
  hit(x: number, z: number, a: number, u: number, v: number) { let n = 0; for (const p of this.pieces.values()) if (Math.abs(p.x - x) < SIDE && Math.abs(p.z - z) < SIDE) n += p.posts.hit(x, z, a, u, v); return n }
  /** `him`: where the ground is wanted, and how fast that goes; `most`: only squares this near, for whoever may never come further. */
  step(dt: number, him: { x: number; z: number; vx: number; vz: number }, most: number) {
    if (!this.ready) return
    const { land } = this
    land.tidy(); if (land.follow(him.x, him.z, true)) { this.part.uArea.value.set(land.ox * SIDE, land.oz * SIDE, SPAN, SPAN); this.part.uRoll.value.set(land.ox / ACROSS, land.oz / ACROSS); this.changed() }
    this.send(him.x, him.z, him.vx, him.vz, most); this.lay()
    const cam = this.e.camera.position, cell = `${Math.floor(him.x / CELL)} ${Math.floor(him.z / CELL)} ${land.stamp}`, fresh = cell !== this.cell
    if (fresh) { this.cell = cell; const b = land.box(him.x, him.z, REACH, CELL); if (b.some((v, i) => v !== this.rect[i])) { this.rect = b; this.uRect.value.fromArray(b); this.onChange?.() } }
    const sight = this.sees.look(this.e.camera, this.e.level); if (fresh || !sight.still) this.choose(cam, sight)
    this.paint.mesh.visible = cam.y < 420; this.paint.step(him.x, him.z, land.turns); this.him.set(him.x, 0, him.z)
    for (const p of this.pieces.values()) { p.posts.root.visible = Math.hypot(p.x - cam.x, p.z - cam.z) < REACH + 120 && cam.y < 260; p.posts.step(dt, this.him) }
    this.near.visible = cam.y < 420; this.plants!.step(cam)
  }
  private cell = ''
  private him = new THREE.Vector3()
  /** Which pieces of the sheet are in view, and which of them are near enough for a step every metre. Sent to the graphics card only where they are others than before. */
  private choose(cam: THREE.Vector3, sight: Sight) {
    const n = [0, 0], m = [0, 0], new_ = [false, false], over = [false, false], { land, rect: b } = this
    const set = (s: THREE.InstancedMesh, i: number, x: number, z: number) => { const a = s.instanceMatrix.array; if (a[i * 16] === 1 && a[i * 16 + 12] === x && a[i * 16 + 14] === z) return false; a.set(ONE, i * 16); a[i * 16 + 12] = x; a[i * 16 + 14] = z; return true }
    for (let v = b[1]; v < b[3]; v += SIDE - (v & (SIDE - 1))) for (let u = b[0]; u < b[2]; u += SIDE - (u & (SIDE - 1))) {
      const t = land.tiles.get(Land.name(u, v)); if (!t) continue
      for (let z = v; z < Math.min(b[3], v + SIDE - (v & (SIDE - 1))); z += CELL) for (let x = u; x < Math.min(b[2], u + SIDE - (u & (SIDE - 1))); x += CELL) {
        if (this.mine(x, z) && this.mine(x + CELL, z + CELL)) continue
        const s = (((z & (SIDE - 1)) >> 5) * 8 + ((x & (SIDE - 1)) >> 5)) * 2, lo = t.span[s], hi = Math.max(t.span[s + 1], t.over ? t.over[s >> 1] : 0); if (hi < 1.5) continue
        this.box.min.set(x, lo - 2, z); this.box.max.set(x + CELL, hi + 2, z + CELL); if (!sight.box(this.box)) continue
        const k = this.box.distanceToPoint(cam) < CLOSE ? 0 : 1; if (n[k] < 420) new_[k] = set(this.sheets[k], n[k]++, x, z) || new_[k]
        if (t.over && t.over[s >> 1] && m[k] < 160) over[k] = set(this.decks[k], m[k]++, x, z) || over[k]
      }
    }
    const send = (s: THREE.InstancedMesh, count: number, other: boolean) => { s.count = count; s.visible = count > 0; if (other) { s.instanceMatrix.addUpdateRange(0, count * 16); s.instanceMatrix.needsUpdate = true } }
    this.sheets.forEach((s, k) => send(s, n[k], new_[k])); this.decks.forEach((s, k) => send(s, m[k], over[k]))
  }
}
