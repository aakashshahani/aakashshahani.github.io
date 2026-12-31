import * as THREE from 'three'
import { NOISE } from '../light'
import { corners, dots, lights, WIDE } from '../big/wide'
import { OY, quarter, SY } from '../big/squares.ts'
import type { Tiles } from '../big/tiles'
import { Parts } from '../parts.ts'
import { orderAt, type Sight } from '../../placing'
import { heap, surfaces } from '../streets'
import { read, type Pane, type Raw } from './cut.ts'
import { boards, clutter, pipes, sill } from './dress.ts'
import { glass, panel } from './front.ts'
import { rent, type City, type Front } from './who.ts'

/** Shops, signs and what hangs under the windows for any street of the map, put up as he comes and taken down behind him. A square of the map
 * is read once when its walls are here; from that its cells of 48 metres are dressed, the nearest first: at 160 metres the fronts and signs, at
 * 80 what is small. All of it in slices of a few milliseconds a picture, with a fixed most of triangles and calls. */

const CELL = 48
/** painted before the walls that stand behind them, by so many metres: on Nathan Road that saves more than the shops cost */
const AHEAD = 40
/** how far, in metres, and the most that is ever drawn */
export const REACH = { far: 165, fine: 78, triangles: 260000, calls: 64, slice: 3 } as const
interface Cell { x: number; z: number; fronts: Front[]; panes: Pane[]; walls: [number, number, number, number, number, number][]; box: THREE.Box3; coarse: THREE.Mesh[] | null; fine: THREE.Mesh[] | null; weight: [number, number]; far: number }
interface Block { id: string; state: 'read' | 'here'; cells: Cell[]; far: number }
const count = (l: THREE.Mesh[] | null) => (l ?? []).reduce((a, m) => a + m.geometry.index!.count / 3, 0)

export class Rows {
  root = new THREE.Group()
  /** nothing before the shaders and the sheets are here */
  ready = false
  /** half as far on a phone */
  scale = 1
  private blocks = new Map<string, Block>()
  private job: { it: Iterator<void>; id: string } | null = null
  private u = { uSheet: { value: null as THREE.Texture | null }, uMore: { value: null as THREE.Texture | null }, uWalk: { value: 0 } }
  private glass = glass()
  private solid: THREE.ShaderMaterial
  private thin: THREE.ShaderMaterial
  private tiles: Tiles
  private land: City
  /** the longest slice so far, and what is drawn */
  most = 0
  private drawn = { cells: 0, calls: 0, triangles: 0 }
  constructor(tiles: Tiles, land: City) {
    this.tiles = tiles; this.land = land; this.root.name = 'rows'; const s = surfaces(`${NOISE} ${WIDE}`, dots), vertexShader = corners('attribute vec4 way; attribute vec4 hue; varying vec3 n; varying vec2 u; varying vec4 h; flat varying float k;', 'n = way.xyz; k = floor( way.w * 127.0 + 0.5 ); u = uv; h = hue;'), uniforms = { ...lights(), ...this.u }
    this.solid = new THREE.ShaderMaterial({ uniforms, vertexShader, fragmentShader: s.solid, side: THREE.DoubleSide }); this.thin = new THREE.ShaderMaterial({ uniforms, vertexShader, fragmentShader: s.thin, side: THREE.DoubleSide, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 })
  }
  /** Fetches the two sheets of signs and has the shaders made. `sheet` is the first one, which the harbour front has too. */
  async open(sheet: Promise<THREE.Texture>, more: Promise<THREE.Texture>, made: (o: THREE.Object3D) => Promise<unknown>) {
    const p = new Parts(new Parts()); p.box([0, 0, 0], [0, 0, 0], [0, 0, 0]).quad([[0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0]], [0, 0, 0], 'bars'); const g = new THREE.Group(); g.add(heap(p, this.solid), heap(p.clear!, this.thin), panel([{ x: 0, y: 0, z: 0, turn: 0, wide: 1, bays: 1, kind: 0, trade: 0, name: 0, shut: false, seed: 0, sort: 'wide', up: 9, walk: 3, road: 9, flags: 0, eave: 0, over: 0, sign: 0, first: true, last: true, dice: 0 }], this.glass))
    const [a, b] = await Promise.all([sheet, more, made(g)]); this.u.uSheet.value = a; this.u.uMore.value = b; this.ready = true
  }
  private raw(id: string): Raw | null {
    const near = this.tiles.near.get(id), look = near ? near.look : null; let q = near?.q, m = look?.mesh, k = -1
    if (!near) { const [x, z] = id.slice(1).split('_').map(Number), far = this.tiles.far.find((f) => f.at[0] === Math.floor(x / 2) && f.at[1] === Math.floor(z / 2)); q = far?.q; m = far?.look?.mesh; for (let i = 0; i < 4 && far; i++) if (quarter(far.at, i) === id) k = i }
    if (!q || !m) return null
    const v = (m.geometry.getAttribute('position') as THREE.InterleavedBufferAttribute).data.array as Uint16Array
    return { v: new Uint8Array(v.buffer, v.byteOffset, v.byteLength), stride: q.stride, index: m.geometry.index!.array, groups: q.g.filter(([a, twice]) => (k < 0 || a === k) && !(twice & this.tiles.detail)).map(([, , start, n]) => ({ start, count: n })), o: q.o, s: q.s, sy: SY, oy: OY, fine: !!near }
  }
  private *open_(b: Block, raw: Raw): Generator<void> {
    const f = yield* read(raw, this.land), fronts = yield* rent(f, this.land), cells = new Map<string, Cell>(); let n = 0
    const at = (x: number, z: number) => { const i = Math.floor(x / CELL), j = Math.floor(z / CELL), id = `${i} ${j}`; let c = cells.get(id); if (!c) cells.set(id, (c = { x: (i + 0.5) * CELL, z: (j + 0.5) * CELL, fronts: [], panes: [], walls: [], box: new THREE.Box3(), coarse: null, fine: null, weight: [0, 0], far: 1e9 })); return c }
    for (const q of fronts) { at(q.x, q.z).fronts.push(q); if (q.first && q.up > 10 && q.up < 60) { const s = q.wide / 2 - 0.14; at(q.x, q.z).walls.push([q.x - Math.cos(q.turn) * s, q.y + 4.5, q.z + Math.sin(q.turn) * s, q.turn, q.dice, Math.min(26, q.up - 5)]) } }
    yield
    for (const p of f.panes) {
      if (++n % 80 === 0) yield
      // only what looks on a street, and nothing on the glass towers
      const nx = Math.sin(p.turn), nz = Math.cos(p.turn); if (this.land.kerb(p.x + nx * 7, p.z + nz * 7) < -7 || this.land.top(p.x + nx * 5, p.z + nz * 5) > p.y + 2) continue
      at(p.x, p.z).panes.push(p)
    }
    b.cells = [...cells.values()]; for (const c of b.cells) { let lo = 1e9, hi = -1e9; for (const q of c.fronts) { lo = Math.min(lo, q.y); hi = Math.max(hi, q.y + 16) } for (const q of c.panes) { lo = Math.min(lo, q.y); hi = Math.max(hi, q.y + 4) } c.box.set(new THREE.Vector3(c.x - CELL / 2 - 6, lo - 1, c.z - CELL / 2 - 6), new THREE.Vector3(c.x + CELL / 2 + 6, hi, c.z + CELL / 2 + 6)) }
    b.state = 'here'
  }
  private put(list: THREE.Mesh[]) { for (const m of list) { m.visible = false; this.root.add(m) } return list }
  private *coarse(c: Cell): Generator<void> { const p = new Parts(new Parts()); let n = 0; for (const f of c.fronts) { boards(p, f); if (++n % 5 === 0) yield } yield; const l = [panel(c.fronts, this.glass)]; if (p.count) l.push(heap(p, this.solid)); yield; c.coarse = this.put(l); c.weight[0] = count(l) }
  private *close(c: Cell): Generator<void> {
    const p = new Parts(new Parts()); let n = 0
    for (const f of c.fronts) { clutter(p, f); if (++n % 3 === 0) yield }
    for (const w of c.walls) pipes(p, w[0], w[1], w[2], w[3], w[4], w[5])
    for (const w of c.panes) { const high = this.land.top(w.x - Math.sin(w.turn) * 4, w.z - Math.cos(w.turn) * 4) - w.y + w.high; if (high < 62) sill(p, w, high < 34 ? 0.72 : 0.34); if (++n % 10 === 0) yield }
    yield; const l: THREE.Mesh[] = []; if (p.count) l.push(heap(p, this.solid)); yield; if (p.clear!.count) { const t = heap(p.clear!, this.thin); t.renderOrder = 4; l.push(t) } c.fine = this.put(l); c.weight[1] = count(l)
  }
  private drop(l: THREE.Mesh[] | null) { for (const m of l ?? []) { m.removeFromParent(); m.geometry.dispose() } return null }
  private next(x: number, z: number, far: number, fine: number) {
    // first what is nearest: walls to be read, then cells to be dressed
    let best: { it: () => Iterator<void>; id: string } | null = null, gap = 1e9
    for (let i = Math.floor((x - far) / 250); i <= Math.floor((x + far) / 250); i++) for (let j = Math.floor((z - far) / 250); j <= Math.floor((z + far) / 250); j++) {
      const id = `n${i}_${j}`, d = Math.hypot(Math.max(i * 250 - x, 0, x - i * 250 - 250), Math.max(j * 250 - z, 0, z - j * 250 - 250)); if (d > far || this.blocks.has(id) || d >= gap) continue
      const raw = this.raw(id); if (raw) { gap = d; best = { id, it: () => { const b: Block = { id, state: 'read', cells: [], far: d }; this.blocks.set(id, b); return this.open_(b, raw) } } }
    }
    for (const b of this.blocks.values()) for (const c of b.cells) { if (!c.coarse && c.far < far && c.far < gap) { gap = c.far; best = { id: b.id, it: () => this.coarse(c) } } else if (c.coarse && !c.fine && c.far < fine && c.far + 14 < gap) { gap = c.far + 14; best = { id: b.id, it: () => this.close(c) } } }
    return best
  }
  step(cam: THREE.Vector3, sight: Sight) {
    if (!this.ready) return
    const far = REACH.far * this.scale, fine = REACH.fine * this.scale, high = Math.max(0, cam.y - Math.max(0, this.land.level(cam.x, cam.z)) - 25), at = performance.now()
    for (const [id, b] of this.blocks) {
      if (b.state !== 'here') continue; b.far = 1e9
      for (const c of b.cells) { c.far = Math.hypot(Math.max(0, Math.abs(cam.x - c.x) - CELL / 2), Math.max(0, Math.abs(cam.z - c.z) - CELL / 2), high * 2); b.far = Math.min(b.far, c.far); if (c.coarse && c.far > far * 1.3) { c.coarse = this.drop(c.coarse); c.weight[0] = 0 } if (c.fine && c.far > fine * 1.4) { c.fine = this.drop(c.fine); c.weight[1] = 0 } }
      if (b.cells.length ? b.far > 600 : b.far > 1e8 && Math.hypot(cam.x - (Number(id.slice(1).split('_')[0]) + 0.5) * 250, cam.z - (Number(id.split('_')[1]) + 0.5) * 250) > 700) this.blocks.delete(id)
    }
    if (high * 2 < far) while (performance.now() - at < REACH.slice) {
      if (!this.job) { const n = this.next(cam.x, cam.z, far, fine); if (!n) break; this.job = { it: n.it(), id: n.id } }
      const t = performance.now(); if (this.job.it.next().done) this.job = null; this.most = Math.max(this.most, performance.now() - t)
    }
    // the nearest first, up to the most there may be
    const seen: Cell[] = []; for (const b of this.blocks.values()) for (const c of b.cells) { if (c.coarse && c.far < far && sight.box(c.box)) seen.push(c); else for (const m of [...(c.coarse ?? []), ...(c.fine ?? [])]) m.visible = false }
    seen.sort((a, b) => a.far - b.far); let calls = 0, triangles = 0, cells = 0
    for (const c of seen) for (const [k, l] of [c.coarse, c.fine].entries()) {
      if (!l) continue; const show = (k === 0 || c.far < fine) && calls + l.length <= REACH.calls && triangles + c.weight[k] <= REACH.triangles; if (show) { calls += l.length; triangles += c.weight[k]; cells += k ? 0 : 1 }
      for (const m of l) { m.visible = show; if (m.material !== this.thin) m.renderOrder = Math.max(0.5, orderAt(c.far) - AHEAD) }
    }
    this.drawn = { cells, calls, triangles }
  }
  get census() { let fronts = 0, panes = 0, here = 0; for (const b of this.blocks.values()) for (const c of b.cells) { if (c.coarse) { here++; fronts += c.fronts.length } if (c.fine) panes += c.panes.length } return { blocks: this.blocks.size, dressed: here, fronts, panes, ...this.drawn, busy: this.job?.id ?? '', slice: +this.most.toFixed(1) } }
}
