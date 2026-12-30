/** A piece of the map that can be walked and driven, and lines along its roads: what is the same for all of them. The harbour front has a map of
 * its own (city.ts); the others are made by station/city/big/streets.py. No three.js here, so it can be tested. */

export type Pt = [number, number]
/** corner and size in metres, in the city's own measure */
export interface Box { readonly x: number; readonly z: number; readonly w: number; readonly d: number }
export type Edge = readonly [number, number, number, number]
export const within = (b: Box, x: number, z: number, edge = 0) => x >= b.x + edge && z >= b.z + edge && x < b.x + b.w - edge && z < b.z + b.d - edge
/** how far a spot is from it, 0 inside */
export const off = (b: Box, x: number, z: number) => Math.hypot(Math.max(b.x - x, 0, x - b.x - b.w), Math.max(b.z - z, 0, z - b.z - b.d))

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
  box: Box
  private edge: Edge
  /** `edge`: nobody goes nearer to the rim than this, on the west, north, east and south */
  constructor(walk: Uint16Array, high: Uint16Array, kerbs: Uint8Array, box: Box, edge: Edge) {
    this.walk = walk; this.high = high; this.kerbs = kerbs; this.box = box; this.edge = edge; const { w, d } = box, o = this.low = new Uint16Array(w * d)
    for (let j = 0, i = 0; j < d; j++) for (let k = 0; k < w; k++, i++) { const q = j * 4 * w + k * 2; o[i] = ((walk[q] & 0x7fff) + (walk[q + 1] & 0x7fff) + (walk[q + 2 * w] & 0x7fff) + (walk[q + 2 * w + 1] & 0x7fff) + 2) >> 2 }
  }
  private i(x: number, z: number) { const { x: x0, z: z0, w } = this.box; return Math.floor((z - z0) * 2) * w * 2 + Math.floor((x - x0) * 2) }
  within(x: number, z: number, by = 0) { return within(this.box, x, z, by) }
  private free(x: number, z: number) { const { x: x0, z: z0, w, d } = this.box, [a, b, c, e] = this.edge; return x >= x0 + a && z >= z0 + b && x < x0 + w - c && z < z0 + d - e }
  at(x: number, z: number) { return this.free(x, z) ? this.walk[this.i(x, z)] : this.within(x, z) ? this.walk[this.i(x, z)] | 0x8000 : 0x8000 }
  shut(x: number, z: number) { if (this.within(x, z)) this.walk[this.i(x, z)] |= 0x8000 }
  tall(x: number, z: number) { const { x: x0, z: z0, w } = this.box; return this.high[Math.floor(z - z0) * w + Math.floor(x - x0)] / 50 }
  /** how high the ground is, on the same triangles as the sheet that is drawn */
  level(x: number, z: number) {
    const b_ = this.box, w = b_.w, X = Math.min(b_.x + w - 1.001, Math.max(b_.x + 1, x)), Z = Math.min(b_.z + b_.d - 1.001, Math.max(b_.z + 1, z)), i = Math.floor(X), j = Math.floor(Z), f = X - i, g = Z - j, o = this.low
    const at = (a: number, b: number) => { const k = (b - b_.z) * w + a - b_.x; return (o[k] + o[k - 1] + o[k - w] + o[k - w - 1]) / 800 - 5 }, b = at(i, j + 1), d = at(i + 1, j)
    if (f + g < 1) { const a = at(i, j); return a + f * (d - a) + g * (b - a) }
    const c = at(i + 1, j + 1); return c + (1 - f) * (b - c) + (1 - g) * (d - c)
  }
  private smooth(x: number, z: number, c: number) {
    const b_ = this.box, w = b_.w * 2, u = Math.min(w - 1.001, Math.max(0, (x - b_.x) * 2 - 0.5)), v = Math.min(b_.d * 2 - 1.001, Math.max(0, (z - b_.z) * 2 - 0.5)), i = Math.floor(u), j = Math.floor(v), f = u - i, g = v - j, o = (j * w + i) * 2 + c, a = this.kerbs
    return (a[o] * (1 - f) + a[o + 2] * f) * (1 - g) + (a[o + w * 2] * (1 - f) + a[o + w * 2 + 2] * f) * g
  }
  /** metres from the kerb, up to five; more than nothing on the road */
  kerb(x: number, z: number) { return (this.smooth(x, z, 0) - 128) / 24 }
  /** Where a lane goes over a sliver of kerb or a gap in the map, there is road. Whatever stands higher than a kerb stays. */
  clear(lanes: readonly (readonly Pt[])[]) {
    for (const l of lanes) for (const q of every(l, 0.5)) if (this.within(q.x, q.z, 3)) { const road = this.kerb(q.x, q.z) > 0.9; for (let j = -4; j <= 4; j++) for (let i = -4; i <= 4; i++) {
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
export const length = (p: readonly Pt[]) => p.reduce((s, q, i) => (i ? s + Math.hypot(q[0] - p[i - 1][0], q[1] - p[i - 1][1]) : 0), 0)
/** The same line kept on the road: wherever it comes nearer to the kerb than `room` metres it gives way, and is evened out again. */
export function kept(p: readonly Pt[], kerb: (x: number, z: number) => number, room = 1.5, inside: (x: number, z: number) => boolean = () => true): Pt[] {
  let q = every(p, 4).map((s) => [s.x, s.z] as Pt); q.push([...p[p.length - 1]])
  for (let n = 0; n < 12; n++) {
    q = q.map(([x, z], i) => {
      if (!i || i === q.length - 1 || !inside(x, z)) return [x, z]
      const short = room - kerb(x, z); if (short <= 0) return [x, z]
      const gx = kerb(x + 1, z) - kerb(x - 1, z), gz = kerb(x, z + 1) - kerb(x, z - 1), l = Math.hypot(gx, gz); if (l < 0.05) return [x, z]
      const by = Math.min(0.6, short) / l; return [x + gx * by, z + gz * by]
    })
    if (n < 11) q = q.map(([x, z], i) => (i && i < q.length - 1 ? [x * 0.5 + (q[i - 1][0] + q[i + 1][0]) * 0.25, z * 0.5 + (q[i - 1][1] + q[i + 1][1]) * 0.25] : [x, z]))
  }
  return q
}
