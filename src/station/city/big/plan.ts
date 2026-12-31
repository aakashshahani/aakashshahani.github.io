/** What is known about the ground of the whole map, from the hills behind the island to the streets north of the park: heights, roofs,
 * roads, the shore. Made from the Lands Department's open 3D map (station/city/README). No three.js here, so it can be tested. */

/** The map's corner and size in metres; x goes east, z goes south, as everywhere in the city. */
export const BIG = { x: -3500, z: -3100, w: 7000, d: 6100 } as const
export const HIGH = { step: 4, w: 1750, d: 1525 } as const, FINE = { step: 2, w: 3500, d: 3050 } as const

/** Rows kept as steps from one dot to the next, low bytes first and then high bytes. */
export function deep(b: Uint8Array, w: number, d: number) {
  const n = w * d, o = new Uint16Array(n); if (b.length !== n * 2) throw new Error(`a map of ${b.length} bytes, not ${n * 2}`)
  for (let z = 0, i = 0; z < d; z++) for (let x = 0, v = 0; x < w; x++, i++) o[i] = v = (v + (b[i] | (b[n + i] << 8))) & 0xffff
  return o
}
/** The same in single bytes, in place. */
export function thin(b: Uint8Array, w: number, d: number) {
  if (b.length !== w * d) throw new Error(`a map of ${b.length} bytes, not ${w * d}`)
  for (let z = 0, i = 0; z < d; z++) for (let x = 0, v = 0; x < w; x++, i++) b[i] = v = (v + b[i]) & 255
  return b
}

export interface Tree { x: number; z: number; h: number }
/** Trees that stand by themselves, in order of the squares they stand in. */
export function trees(b: Uint8Array) {
  const n = b[0] | (b[1] << 8) | (b[2] << 16), at = 4, k = n * 3, o = new Float32Array(k)
  for (let r = 0; r < 3; r++) for (let i = 0, v = 0; i < n; i++) { const j = r * n + i; v = (v + (b[at + j] | (b[at + k + j] << 8))) & 0xffff; o[i * 3 + r] = r === 0 ? v + BIG.x + 0.5 : r === 1 ? v + BIG.z + 0.5 : v / 100 }
  return o
}

/** One road between two crossings: `way` 0 is both ways, 1 from its first point to its last, 2 back. */
export interface Road { a: number; b: number; way: number; bridge: boolean; half: number; p: Float32Array; s: Float32Array; long: number
  /** how far from the middle of the crossing at its first and at its last point the road itself begins: the kerbs are where they are further along */ open: [number, number]
  /** its left lane is for buses */ bus: boolean }
/** A place where buses stop, `s` metres along a road, on the left of whoever drives there; and how many of them one after another. */
export interface Bay { road: number; s: number; forth: boolean; many: number }
export interface Ways { crossings: number; roads: Road[]; at: number[][]; /** is there a traffic light */ lit: boolean[]; bays: Bay[] }
export function ways(b: Uint8Array): Ways {
  const v = new DataView(b.buffer, b.byteOffset), crossings = v.getUint32(0, true), n = v.getUint32(4, true), m = v.getUint32(8, true), from = 12 + n * 8, k = m * 3, all = new Float32Array(k)
  for (let r = 0; r < 3; r++) for (let i = 0, q = 0; i < m; i++) { const j = r * m + i; q = (q + (b[from + j] | (b[from + k + j] << 8))) & 0xffff; all[i * 3 + (r === 0 ? 0 : r === 1 ? 2 : 1)] = r === 0 ? q / 8 + BIG.x : r === 1 ? q / 8 + BIG.z : q / 50 - 10 }
  const roads: Road[] = [], at: number[][] = Array.from({ length: crossings }, () => [])
  for (let i = 0, first = 0; i < n; i++) {
    const o = 12 + i * 8, c = v.getUint8(o + 7), p = all.subarray(first * 3, (first + c) * 3), s = new Float32Array(c); first += c
    for (let j = 1; j < c; j++) s[j] = s[j - 1] + Math.hypot(p[j * 3] - p[j * 3 - 3], p[j * 3 + 2] - p[j * 3 - 1])
    const r: Road = { a: v.getUint16(o, true), b: v.getUint16(o + 2, true), way: v.getUint8(o + 4), bridge: !!v.getUint8(o + 5), half: v.getUint8(o + 6) / 10, p, s, long: s[c - 1], open: [0, 0], bus: false }
    at[r.a].push(i); at[r.b].push(i); roads.push(r)
  }
  let o = from + k * 2; for (const r of roads) { r.open = [b[o] / 4, b[o + 1] / 4]; r.bus = !!b[o + 2]; o += 3 }
  const lit = Array.from({ length: crossings }, (_, i) => !!(b[o + (i >> 3)] & (1 << (i & 7)))); o += (crossings + 7) >> 3
  const bays: Bay[] = Array.from({ length: v.getUint16(o, true) }, (_, i) => { const q = o + 2 + i * 5; return { road: v.getUint16(q, true), s: v.getUint16(q + 2, true) / 8, forth: (b[q + 4] & 3) === 1, many: b[q + 4] >> 2 } })
  return { crossings, roads, at, lit, bays }
}
/** Where people cross a road at its end at `node`, in metres from there: the middle of the way over it, and how wide that is; and, where there is a light,
 * how far back cars stop. Paint, people and cars all ask here. Nothing if the road is too short for it. */
export function crossing(w: Ways, road: number, node: number): { at: number; wide: number; stop: number } | null {
  const r = w.roads[road], lit = w.lit[node], open = w.at[node].length > 2 ? r.open[r.a === node ? 0 : 1] : -2.3, wide = r.half > 4.4 || (r.way && r.half > 3.6) ? 5 : 3.4, at = open + 0.6 + wide / 2
  if (r.bridge || at + wide / 2 > r.long * 0.48) return null
  return { at: Math.max(0, at), wide, stop: lit ? at + wide / 2 + 1.6 : open + 0.6 }
}

/** Lanes of a road: how many each way, and how far each lies to the left of the middle line as one drives. */
export function lanes(half: number, way: number): readonly number[] {
  const key = half * 8 + way + 1, had = LANES.get(key); if (had) return had // every car asks for them in every picture
  const n = Math.max(1, Math.min(4, Math.floor((way ? half * 2 : half) / 3.1))), wide = ((way ? half * 2 : half) - 0.4) / n
  const all = Array.from({ length: n }, (_, i) => (way ? half - 0.2 - wide * (i + 0.5) : 0.2 + wide * (i + 0.5))); LANES.set(key, all); return all
}
const LANES = new Map<number, readonly number[]>()
/** Where one may go on from the end of a road: not back, and not against a one way street. */
export function onward(w: Ways, road: number, forth: boolean) {
  const r = w.roads[road], node = forth ? r.b : r.a
  return w.at[node].filter((k) => k !== road).map((k) => { const q = w.roads[k]; return { road: k, forth: q.a === node } }).filter((q) => { const way = w.roads[q.road].way; return way === 0 || (way === 1) === q.forth })
}

/** Where the map has anything: x0, z0, x1, z1. Round it the land is made up. */
export const KNOWN = [[-1940, -2490, 2540, -90], [-2690, -90, 3290, 500], [-3440, 490, 3290, 2890]] as const
/** The nearest spot the map knows, and how far it is. */
export function brink(x: number, z: number): [number, number, number] {
  let best: [number, number, number] = [x, z, 1e9]
  for (const [a, b, c, d] of KNOWN) { const u = Math.min(c - 6, Math.max(a + 6, x)), v = Math.min(d - 6, Math.max(b + 6, z)), k = Math.hypot(x - u, z - v); if (k < best[2]) best = [u, v, k] }
  return best
}

export class Plan {
  /** (metres + 10) x 50, the ground, and in woods the tops of the trees */
  high: Uint16Array
  /** (metres + 10) x 4, the highest thing on the ground, or nothing */
  roof: Uint16Array
  /** metres to the kerb: 128 is the kerb, more is on the road, 12 to a metre */
  road: Uint8Array
  /** metres to the water: 128 is the edge, more is on land, 8 to a metre */
  shore: Uint8Array
  constructor(high: Uint16Array, roof: Uint16Array, road: Uint8Array, shore: Uint8Array) { this.high = high; this.roof = roof; this.road = road; this.shore = shore }
  static inside(x: number, z: number, edge = 0) { return x >= BIG.x + edge && z >= BIG.z + edge && x < BIG.x + BIG.w - edge && z < BIG.z + BIG.d - edge }
  private smooth(a: ArrayLike<number>, w: number, d: number, step: number, x: number, z: number) {
    const u = Math.min(w - 1.001, Math.max(0, (x - BIG.x) / step - 0.5)), v = Math.min(d - 1.001, Math.max(0, (z - BIG.z) / step - 0.5)), i = Math.floor(u), j = Math.floor(v), f = u - i, g = v - j, o = j * w + i
    return (a[o] * (1 - f) + a[o + 1] * f) * (1 - g) + (a[o + w] * (1 - f) + a[o + w + 1] * f) * g
  }
  /** how high the ground is; on the water, the sea bed's stand-in */
  level(x: number, z: number) { return Plan.inside(x, z) && this.coast(x, z) > 0 ? this.smooth(this.high, HIGH.w, HIGH.d, HIGH.step, x, z) / 50 - 10 : -3 }
  /** how high whatever stands there is, or the ground */
  top(x: number, z: number) {
    if (!Plan.inside(x, z)) return 0
    const r = this.roof[Math.floor((z - BIG.z) / HIGH.step) * HIGH.w + Math.floor((x - BIG.x) / HIGH.step)]
    return Math.max(this.level(x, z), r / 4 - 10)
  }
  /** metres from the kerb, up to ten, more than nothing on the road */
  kerb(x: number, z: number) { return Plan.inside(x, z) ? (this.smooth(this.road, FINE.w, FINE.d, FINE.step, x, z) - 128) / 12 : -10 }
  /** metres from the water, up to sixteen, more than nothing on land */
  coast(x: number, z: number) { return Plan.inside(x, z) ? (this.smooth(this.shore, FINE.w, FINE.d, FINE.step, x, z) - 128) / 8 : -16 }
  /** Pieces of the water's edge, each some metres long, with land on the left hand: x, z, x, z. */
  edges(step = 3) {
    const { w, d } = FINE, out: number[] = [], s = this.shore, at = (i: number, j: number) => s[Math.min(d - 1, j * step) * w + Math.min(w - 1, i * step)] - 128, c = Math.floor(w / step), r = Math.floor(d / step), px = (i: number) => BIG.x + (i * step + 0.5) * FINE.step, pz = (j: number) => BIG.z + (j * step + 0.5) * FINE.step
    for (let j = 0; j < r - 1; j++) for (let i = 0; i < c - 1; i++) {
      const v = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)], k = v.reduce((q, y, n) => q | (y > 0 ? 1 << n : 0), 0); if (k === 0 || k === 15) continue
      const X = [px(i), px(i + 1), px(i + 1), px(i)], Z = [pz(j), pz(j), pz(j + 1), pz(j + 1)], come: number[][] = [], go: number[][] = []
      for (let n = 0; n < 4; n++) { const m = (n + 1) % 4, a = v[n], b = v[m]; if (a > 0 === b > 0) continue; const f = a / (a - b), p = [X[n] + (X[m] - X[n]) * f, Z[n] + (Z[m] - Z[n]) * f]; (a > 0 ? go : come).push(p) }
      come.forEach((p, n) => { const q = go[n]; if (q && Math.hypot(p[0] - q[0], p[1] - q[1]) > 0.01) out.push(p[0], p[1], q[0], q[1]) })
    }
    return Float32Array.from(out)
  }
}
