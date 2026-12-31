import { Parts } from '../parts.ts'
import { read, type Pane, type Raw } from './cut.ts'
import { boards, clutter, pipes, sill } from './dress.ts'
import { pack, panes, type Pack } from './pack.ts'
import { rent, type City, type Front } from './who.ts'

/** Where the rows are made ready: walls of a square in, lists of triangles out. Nothing here knows of the page, so it runs in a worker. */

/** how large the pieces are that come and go together: quarters of a square for fronts and signs, sixteenths for what is small */
export const CELL = [125, 62.5] as const
/** One of them: its middle, the space it takes up, and what is in it. */
export interface Lot { key: string; /** 0: fronts and signs, 1: what is small */ k: 0 | 1; x: number; z: number; lo: [number, number, number]; hi: [number, number, number]; fronts: number; panes: number }
/** what a lot is painted with */
export type Stuffs = { glass?: Pack; solid?: Pack; thin?: Pack }
interface Full { lot: Lot; fronts: Front[]; panes: Pane[]; walls: [number, number, number, number, number, number][] }

export class Yard {
  private squares = new Map<string, Map<string, Full>>()
  private land: City
  constructor(land: City) { this.land = land }
  /** Read the walls of a square and share out its ground floors. */
  read(id: string, raw: Raw): Lot[] {
    const f = read(raw, this.land), fronts = rent(f, this.land), all = new Map<string, Full>(), [bi, bj] = id.slice(1).split('_').map(Number), many = [2, 4]
    // (a wall that pokes out of its square stays with it: a lot for each such sliver would be a call for each)
    const at = (k: 0 | 1, x: number, z: number) => {
      const m = many[k], i = Math.min(bi * m + m - 1, Math.max(bi * m, Math.floor(x / CELL[k]))), j = Math.min(bj * m + m - 1, Math.max(bj * m, Math.floor(z / CELL[k]))), key = `${k} ${i} ${j}`; let c = all.get(key)
      if (!c) all.set(key, (c = { lot: { key, k, x: (i + 0.5) * CELL[k], z: (j + 0.5) * CELL[k], lo: [1e9, 1e9, 1e9], hi: [-1e9, -1e9, -1e9], fronts: 0, panes: 0 }, fronts: [], panes: [], walls: [] })); return c
    }
    const grow = ({ lot }: Full, x: number, y0: number, y1: number, z: number) => { lot.lo = [Math.min(lot.lo[0], x - 8), Math.min(lot.lo[1], y0), Math.min(lot.lo[2], z - 8)]; lot.hi = [Math.max(lot.hi[0], x + 8), Math.max(lot.hi[1], y1), Math.max(lot.hi[2], z + 8)] }
    for (const q of fronts) {
      const c = at(1, q.x, q.z); for (const o of [at(0, q.x, q.z), c]) { o.fronts.push(q); grow(o, q.x, q.y - 1, q.y + 16, q.z) }
      if (q.first && q.up > 10 && q.up < 60) { const s = q.wide / 2 - 0.14; c.walls.push([q.x - Math.cos(q.turn) * s, q.y + 4.5, q.z + Math.sin(q.turn) * s, q.turn, q.dice, Math.min(26, q.up - 5)]) }
    }
    for (const p of f.panes) {
      // only what looks on a street
      const nx = Math.sin(p.turn), nz = Math.cos(p.turn); if (this.land.kerb(p.x + nx * 7, p.z + nz * 7) < -7 || this.land.top(p.x + nx * 5, p.z + nz * 5) > p.y + 2) continue
      const c = at(1, p.x, p.z); c.panes.push(p); grow(c, p.x, p.y - 2, p.y + 4, p.z)
    }
    for (const c of all.values()) { c.lot.fronts = c.fronts.length; c.lot.panes = c.panes.length }
    this.squares.set(id, all); return [...all.values()].map((c) => c.lot)
  }
  dress(id: string, key: string): Stuffs {
    const c = this.squares.get(id)?.get(key); if (!c) return {}
    const p = new Parts(new Parts()); if (c.lot.k === 0) { for (const f of c.fronts) boards(p, f); return { glass: panes(c.fronts), solid: p.count ? pack(p) : undefined } }
    for (const f of c.fronts) clutter(p, f); for (const w of c.walls) pipes(p, w[0], w[1], w[2], w[3], w[4], w[5])
    // nothing on the glass towers
    for (const w of c.panes) { const high = this.land.top(w.x - Math.sin(w.turn) * 4, w.z - Math.cos(w.turn) * 4) - w.y + w.high; if (high < 62) sill(p, w, high < 34 ? 0.72 : 0.34) }
    return { solid: p.count ? pack(p) : undefined, thin: p.clear!.count ? pack(p.clear!) : undefined }
  }
  forget(id: string) { this.squares.delete(id) }
}
/** Every list of a lot, so that it can be handed over and not copied. */
export const handed = (s: Stuffs) => [s.glass, s.solid, s.thin].flatMap((p) => (p ? [p.position.buffer, p.index.buffer, ...p.more.map((m) => m[1].buffer)] : [])) as ArrayBuffer[]
