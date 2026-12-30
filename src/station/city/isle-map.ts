/** The streets on the island that can be walked and driven: what is known about their ground, and where the cars go. From the Lands
 * Department's open 3D map, made by station/city/big/isle.py. No three.js here, so it can be tested. */

export type Pt = [number, number]
/** Corner and size in metres, in the city's own measure. */
export const ISLE = { x: -1760, z: 880, w: 800, d: 740 } as const
/** Nobody goes nearer to the edge of it than this. */
export const MARGIN = 14
export const within = (x: number, z: number, edge = 0) => x >= ISLE.x + edge && z >= ISLE.z + edge && x < ISLE.x + ISLE.w - edge && z < ISLE.z + ISLE.d - edge
/** The tunnel: the middle of its road, where it begins, how long it is, and how high it hangs, clear of masts and boats. `from` and `to` is as much of
 * it as is driven: the open air at its ends is only painted. */
export const TUBE = { x: -900, z: 330, long: 480, y: 60, from: 390, to: 750 } as const
export const inTube = (x: number, z: number) => Math.abs(x - TUBE.x) < 8 && z >= TUBE.z && z <= TUBE.z + TUBE.long
/** What drives there with the taxi: in the other of its two lanes, so that his own is free. Both go his way: 1 to the island, -1 back. */
export const bore = (way: 1 | -1): Beat => {
  const [a, b] = way > 0 ? [TUBE.z + 4, TUBE.z + TUBE.long - 4] : [TUBE.z + TUBE.long - 4, TUBE.z + 4]
  return { lanes: [{ p: [[TUBE.x - 1.95 * way, a], [TUBE.x - 1.95 * way, (a + b) / 2], [TUBE.x - 1.95 * way, b]], stop: [] }], cross: [], zebra: [], stand: { x: TUBE.x + 1.95 * way, z: way > 0 ? TUBE.from + 6 : TUBE.to - 6, a: (-Math.PI / 2) * way } }
}
/** how far a spot is from it, 0 inside */
export const off = (x: number, z: number) => Math.hypot(Math.max(ISLE.x - x, 0, x - ISLE.x - ISLE.w), Math.max(ISLE.z - z, 0, z - ISLE.z - ISLE.d))

/** Rows kept as steps from one dot to the next, low bytes first and then high bytes. */
export function deep(b: Uint8Array, w: number, d: number) {
  const n = w * d, o = new Uint16Array(n); if (b.length !== n * 2) throw new Error(`a map of ${b.length} bytes, not ${n * 2}`)
  for (let z = 0, i = 0; z < d; z++) for (let x = 0, v = 0; x < w; x++, i++) o[i] = v = (v + (b[i] | (b[n + i] << 8))) & 0xffff
  return o
}
/** The same in single bytes, `n` pictures one after the other, put side by side: r, g, b, a of each dot. */
export function pages(b: Uint8Array, w: number, d: number, n: number) {
  const m = w * d, o = new Uint8Array(m * n); if (b.length !== m * n) throw new Error(`a map of ${b.length} bytes, not ${m * n}`)
  for (let k = 0; k < n; k++) for (let z = 0, i = 0; z < d; z++) for (let x = 0, v = 0; x < w; x++, i++) o[i * n + k] = v = (v + b[k * m + i]) & 255
  return o
}

export class Ground {
  /** half a metre to a dot: height in half centimetres above -5 m, and in the top bit whether something stands there */
  walk: Uint16Array
  /** a metre to a dot: how high whatever stands there is, 50 to a metre */
  high: Uint16Array
  /** half a metre to a dot, two numbers each: metres from the kerb, 24 to a metre and 128 the kerb itself, more on the road; and how much of it is grass */
  kerbs: Uint8Array
  /** a metre to a dot: the ground alone, as `walk` has it */
  low: Uint16Array
  constructor(walk: Uint16Array, high: Uint16Array, kerbs: Uint8Array) {
    this.walk = walk; this.high = high; this.kerbs = kerbs; const { w, d } = ISLE, o = this.low = new Uint16Array(w * d)
    for (let j = 0, i = 0; j < d; j++) for (let k = 0; k < w; k++, i++) { const q = j * 4 * w + k * 2; o[i] = ((walk[q] & 0x7fff) + (walk[q + 1] & 0x7fff) + (walk[q + 2 * w] & 0x7fff) + (walk[q + 2 * w + 1] & 0x7fff) + 2) >> 2 }
  }
  private i(x: number, z: number) { return Math.floor((z - ISLE.z) * 2) * ISLE.w * 2 + Math.floor((x - ISLE.x) * 2) }
  at(x: number, z: number) { return within(x, z, MARGIN) ? this.walk[this.i(x, z)] : within(x, z) ? this.walk[this.i(x, z)] | 0x8000 : 0x8000 }
  shut(x: number, z: number) { if (within(x, z)) this.walk[this.i(x, z)] |= 0x8000 }
  tall(x: number, z: number) { return this.high[Math.floor(z - ISLE.z) * ISLE.w + Math.floor(x - ISLE.x)] / 50 }
  /** how high the ground is, on the same triangles as the sheet that is drawn */
  level(x: number, z: number) {
    const w = ISLE.w, X = Math.min(ISLE.x + w - 1.001, Math.max(ISLE.x + 1, x)), Z = Math.min(ISLE.z + ISLE.d - 1.001, Math.max(ISLE.z + 1, z)), i = Math.floor(X), j = Math.floor(Z), f = X - i, g = Z - j, o = this.low
    const at = (a: number, b: number) => { const k = (b - ISLE.z) * w + a - ISLE.x; return (o[k] + o[k - 1] + o[k - w] + o[k - w - 1]) / 800 - 5 }, b = at(i, j + 1), d = at(i + 1, j)
    if (f + g < 1) { const a = at(i, j); return a + f * (d - a) + g * (b - a) }
    const c = at(i + 1, j + 1); return c + (1 - f) * (b - c) + (1 - g) * (d - c)
  }
  private smooth(x: number, z: number, c: number) {
    const w = ISLE.w * 2, u = Math.min(w - 1.001, Math.max(0, (x - ISLE.x) * 2 - 0.5)), v = Math.min(ISLE.d * 2 - 1.001, Math.max(0, (z - ISLE.z) * 2 - 0.5)), i = Math.floor(u), j = Math.floor(v), f = u - i, g = v - j, o = (j * w + i) * 2 + c, a = this.kerbs
    return (a[o] * (1 - f) + a[o + 2] * f) * (1 - g) + (a[o + w * 2] * (1 - f) + a[o + w * 2 + 2] * f) * g
  }
  /** metres from the kerb, up to five; more than nothing on the road */
  kerb(x: number, z: number) { return (this.smooth(x, z, 0) - 128) / 24 }
  /** Where a lane goes over a sliver of kerb or a gap in the map, there is road. Whatever stands higher than a kerb stays. */
  clear(lanes: readonly (readonly Pt[])[]) {
    for (const l of lanes) for (const q of every(l, 0.5)) if (within(q.x, q.z, 3)) { const road = this.kerb(q.x, q.z) > 0.9; for (let j = -4; j <= 4; j++) for (let i = -4; i <= 4; i++) {
      const far = Math.hypot(i, j) / 2, x = q.x + i / 2, z = q.z + j / 2; if (far > 1.9 || this.tall(x, z) > this.level(x, z) + 0.55) continue
      const k = this.i(x, z); this.walk[k] &= 0x7fff; if (!road) this.kerbs[k * 2] = Math.max(this.kerbs[k * 2], 128 + Math.round((2 - far) * 24))
    } }
  }
  lawn(x: number, z: number) { return this.smooth(x, z, 1) / 255 }
}

/** A line of points moved `by` metres to the left of the way it goes; less than nothing is to the right. */
export function beside(p: readonly Pt[], by: number): Pt[] {
  return p.map(([x, z], i) => {
    const [ax, az] = p[Math.max(0, i - 1)], [bx, bz] = p[Math.min(p.length - 1, i + 1)], u = [x - ax, z - az], v = [bx - x, bz - z], lu = Math.hypot(...u) || 1, lv = Math.hypot(...v) || 1
    let dx = u[0] / lu + v[0] / lv, dz = u[1] / lu + v[1] / lv; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l
    // at a corner the line has to go further out to stay as far away from both sides
    const k = i && i < p.length - 1 ? Math.min(1.6, 1 / Math.max(0.3, (dx * v[0] + dz * v[1]) / lv)) : 1
    return [x + dz * by * k, z - dx * by * k]
  })
}
/** The same line with its corners rounded off, no more than `most` metres before and after each. */
export function round(p: readonly Pt[], most = 9): Pt[] {
  const o: Pt[] = [[...p[0]]]
  for (let i = 1; i < p.length - 1; i++) {
    const [a, b, c] = [p[i - 1], p[i], p[i + 1]], la = Math.hypot(b[0] - a[0], b[1] - a[1]), lc = Math.hypot(c[0] - b[0], c[1] - b[1]), r = Math.min(most, la * 0.45, lc * 0.45), u: Pt = [b[0] + ((a[0] - b[0]) / la) * r, b[1] + ((a[1] - b[1]) / la) * r], v: Pt = [b[0] + ((c[0] - b[0]) / lc) * r, b[1] + ((c[1] - b[1]) / lc) * r]
    for (const k of [0, 0.25, 0.5, 0.75, 1]) { const n = 1 - k; o.push([n * n * u[0] + 2 * n * k * b[0] + k * k * v[0], n * n * u[1] + 2 * n * k * b[1] + k * k * v[1]]) }
  }
  o.push([...p[p.length - 1]]); return o
}
/** Along a line every `gap` metres: the place and the way it goes there. */
export function every(p: readonly Pt[], gap: number, from = 0): { x: number; z: number; dx: number; dz: number; s: number }[] {
  const o: { x: number; z: number; dx: number; dz: number; s: number }[] = []; let next = from, run = 0
  for (let i = 1; i < p.length; i++) { const [ax, az] = p[i - 1], [bx, bz] = p[i], l = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / (l || 1), dz = (bz - az) / (l || 1); while (next <= run + l) { const k = next - run; o.push({ x: ax + dx * k, z: az + dz * k, dx, dz, s: next }); next += gap } run += l }
  return o
}
/** From where to where along `a` it comes within `wide` metres of `b`; nothing if it never does. */
export function meets(a: readonly Pt[], b: readonly Pt[], wide = 3): [number, number] | null {
  let lo = 1e9, hi = -1e9; const p = every(a, 1), q = every(b, 1)
  for (let i = 0; i < p.length;) {
    // a metre along either line brings them no more than a metre nearer, so whatever is far off can be passed over
    let near = 1e9; for (let j = 0; j < q.length && near >= wide;) { const d = Math.hypot(p[i].x - q[j].x, p[i].z - q[j].z); near = Math.min(near, d); j += Math.max(1, Math.floor(d - near)) }
    if (near < wide) { lo = Math.min(lo, p[i].s); hi = Math.max(hi, p[i].s) }
    i += Math.max(1, Math.floor(near - wide))
  }
  return lo > hi ? null : [lo, hi]
}

// The middle of each road, traced from the map's own kerbs.
/** the main street, from the west to the east */
export const MAIN: Pt[] = [[-1880, 940], [-1760, 995], [-1706, 1023], [-1655, 1060], [-1614, 1113], [-1593, 1139], [-1572, 1168], [-1533, 1218], [-1439, 1343], [-1402, 1395], [-1372, 1433], [-1329, 1492], [-1312, 1513], [-1289, 1525], [-1254, 1533], [-1168, 1557], [-1135, 1567], [-1116, 1584], [-1108, 1620], [-1095, 1680]]
/** the wide road between it and the piers: the side that goes east, and the side that goes west */
export const EAST: Pt[] = [[-1585, 780], [-1572, 880], [-1562, 934], [-1550, 1005], [-1533, 1047], [-1502, 1101], [-1468, 1149], [-1437, 1192], [-1404.5, 1228], [-1376.5, 1248], [-1350, 1280], [-1318, 1309], [-1281, 1322], [-1235, 1336], [-1202, 1349], [-1168, 1368], [-1110, 1388], [-1052, 1404], [-960, 1428], [-860, 1452]]
export const WEST: Pt[] = [[-860, 1468], [-960, 1442], [-1052, 1420], [-1110, 1403], [-1168, 1386], [-1218, 1372], [-1264, 1361], [-1302, 1346], [-1343, 1322], [-1379, 1295], [-1408, 1268], [-1435, 1234], [-1454, 1203], [-1472, 1177], [-1495, 1142], [-1516, 1107], [-1533, 1076], [-1552, 1038], [-1562, 1005], [-1572, 963], [-1581, 922], [-1587, 880], [-1597, 780]]
/** from the piers across both of them, up to the first street under the hill and along it to the west */
export const OVER: Pt[] = [[-1420, 805], [-1340, 820], [-1260, 850], [-1187, 907], [-1154, 917], [-1134, 928], [-1134, 949], [-1141, 980], [-1160, 1015], [-1177, 1047], [-1202, 1086], [-1222, 1126], [-1245, 1151], [-1260, 1178], [-1275, 1199], [-1295, 1238], [-1325, 1284], [-1343, 1322], [-1360, 1342], [-1381, 1372], [-1402, 1395], [-1443, 1426], [-1483, 1458], [-1495, 1463], [-1508, 1453], [-1529, 1424], [-1564, 1376], [-1595, 1334], [-1631, 1280], [-1666, 1232], [-1691, 1213], [-1714, 1192], [-1739, 1177], [-1760, 1160], [-1790, 1135], [-1840, 1090], [-1890, 1050]]

/** One lane: where it goes, where it waits at a red light (metres along it), what may use it and how fast. */
export interface Lane { p: Pt[]; stop: number[]; tram?: boolean }
export interface Beat {
  lanes: Lane[]
  /** where lanes lie across each other: by lane, from where to where along it, and which way it belongs to */
  cross: Record<number, [number, number, number]>[]
  /** ways over the road for people on foot */
  zebra: Pt[][]
  /** where the taxi waits, and which way it faces */
  stand: { x: number; z: number; a: number }
}
const length = (p: readonly Pt[]) => p.reduce((s, q, i) => (i ? s + Math.hypot(q[0] - p[i - 1][0], q[1] - p[i - 1][1]) : 0), 0)
export const TRACK = 1.75
/** where people cross the main street: how far along it, and how far it is to the pavement on the left and on the right */
export const WALKS = [[660, 11.8, 8.2], [702, 9.3, 8.4]] as const
/** the open ground by the piers, where a helicopter comes down */
export const LANDING: Pt = [-1090, 1040]
/** at the kerb of the main street, its nose to the west */
export const STAND = { x: -1352, z: 1468, a: 0 }
/** Where the taxi comes up out of the tunnel: on the main street, in the lane that goes down its length to the crossing. */
export const MOUTH = 440
/** The lanes of the streets here. Hong Kong keeps left; the trams run down the middle of the main street. */
export function beat(): Beat {
  const back = (p: Pt[]) => [...p].reverse(), lane = (p: Pt[], by: number, tram = false): Lane => ({ p: round(beside(p, by)), stop: [], ...(tram ? { tram } : {}) })
  const lanes = [lane(MAIN, 5.4), lane(back(MAIN), 5.4), lane(MAIN, TRACK, true), lane(back(MAIN), TRACK, true), lane(EAST, 1.7), lane(EAST, -1.7), lane(WEST, 1.7), lane(WEST, -1.7), lane(OVER, 2), lane(back(OVER), 2)]
  const cross: Beat['cross'] = []
  for (const [road, way, back] of [[[0, 1, 2, 3], [8, 9], 30], [[4, 5, 6, 7], [8, 9], 9]] as [number[], number[], number][]) { // where people cross, the cars wait further back
    const at: Beat['cross'][number] = {}, span = (a: number, others: number[], side: number) => { let lo = 1e9, hi = -1e9; for (const b of others) { const m = meets(lanes[a].p, lanes[b].p); if (m) { lo = Math.min(lo, m[0]); hi = Math.max(hi, m[1]) } } if (lo < hi) { at[a] = [Math.max(0, lo - 2), hi + 2, side]; lanes[a].stop.push(Math.max(0, lo - back)) } }
    for (const a of road) span(a, way, 0); for (const b of way) span(b, road, 1)
    cross.push(at)
  }
  for (const l of lanes) { l.stop.sort((a, b) => a - b); if (length(l.p) < 100) throw new Error('a lane that goes nowhere') }
  // over the main street, on both sides of where the other one comes through
  const zebra = WALKS.map(([s, l, r]) => { const q = every(MAIN, 1, s)[0]; return [[q.x + q.dz * l, q.z - q.dx * l], [q.x - q.dz * r, q.z + q.dx * r]] as Pt[] })
  return { lanes, cross, zebra, stand: STAND }
}
/** The same line kept on the road: wherever it comes nearer to the kerb than `room` metres it gives way, and is evened out again. */
export function kept(p: readonly Pt[], kerb: (x: number, z: number) => number, room = 1.5): Pt[] {
  let q = every(p, 4).map((s) => [s.x, s.z] as Pt); q.push([...p[p.length - 1]])
  for (let n = 0; n < 12; n++) {
    q = q.map(([x, z], i) => {
      if (!i || i === q.length - 1 || !within(x, z, 2)) return [x, z]
      const short = room - kerb(x, z); if (short <= 0) return [x, z]
      const gx = kerb(x + 1, z) - kerb(x - 1, z), gz = kerb(x, z + 1) - kerb(x, z - 1), l = Math.hypot(gx, gz); if (l < 0.05) return [x, z]
      const by = Math.min(0.6, short) / l; return [x + gx * by, z + gz * by]
    })
    if (n < 11) q = q.map(([x, z], i) => (i && i < q.length - 1 ? [x * 0.5 + (q[i - 1][0] + q[i + 1][0]) * 0.25, z * 0.5 + (q[i - 1][1] + q[i + 1][1]) * 0.25] : [x, z]))
  }
  return q
}
