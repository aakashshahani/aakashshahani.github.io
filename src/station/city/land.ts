import { SIDE, type Tile } from './land-tile.ts'

/** The ground of the whole map, as much of it as lies round the visitor: four squares by four, which go along with him. It is kept in rolls: what
 * comes in at one side takes the place of what has gone out at the other, so nothing is ever moved. The same numbers are on the graphics card.
 * Asks and answers in the city's own metres. No three.js here, so it can be tested. */

export const ACROSS = 4, SPAN = SIDE * ACROSS
const M = SPAN - 1, W = SPAN * 2, V = W - 1
/** Somebody on a bridge stays on it: what he stands on is the highest floor no more than this above his feet. */
const LIFT = 0.7
/** the harbour front has a ground of its own: x0, z0, x1, z1 */
export type Rect = readonly [number, number, number, number]

export class Land {
  low = new Uint16Array(SPAN * SPAN); high = new Uint16Array(SPAN * SPAN); deck = new Uint16Array(SPAN * SPAN)
  shut = new Uint8Array(W * W).fill(1); kerbs = new Uint8Array(W * W * 2)
  /** the square in its north west corner */
  ox = 1e6; oz = 1e6
  /** which squares there are at all; the others are water */
  readonly names: ReadonlySet<string>
  private here = new Array<string>(ACROSS * ACROSS).fill('')
  /** goes up with everything that changes here, and how many squares are still to come */
  stamp = 0; short = ACROSS * ACROSS
  /** goes up when squares with something on them come or go */
  turns = 0
  tiles = new Map<string, Tile>()
  constructor(names: Iterable<string>) { this.names = new Set(names) }

  static name(x: number, z: number) { return `${Math.floor(x / SIDE)}_${Math.floor(z / SIDE)}` }
  private slot(tx: number, tz: number) { return (tz & (ACROSS - 1)) * ACROSS + (tx & (ACROSS - 1)) }
  /** Go along with him. Says whether it had to. What is only water is cleared at once, or a square at a time by `tidy`. */
  follow(x: number, z: number, slowly = false) {
    const go = (o: number, v: number) => { const c = v / SIDE - ACROSS / 2; return Math.abs(c - o) > 0.65 ? Math.round(c) : o }, ox = go(this.ox, x), oz = go(this.oz, z)
    if (ox === this.ox && oz === this.oz) return false
    this.ox = ox; this.oz = oz; this.turns++
    for (let j = 0; j < ACROSS; j++) for (let i = 0; i < ACROSS; i++) { const n = `${ox + i}_${oz + j}`, s = this.slot(ox + i, oz + j); if (this.here[s] !== n) { this.tiles.delete(this.here[s]); this.here[s] = ''; if (!this.names.has(n)) this.water.push([ox + i, oz + j]) } }
    this.count(); if (!slowly) while (this.water.length) this.tidy()
    return true
  }
  private water: [number, number][] = []
  tidy() { const q = this.water.pop(); if (!q) return; const n = `${q[0]}_${q[1]}`, s = this.slot(q[0], q[1]); if (!this.holds(q[0], q[1]) || this.here[s] === n) return; this.blank(q[0], q[1]); this.here[s] = n; this.count() }
  private count() { this.stamp++; this.short = 0; for (let j = 0; j < ACROSS; j++) for (let i = 0; i < ACROSS; i++) if (this.here[this.slot(this.ox + i, this.oz + j)] !== `${this.ox + i}_${this.oz + j}`) this.short++ }
  /** the squares round him that are still to come, the nearest first */
  missing(x: number, z: number) {
    const o: { name: string; x: number; z: number; far: number }[] = []
    for (let j = 0; j < ACROSS; j++) for (let i = 0; i < ACROSS; i++) { const tx = this.ox + i, tz = this.oz + j, name = `${tx}_${tz}`; if (this.names.has(name) && this.here[this.slot(tx, tz)] !== name) o.push({ name, x: tx, z: tz, far: Land.off(tx, tz, x, z) }) }
    return o.sort((a, b) => a.far - b.far)
  }
  static off(tx: number, tz: number, x: number, z: number) { return Math.hypot(Math.max(tx * SIDE - x, 0, x - (tx + 1) * SIDE), Math.max(tz * SIDE - z, 0, z - (tz + 1) * SIDE)) }
  holds(tx: number, tz: number) { return tx >= this.ox && tz >= this.oz && tx < this.ox + ACROSS && tz < this.oz + ACROSS }
  private blank(tx: number, tz: number) {
    const x = (tx * SIDE) & M, z = (tz * SIDE) & M
    for (let j = 0; j < SIDE; j++) { const a = (z + j) * SPAN + x; this.low.fill(200, a, a + SIDE); this.high.fill(0, a, a + SIDE); this.deck.fill(0, a, a + SIDE) }
    for (let j = 0; j < SIDE * 2; j++) { const a = (z * 2 + j) * W + x * 2; this.shut.fill(1, a, a + SIDE * 2); this.kerbs.fill(0, a * 2, (a + SIDE * 2) * 2) }
  }
  /** Put a square in its place, if he has not gone on since it was sent for: all at once, or the first half and then the second, with which it is there. */
  put(name: string, t: Tile, half = 0) {
    const [tx, tz] = name.split('_').map(Number); if (!this.holds(tx, tz)) return false
    const x = (tx * SIDE) & M, z = (tz * SIDE) & M, H = SIDE * 2
    if (half < 2) for (let j = 0; j < SIDE; j++) { const a = (z + j) * SPAN + x, q = j * SIDE; this.low.set(t.low.subarray(q, q + SIDE), a); this.high.set(t.high.subarray(q, q + SIDE), a); if (t.deck) this.deck.set(t.deck.subarray(q, q + SIDE), a); else this.deck.fill(0, a, a + SIDE) }
    if (half === 1) return true
    for (let j = 0; j < H; j++) { const a = (z * 2 + j) * W + x * 2, q = j * H; this.shut.set(t.shut.subarray(q, q + H), a); this.kerbs.set(t.kerb.subarray(q * 2, (q + H) * 2), a * 2) }
    for (let i = 0; i < t.lamps.length; i += 3) this.shut[(z * 2 + t.lamps[i + 1] * 2 + 1) * W + x * 2 + t.lamps[i] * 2 + 1] = 1
    this.here[this.slot(tx, tz)] = name; this.tiles.set(name, t); this.turns++; this.count(); return true
  }
  /** Is the ground there at hand? Water always is. */
  has(x: number, z: number) { const tx = Math.floor(x / SIDE), tz = Math.floor(z / SIDE); return this.holds(tx, tz) && this.here[this.slot(tx, tz)] === `${tx}_${tz}` }
  /** All of it within `r` metres of a spot? */
  whole(x: number, z: number, r: number) { for (let j = Math.floor((z - r) / SIDE); j <= Math.floor((z + r) / SIDE); j++) for (let i = Math.floor((x - r) / SIDE); i <= Math.floor((x + r) / SIDE); i++) if (!this.has((i + 0.5) * SIDE, (j + 0.5) * SIDE)) return false; return true }
  /** The box round a spot, no more than `r` metres each way and in steps of `step`, of which every bit is there: x0, z0, x1, z1. */
  box(x: number, z: number, r: number, step: number): [number, number, number, number] {
    const lo = (v: number) => Math.ceil((v - r) / step) * step, hi = (v: number) => Math.floor((v + r) / step) * step, b: [number, number, number, number] = [lo(x), lo(z), hi(x), hi(z)]
    if (!this.has(x, z)) return [0, 0, 0, 0]
    // a metre more has to be there on every side: the sheet's edge asks its neighbours
    for (let j = 0; j < ACROSS; j++) for (let i = 0; i < ACROSS + 0; i++) {
      const tx = this.ox + i, tz = this.oz + j; if (this.here[this.slot(tx, tz)] === `${tx}_${tz}`) continue
      const u0 = tx * SIDE - step, v0 = tz * SIDE - step, u1 = u0 + SIDE + 2 * step, v1 = v0 + SIDE + 2 * step; if (u0 >= b[2] || v0 >= b[3] || u1 <= b[0] || v1 <= b[1]) continue
      // cut off on the side that costs least, never past where he is
      const cut = [u1 <= x ? u1 - b[0] : 1e9, v1 <= z ? v1 - b[1] : 1e9, u0 >= x ? b[2] - u0 : 1e9, v0 >= z ? b[3] - v0 : 1e9], k = cut.indexOf(Math.min(...cut)); if (cut[k] === 1e9) return [0, 0, 0, 0]
      b[k] = [u1, v1, u0, v0][k]
    }
    const e = [this.ox * SIDE + step, this.oz * SIDE + step, (this.ox + ACROSS) * SIDE - step, (this.oz + ACROSS) * SIDE - step]
    return [Math.max(b[0], e[0]), Math.max(b[1], e[1]), Math.min(b[2], e[2]), Math.min(b[3], e[3])]
  }

  private dot(i: number, j: number) { return this.low[(j & M) * SPAN + (i & M)] }
  /** how high the ground is, on the same triangles as the sheet that is drawn */
  ground(x: number, z: number) {
    const i = Math.floor(x), j = Math.floor(z), f = x - i, g = z - j, at = (a: number, b: number) => (this.dot(a, b) + this.dot(a - 1, b) + this.dot(a, b - 1) + this.dot(a - 1, b - 1)) / 400 - 5, b = at(i, j + 1), d = at(i + 1, j)
    if (f + g < 1) { const a = at(i, j); return a + f * (d - a) + g * (b - a) }
    const c = at(i + 1, j + 1); return c + (1 - f) * (b - c) + (1 - g) * (d - c)
  }
  /** the road of a bridge here, or -99 */
  bridge(x: number, z: number) {
    const u = x - 0.5, v = z - 0.5, i = Math.floor(u), j = Math.floor(v), f = u - i, g = v - j; if (!this.deck[(Math.floor(z) & M) * SPAN + (Math.floor(x) & M)]) return -99
    let s = 0, y = 0; for (let b = 0; b < 2; b++) for (let a = 0; a < 2; a++) { const d = this.deck[((j + b) & M) * SPAN + ((i + a) & M)], k = (a ? f : 1 - f) * (b ? g : 1 - g); if (d) { s += k; y += k * d } }
    return y / s / 100 - 5
  }
  /** Is somebody whose feet are at `y` on the bridge here, and not under it? */
  onto(x: number, z: number, y?: number) { if (y === undefined) return false; const d = this.bridge(x, z); return d > -90 && d < y + LIFT }
  level(x: number, z: number, y?: number) { return this.onto(x, z, y) ? this.bridge(x, z) : this.ground(x, z) }
  /** Can he not stand there? From a bridge nobody steps off over its side. */
  closed(x: number, z: number, y?: number) {
    if (!this.has(x, z)) return true
    if (this.onto(x, z, y)) return false
    if (y !== undefined && this.ground(x, z) < y - 1.6) return true
    return !!this.shut[(Math.floor(z * 2) & V) * W + (Math.floor(x * 2) & V)]
  }
  /** how high whatever stands there is */
  tall(x: number, z: number) { const i = (Math.floor(z) & M) * SPAN + (Math.floor(x) & M); return this.low[i] / 100 - 5 + this.high[i] / 4 }
  private smooth(x: number, z: number, c: number) {
    const u = x * 2 - 0.5, v = z * 2 - 0.5, i = Math.floor(u), j = Math.floor(v), f = u - i, g = v - j, a = this.kerbs, at = (p: number, q: number) => a[((q & V) * W + (p & V)) * 2 + c]
    return (at(i, j) * (1 - f) + at(i + 1, j) * f) * (1 - g) + (at(i, j + 1) * (1 - f) + at(i + 1, j + 1) * f) * g
  }
  /** metres from the kerb, up to five; more than nothing on the road */
  kerb(x: number, z: number, y?: number) { return this.onto(x, z, y) ? 3 : (this.smooth(x, z, 0) - 128) / 24 }
  lawn(x: number, z: number) { return Math.min(1, this.smooth(x, z, 1) / 178) }
}
