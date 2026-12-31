import * as THREE from 'three'
import type { Engine } from '../../engine'
import { breath } from '../../breath'
import { orderAt, type Sight } from '../../placing'
import { corners, dots, lights } from '../big/wide'
import type { Plan } from '../big/plan'
import { OY, quarter, SY } from '../big/squares.ts'
import type { Tiles } from '../big/tiles'
import { NOISE } from '../light'
import { Parts, STUFF } from '../parts.ts'
import { drawn, heap, surfaces } from '../streets'
import type { Raw } from './cut.ts'
import { glass, LITE } from './front.ts'
import { panes } from './pack.ts'
import type { Ask, Reply } from './worker.ts'
import { CELL, type Lot, type Stuffs } from './yard.ts'

/** Shops, signs and what hangs under the windows for any street of the map, put up as he comes and taken down behind him. A square of the map
 * is read once when its walls are here; from that its lots are dressed, the nearest first: at 160 metres the fronts and signs, at 80 what is
 * small. All of it is worked out by a worker (yard.ts); the page asks for one thing at a time and hangs up what is ready, one lot to a picture. */

/** painted before the walls that stand behind them, by so many metres: on Nathan Road that saves more than the shops cost */
const AHEAD = 40
/** how far, in metres, and the most that is ever drawn */
export const REACH = { far: 165, fine: 78, triangles: 260000, calls: 40 } as const
interface Cell extends Lot { box: THREE.Box3; made: THREE.Mesh[] | null; weight: number; far: number }
interface Block { id: string; cells: Cell[] | null; far: number }
const count = (l: THREE.Mesh[] | null) => (l ?? []).reduce((a, m) => a + m.geometry.index!.count / 3, 0)

export class Rows {
  root = new THREE.Group()
  /** nothing before the shaders and the sheets are here */
  ready = false
  /** half as far on a phone */
  scale = 1
  private blocks = new Map<string, Block>()
  /** the thread that works it all out, whether it is at it, and what it has sent */
  private yard = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' })
  private busy = false
  private sent: Reply | null = null
  private u = { uSheet: { value: null as THREE.Texture | null }, uMore: { value: null as THREE.Texture | null }, uWalk: { value: 0 } }
  private glass = glass()
  private solid: THREE.ShaderMaterial
  private thin: THREE.ShaderMaterial
  private tiles: Tiles
  private land: Plan
  /** the longest the page was kept at it in one picture, and the worker with one thing, in milliseconds */
  most = 0
  slow = 0
  private drawn = { cells: 0, calls: 0, triangles: 0 }
  constructor(tiles: Tiles, land: Plan) {
    this.tiles = tiles; this.land = land; this.root.name = 'rows'; const s = surfaces(`${NOISE} ${LITE}`, dots), vertexShader = corners('attribute vec4 way; attribute vec4 hue; uniform float uDusk; varying vec3 n; varying vec2 u; varying vec4 h; flat varying float k;', `n = way.xyz; k = floor( way.w * 127.0 + 0.5 ); u = uv; h = hue; if ( k == ${STUFF.pool}.0 && uDusk < 0.05 ) p = vec3( 0.0 );`), uniforms = { ...lights(), ...this.u }
    this.yard.onmessage = (e: MessageEvent<Reply>) => { this.sent = e.data; this.slow = Math.max(this.slow, e.data.ms) }; this.yard.onerror = (e) => { console.warn('the streets further out stay bare', e.message); this.ready = false }
    // (by day there is no light of the shops on the pavement, and nothing is drawn for it)
    this.solid = new THREE.ShaderMaterial({ uniforms, vertexShader, fragmentShader: s.solid, side: THREE.DoubleSide }); this.thin = new THREE.ShaderMaterial({ uniforms, vertexShader, fragmentShader: s.thin, side: THREE.DoubleSide, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 })
  }
  private ask(q: Ask) { this.yard.postMessage(q) }
  /** Everything the city has to say about it: the rows of its other streets, once the harbour front stands and the big map is there. */
  static async along(e: Engine, c: { root: THREE.Object3D; big: { tiles: Tiles; plan: Plan; all: Promise<unknown> }; kerbside: { sheet: THREE.Texture | null }; blocks: { picture(url: string, sharp: number): Promise<THREE.Texture> } }) {
    const r = new Rows(c.big.tiles, c.big.plan); if (matchMedia('(hover: none) and (pointer: coarse)').matches) r.scale = 0.6
    await c.big.all
    // the map is 32 MB: handed to the worker in four pieces with a picture between them
    for (const part of ['high', 'roof', 'road', 'shore'] as const) { r.ask({ part, list: c.big.plan[part] }); await breath() }
    await r.open(Promise.resolve(c.kerbside.sheet!), c.blocks.picture('/streets/boards2.ktx2', 8), (o) => e.ahead('city', o))
    // the second sheet gets a picture to itself on its way to the graphics card
    await breath(); e.renderer.initTexture(r.u.uMore.value!); await breath(); c.root.add(r.root); e.floor.push(r.root); return r
  }
  /** Fetches the two sheets of signs and has the shaders made. `sheet` is the first one, which the harbour front has too. */
  async open(sheet: Promise<THREE.Texture>, more: Promise<THREE.Texture>, made: (o: THREE.Object3D) => Promise<unknown>) {
    const p = new Parts(new Parts()); p.box([0, 0, 0], [0, 0, 0], [0, 0, 0]).quad([[0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0]], [0, 0, 0], 'bars'); const g = new THREE.Group(); g.add(heap(p, this.solid), heap(p.clear!, this.thin), drawn(panes([{ x: 0, y: 0, z: 0, turn: 0, wide: 1, bays: 1, kind: 0, trade: 0, name: 0, shut: false, seed: 0, sort: 'wide', up: 9, walk: 3, road: 9, flags: 0, eave: 0, over: 0, sign: 0, first: true, last: true, dice: 0 }]), this.glass))
    const [a, b] = await Promise.all([sheet, more, made(g)]); this.u.uSheet.value = a; this.u.uMore.value = b; this.ready = true
  }
  private raw(id: string): Raw | null {
    const near = this.tiles.near.get(id), look = near ? near.look : null; let q = near?.q, m = look?.mesh, k = -1
    if (!near) { const [x, z] = id.slice(1).split('_').map(Number), far = this.tiles.far.find((f) => f.at[0] === Math.floor(x / 2) && f.at[1] === Math.floor(z / 2)); q = far?.q; m = far?.look?.mesh; for (let i = 0; i < 4 && far; i++) if (quarter(far.at, i) === id) k = i }
    if (!q || !m) return null
    const v = (m.geometry.getAttribute('position') as THREE.InterleavedBufferAttribute).data.array as Uint16Array
    return { v: new Uint8Array(v.buffer, v.byteOffset, v.byteLength), stride: q.stride, index: m.geometry.index!.array as Uint32Array, groups: q.g.filter(([a, twice]) => (k < 0 || a === k) && !(twice & this.tiles.detail)).map(([, , start, n]) => ({ start, count: n })), o: q.o, s: q.s, sy: SY, oy: OY, fine: !!near }
  }
  /** What the worker sent is hung up. */
  private take(q: Reply) {
    const b = this.blocks.get(q.id); if (!b) return
    if ('lots' in q) { b.cells = q.lots.map((l) => ({ ...l, box: new THREE.Box3(new THREE.Vector3(...l.lo), new THREE.Vector3(...l.hi)), made: null, weight: 0, far: 1e9 })); return }
    const c = b.cells?.find((o) => o.key === q.key); if (!c || c.made) return
    const m = { glass: this.glass, solid: this.solid, thin: this.thin }; c.made = (['glass', 'solid', 'thin'] as (keyof Stuffs)[]).flatMap((k) => (q.stuffs[k] ? [drawn(q.stuffs[k], m[k])] : [])); c.weight = count(c.made)
    for (const o of c.made) { o.visible = false; if (o.material === this.thin) o.renderOrder = 4; this.root.add(o) }
  }
  private drop(l: THREE.Mesh[] | null) { for (const m of l ?? []) { m.removeFromParent(); m.geometry.dispose() } return null }
  /** Ask for what is nearest and not here: walls to be read, or a lot to be dressed. */
  private next(x: number, z: number, far: number, fine: number) {
    let best: (() => void) | null = null, gap = 1e9
    for (let i = Math.floor((x - far) / 250); i <= Math.floor((x + far) / 250); i++) for (let j = Math.floor((z - far) / 250); j <= Math.floor((z + far) / 250); j++) {
      const id = `n${i}_${j}`, d = Math.hypot(Math.max(i * 250 - x, 0, x - i * 250 - 250), Math.max(j * 250 - z, 0, z - j * 250 - 250)); if (d > far || this.blocks.has(id) || d >= gap) continue
      const raw = this.raw(id); if (raw) { gap = d; best = () => { this.blocks.set(id, { id, cells: null, far: d }); this.ask({ id, raw }) } }
    }
    for (const b of this.blocks.values()) for (const c of b.cells ?? []) { const d = c.far + c.k * 14; if (!c.made && c.far < (c.k ? fine : far) && d < gap) { gap = d; best = () => this.ask({ id: b.id, key: c.key }) } }
    return best
  }
  step(cam: THREE.Vector3, sight: Sight) {
    if (!this.ready) return
    const far = REACH.far * this.scale, fine = REACH.fine * this.scale, high = Math.max(0, cam.y - Math.max(0, this.land.level(cam.x, cam.z)) - 25), at = performance.now()
    for (const [id, b] of this.blocks) {
      if (!b.cells) continue; b.far = 1e9
      for (const c of b.cells) { const e = CELL[c.k] / 2; c.far = Math.hypot(Math.max(0, Math.abs(cam.x - c.x) - e), Math.max(0, Math.abs(cam.z - c.z) - e), high * 2); b.far = Math.min(b.far, c.far); if (c.made && c.far > (c.k ? fine : far) * 1.35) { c.made = this.drop(c.made); c.weight = 0 } }
      if (b.cells.length ? b.far > 600 : b.far > 1e8 && Math.hypot(cam.x - (Number(id.slice(1).split('_')[0]) + 0.5) * 250, cam.z - (Number(id.split('_')[1]) + 0.5) * 250) > 700) { this.blocks.delete(id); this.ask({ gone: id }) }
    }
    if (this.sent) { this.take(this.sent); this.sent = null; this.busy = false }
    if (high * 2 < far && !this.busy) { const go = this.next(cam.x, cam.z, far, fine); if (go) { this.busy = true; go() } }
    // the nearest first, up to the most there may be
    const seen: Cell[] = []; for (const b of this.blocks.values()) for (const c of b.cells ?? []) { if (!c.made) continue; if (c.far < (c.k ? fine : far) && sight.box(c.box)) seen.push(c); else for (const m of c.made) m.visible = false }
    seen.sort((a, b) => a.far + a.k * 14 - b.far - b.k * 14); let calls = 0, triangles = 0, cells = 0
    for (const c of seen) {
      const l = c.made!, show = calls + l.length <= REACH.calls && triangles + c.weight <= REACH.triangles; if (show) { calls += l.length; triangles += c.weight; cells++ }
      for (const m of l) { m.visible = show; if (m.material !== this.thin) m.renderOrder = Math.max(0.5, orderAt(c.far) - AHEAD) }
    }
    this.drawn = { cells, calls, triangles }; this.most = Math.max(this.most, performance.now() - at)
  }
  get census() { let fronts = 0, panes = 0, here = 0; for (const b of this.blocks.values()) for (const c of b.cells ?? []) if (c.made) { here++; if (c.k) panes += c.panes; else fronts += c.fronts } return { blocks: this.blocks.size, dressed: here, fronts, panes, ...this.drawn, busy: this.busy, slice: +this.most.toFixed(1), worker: +this.slow.toFixed(0) } }
}
