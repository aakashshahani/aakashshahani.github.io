import { BAYS, LOW, ROOMS, TALL } from './flatplan.ts'

/** The shapes of the flat, made from numbers: no three.js in here, so that scripts/flat-light.mjs can read the same shapes and
 * work out how the light falls on them. Large flat pieces get their light from a picture (`charts`), everything else
 * from one dot of light for each corner (`dots`). */

export type Three = [number, number, number]
/** Kinds of surface, for the shader in flat.ts. */
export const PAINT = 0, WOOD = 1, LACQUER = 2, STEEL = 3, CLOTH = 4, LEATHER = 5, STONE = 6, GLOW = 7, SHADE = 8, GLASS = 9, BRONZE = 10, RUG = 11, TILE = 12, LEAF = 13, PANEL = 14, GRILLE = 15, FLOOR = 16, PRINT = 17
/** What is on the cloth. */
export const PLAIN = 0, FLOWERS = 1, SPRIGS = 2, SILVER = 3, GOLD = 4, STREAKS = 5
/** the lamps a thing glows with: the coves and downlights, the standing lamps, or always */
export const COVE = 1, LAMPS = 2, ALWAYS = 3

const linear = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
/** A colour as light, not as a screen number. */
export const hue = (c: string, k = 1): Three => [1, 3, 5].map((i) => linear(parseInt(c.slice(i, i + 2), 16) / 255) * k) as Three

/** metres to a dot of the light picture, and how wide that is */
export const DOT = 0.028, SHEET = 1024
export interface Chart { v: number; w: number; h: number; x: number; y: number; a: Three; u: Three; r: Three; n: Three }

type Look = [number?, number?, number?, number?]
const large = (w: number, h: number) => (w > 0.22 && h > 0.22 && w * h > 0.09) || (Math.max(w, h) > 0.6 && Math.min(w, h) > 0.018)
export class Shape {
  p: number[] = []; n: number[] = []; c: number[] = []; k: number[] = []; i: number[] = []
  charts: Chart[] = []
  /** corners that share the light of another one: the rounded edges of large pieces */
  same: [number, number][] = []
  /** things that glow or move on their own are not baked */
  plain = false
  get v() { return this.p.length / 3 }
  put(p: Three, n: Three, c: Three, l: Look) { this.p.push(...p); this.n.push(...n); this.c.push(...c); this.k.push(l[0] ?? 0, l[1] ?? 0, l[2] ?? 0, l[3] ?? 0); return this.v - 1 }
  /** Four corners, anticlockwise from the bottom left as you look at it. */
  quad(a: Three, b: Three, c: Three, d: Three, n: Three, col: Three, ...l: Look) {
    const o = this.v; for (const q of [a, b, c, d]) this.put(q, n, col, l)
    this.i.push(o, o + 1, o + 2, o, o + 2, o + 3)
    const u: Three = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], r: Three = [d[0] - a[0], d[1] - a[1], d[2] - a[2]], w = Math.hypot(...u), h = Math.hypot(...r)
    if (!this.plain && large(w, h) && l[0] !== GLOW) this.charts.push({ v: o, w: Math.ceil(w / DOT - 0.01) + 1, h: Math.ceil(h / DOT - 0.01) + 1, x: 0, y: 0, a, u, r, n })
  }
  /** A box whose edges are rounded off by `e`, so that they catch the light. */
  box(x: number, y: number, z: number, w: number, h: number, d: number, c: Three, look: Look = [PAINT], e = 0.004, skip = '') {
    const H = [w / 2, h / 2, d / 2], at = [x, y, z]; e = Math.min(e, w / 2.5, h / 2.5, d / 2.5)
    const id: Record<string, number> = {}
    // every corner of the box has three points, one on each side that meets there
    for (const s of [0, 1, 2, 3, 4, 5, 6, 7]) for (let ax = 0; ax < 3; ax++) {
      const q = [0, 1, 2].map((j) => at[j] + (s >> j & 1 ? 1 : -1) * (H[j] - (j === ax ? 0 : e))) as Three, n: Three = [0, 0, 0]; n[ax] = s >> ax & 1 ? 1 : -1
      id[`${s}${ax}`] = this.put(q, n, c, look)
    }
    const chart: Record<string, number> = {}
    for (let ax = 0; ax < 3; ax++) for (const side of [0, 1]) {
      if (skip.includes('xyz'[ax] + (side ? '+' : '-'))) continue
      const j = (ax + 1) % 3, k = (ax + 2) % 3, s = side << ax, m4 = [s, s | 1 << j, s | 1 << j | 1 << k, s | 1 << k]; if (!side) m4.reverse(); const q = m4.map((m) => id[`${m}${ax}`])
      const P = (m: number) => this.p.slice(m * 3, m * 3 + 3) as Three
      if (large(H[j] * 2 - 2 * e, H[k] * 2 - 2 * e) && !this.plain && look[0] !== GLOW) { for (const [t, m] of m4.entries()) chart[`${m}${ax}`] = this.v + t; this.quad(P(q[0]), P(q[1]), P(q[2]), P(q[3]), this.n.slice(q[0] * 3, q[0] * 3 + 3) as Three, c, ...look) }
      else this.i.push(q[0], q[1], q[2], q[0], q[2], q[3])
    }
    for (let ax = 0; ax < 3; ax++) for (const t of [0, 1, 2, 3]) { // the edge along ax, between the sides j and k
      const j = (ax + 1) % 3, k = (ax + 2) % 3, s = (t & 1) << j | (t >> 1) << k
      const ends = [`${s}${j}`, `${s | 1 << ax}${j}`, `${s | 1 << ax}${k}`, `${s}${k}`], q = ends.map((m) => id[m])
      // beside a large piece the edge has the light of that piece
      for (const [own, other] of [[[0, 1], [3, 2]], [[3, 2], [0, 1]]]) if (chart[ends[own[0]]] !== undefined) {
        for (const t of [0, 1]) { const a = chart[ends[own[t]]], o = q[other[t]]; q[own[t]] = a; q[other[t]] = this.put(this.p.slice(o * 3, o * 3 + 3) as Three, this.n.slice(o * 3, o * 3 + 3) as Three, c, look); this.same.push([q[other[t]], a]) }
        break
      }
      this.i.push(q[0], q[1], q[2], q[0], q[2], q[3])
    }
    for (let s = 0; s < 8; s++) this.i.push(id[`${s}0`], id[`${s}1`], id[`${s}2`])
  }
  /** A pipe between two points. */
  rod(a: Three, b: Three, r: number, c: Three, look: Look = [PAINT], sides = 8, r2 = r) {
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d) || 1, t = Math.abs(d[1]) / l > 0.9 ? [1, 0, 0] : [0, 1, 0]
    let e = [d[1] * t[2] - d[2] * t[1], d[2] * t[0] - d[0] * t[2], d[0] * t[1] - d[1] * t[0]]; const q = Math.hypot(...e); e = e.map((v) => v / q)
    const f = [(d[1] * e[2] - d[2] * e[1]) / l, (d[2] * e[0] - d[0] * e[2]) / l, (d[0] * e[1] - d[1] * e[0]) / l], o = this.v
    for (let i = 0; i < sides; i++) {
      const h = (i / sides) * Math.PI * 2, n = e.map((v, j) => v * Math.cos(h) + f[j] * Math.sin(h)) as Three
      this.put([a[0] + n[0] * r, a[1] + n[1] * r, a[2] + n[2] * r], n, c, look); this.put([b[0] + n[0] * r2, b[1] + n[1] * r2, b[2] + n[2] * r2], n, c, look)
      const j = (i + 1) % sides; this.i.push(o + i * 2, o + j * 2, o + j * 2 + 1, o + i * 2, o + j * 2 + 1, o + i * 2 + 1)
    }
  }
  /** Something turned on a lathe: pairs of radius and height. Two points at one height make a flat ring, and a radius of nothing closes it. */
  turn(x: number, y: number, z: number, line: [number, number][], c: Three, look: Look = [PAINT], sides = 16, squash = 1) {
    if (line[0][1] > line[line.length - 1][1]) line = [...line].reverse()
    // soft where the outline bends a little, sharp where it turns a corner
    const flat = line.slice(1).map((q, i) => { const dr = q[0] - line[i][0], dy = q[1] - line[i][1], l = Math.hypot(dr, dy) || 1; return [dy / l, -dr / l] })
    for (let i = 0; i < line.length - 1; i++) {
      const at = (j: number) => { const o = flat[j]; if (!o || o[0] * flat[i][0] + o[1] * flat[i][1] < 0.3) return flat[i]; const a = o[0] + flat[i][0], b = o[1] + flat[i][1], l = Math.hypot(a, b); return [a / l, b / l] }
      const lo = at(i - 1), hi = at(i + 1), o = this.v
      for (let s = 0; s < sides; s++) { const h = (s / sides) * Math.PI * 2, cs = Math.cos(h), sn = Math.sin(h); for (const [q, n] of [[line[i], lo], [line[i + 1], hi]]) this.put([x + cs * q[0], y + q[1], z + sn * q[0] * squash], [cs * n[0], n[1], sn * n[0]], c, look) }
      for (let s = 0; s < sides; s++) { const j = (s + 1) % sides; this.i.push(o + s * 2, o + s * 2 + 1, o + j * 2 + 1, o + s * 2, o + j * 2 + 1, o + j * 2) }
    }
  }
  /** A cushion: a box with round edges of `r`, blown up by `puff` in the middle of its top and bottom. `turned` about y and then tipped over by `lean` about its own x. */
  soft(x: number, y: number, z: number, w: number, h: number, d: number, r: number, c: Three, look: Look = [CLOTH], puff = 0, turned = 0, lean = 0, fine = 4, droop: ((p: Three) => void) | null = null) {
    const H = [w / 2, h / 2, d / 2]; r = Math.min(r, ...H)
    const cut = (g: number) => { const a = [-g, -g + r * 0.16, -g + r * 0.5, -g + r], b: number[] = []; for (let i = 1; i < fine; i++) b.push((-g + r) + (2 * (g - r) * i) / fine); return [...a, ...b, g - r, g - r * 0.5, g - r * 0.16, g].filter((v, i, q) => !i || v - q[i - 1] > 1e-5) }
    const ct = Math.cos(turned), st = Math.sin(turned), cl = Math.cos(lean), sl = Math.sin(lean)
    const spin = ([a, b, e]: number[]): Three => { const b2 = b * cl - e * sl, e2 = b * sl + e * cl; return [a * ct + e2 * st, b2, -a * st + e2 * ct] }
    for (let ax = 0; ax < 3; ax++) for (const s of [-1, 1]) {
      const j = (ax + 1) % 3, k = (ax + 2) % 3, U = cut(H[j]), V = cut(H[k]), o = this.v
      const at = (u: number, v: number) => {
        const q = [0, 0, 0]; q[ax] = s * H[ax]; q[j] = u; q[k] = v
        const core = q.map((g, m) => Math.min(H[m] - r, Math.max(-H[m] + r, g))), n = q.map((g, m) => g - core[m]), l = Math.hypot(...n) || 1, p = core.map((g, m) => g + (n[m] / l) * r) as Three
        if (puff) { const a = p[0] / H[0], b = p[2] / H[2]; p[1] += (puff * (1 - a * a) * (1 - b * b) * p[1]) / H[1] }
        droop?.(p); return p
      }
      for (const v of V) for (const u of U) {
        const p = at(u, v), e = 0.0015, a1 = at(u + e, v), a0 = at(u - e, v), b1 = at(u, v + e), b0 = at(u, v - e), f = [0, 1, 2].map((m) => a1[m] - a0[m]), g = [0, 1, 2].map((m) => b1[m] - b0[m])
        const n = spin([f[1] * g[2] - f[2] * g[1], f[2] * g[0] - f[0] * g[2], f[0] * g[1] - f[1] * g[0]].map((m) => m * s)), l = Math.hypot(...n) || 1, [px, py, pz] = spin(p)
        this.put([x + px, y + py, z + pz], n.map((m) => m / l) as Three, c, look)
      }
      const W = U.length
      for (let b = 0; b < V.length - 1; b++) for (let a = 0; a < W - 1; a++) { const q = [o + b * W + a, o + b * W + a + 1, o + (b + 1) * W + a + 1, o + (b + 1) * W + a]; if (s < 0) q.reverse(); this.i.push(q[0], q[1], q[2], q[0], q[2], q[3]) }
    }
  }
  /** A pipe along a line of points, thicker or thinner on the way. */
  pipe(line: Three[], r: (k: number) => number, c: Three, look: Look = [PAINT], sides = 8) { for (let i = 0; i < line.length - 1; i++) this.rod(line[i], line[i + 1], r(i / (line.length - 1)), c, look, sides, r((i + 1) / (line.length - 1))) }
  /** A sheet of points, `f` from 0..1 both ways, with its own normals. */
  sheet(nu: number, nv: number, f: (u: number, v: number) => Three, c: Three, look: Look = [PAINT]) {
    const o = this.v, e = 0.004
    for (let b = 0; b <= nv; b++) for (let a = 0; a <= nu; a++) {
      const u = a / nu, v = b / nv, p = f(u, v), q = f(u + e, v), g = f(u, v + e), s = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], t = [g[0] - p[0], g[1] - p[1], g[2] - p[2]]
      const n = [s[1] * t[2] - s[2] * t[1], s[2] * t[0] - s[0] * t[2], s[0] * t[1] - s[1] * t[0]], l = Math.hypot(...n) || 1; this.put(p, n.map((x) => x / l) as Three, c, look)
    }
    const W = nu + 1; for (let b = 0; b < nv; b++) for (let a = 0; a < nu; a++) { const q = o + b * W + a; this.i.push(q, q + 1, q + W + 1, q, q + W + 1, q + W) }
  }
}

/** A light for the bake: a glowing rectangle (centre, half sides, the way it shines), or a lamp under a shade. */
export type Light = { group: 0 | 1 | 2 | 3; power: number } & ({ at: Three; u: Three; v: Three; n: Three } | { lamp: Three; r: number })
/** A mirror on a wall: the middle of it, the way it faces, and half its width and height. */
export interface Glass { id: string; at: Three; n: Three; w: number; h: number; tint: Three }

const CREAM = hue('#f3ead9'), WHITE = hue('#f4f1ea'), AMBER = hue('#ffd27c'), CEIL = hue('#f7f2e8'), OAK = hue('#c9b69d'), DARKOAK = hue('#a58f78'), STEELY = hue('#c3c5c6'), FRAME = hue('#e9e8e4')
const RED = hue('#5d2a20'), ESPRESSO = hue('#33241f'), BLACK = hue('#121314'), MAUVE = hue('#9d8891'), TAUPE = hue('#c3aea0'), PURPLE = hue('#4b3543'), GOLDY = hue('#b08a3c')

/** Everything in the flat. The parts that move are apart from the rest. */
export function furnish() {
  const S = new Shape(), floor = new Shape(), door = new Shape(), fridge = new Shape(), clear = new Shape(), lights: Light[] = [], mirrors: Glass[] = []
  clear.plain = true
  const { living: L, corridor: C, bath: B, small: M, main: N } = ROOMS

  // ---- walls, with holes in them. `out` is the way the wall faces; holes are from, to, bottom, top
  const wall = (axis: 'x' | 'z', at: number, a: number, b: number, y0: number, y1: number, out: number, c = CREAM, holes: [number, number, number, number][] = [], look: Look = [PAINT]) => {
    const piece = (p: number, q: number, lo: number, hi: number) => {
      if (q - p < 0.002 || hi - lo < 0.002) return
      const n: Three = axis === 'x' ? [out, 0, 0] : [0, 0, out], P = (t: number, y: number): Three => (axis === 'x' ? [at, y, t] : [t, y, at])
      const [s, e] = (axis === 'z') === (out > 0) ? [p, q] : [q, p]
      S.quad(P(s, lo), P(e, lo), P(e, hi), P(s, hi), n, c, ...look)
    }
    let from = a
    for (const [p, q, lo, hi] of [...holes].sort((m, n) => m[0] - n[0])) { piece(from, p, y0, y1); piece(p, q, y0, lo); piece(p, q, hi, y1); from = q }
    piece(from, b, y0, y1)
  }
  const ceiling = (x0: number, x1: number, z0: number, z1: number, y: number, look: Look = [PAINT], c = CEIL) => S.quad([x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1], [0, -1, 0], c, ...look)
  const ground = (x0: number, x1: number, z0: number, z1: number, k = 0) => floor.quad([x0, 0, z1], [x1, 0, z1], [x1, 0, z0], [x0, 0, z0], [0, 1, 0], hue('#e6dccb'), FLOOR, k)
  const skirt = (axis: 'x' | 'z', at: number, a: number, b: number, out: number) => (axis === 'x' ? S.box(at + out * 0.006, 0.045, (a + b) / 2, 0.012, 0.09, b - a, WHITE, [LACQUER, 0.2], 0.003) : S.box((a + b) / 2, 0.045, at + out * 0.006, b - a, 0.09, 0.012, WHITE, [LACQUER, 0.2], 0.003))
  /** A door frame round an opening, through the thickness of the wall. */
  const casing = (axis: 'x' | 'z', w0: number, w1: number, a: number, b: number, top: number, c = WHITE, look: Look = [LACQUER, 0.25]) => {
    const mid = (w0 + w1) / 2, deep = w1 - w0 + 0.03
    for (const [p, q, y0, y1] of [[a - 0.05, a + 0.012, 0, top], [b - 0.012, b + 0.05, 0, top], [a - 0.05, b + 0.05, top, top + 0.06]]) {
      const u = (p + q) / 2, w = q - p, y = (y0 + y1) / 2, h = y1 - y0
      if (axis === 'x') S.box(mid, y, u, deep, h, w, c, look, 0.005); else S.box(u, y, mid, w, h, deep, c, look, 0.005)
    }
  }
  const disc = (x: number, y: number, z: number, r: number, c: Three, look: Look, up = 1, s: Shape = S, sides = 16) => s.turn(x, y, z, up > 0 ? [[r, 0], [0.0001, 0]] : [[0.0001, 0], [r, 0]], c, look, sides)

  // the living room, dining table and kitchen in one
  wall('z', L[2], L[0], L[1], 0, TALL, 1)
  wall('x', L[0], L[2], L[3], 0, TALL, 1, CREAM, [[0.5, 1.4, 0, 2.06]])
  wall('z', L[3], L[0], L[1], 0, TALL, -1, CREAM, [[C[0], C[1], 0, LOW], [BAYS.harbour[0], BAYS.harbour[1], 0, 2.14]])
  wall('x', L[1], L[2], L[3], 0, TALL, -1, CREAM, [[BAYS.city[2], BAYS.city[3], 0.78, 2.14]])
  ceiling(2.75, 5.25, L[2], L[3], TALL); ceiling(5.25, 9.24, L[2], 1.2, TALL); ceiling(0, 2.75, L[2], L[3], LOW, [PANEL])
  S.quad([2.75, LOW, L[2]], [2.75, LOW, L[3]], [2.75, TALL, L[3]], [2.75, TALL, L[2]], [1, 0, 0], CEIL, PAINT)
  S.box(2.75, LOW, 0, 0.03, 0.02, 3.4, STEELY, [STEEL, 0.4], 0.004)
  // the bays
  const [hx0, hx1, , hz] = BAYS.harbour
  wall('x', hx0, L[3], hz, 0, 2.14, 1); wall('x', hx1, L[3], hz, 0, 2.14, -1); ceiling(hx0, hx1, L[3], hz, 2.14)
  wall('z', hz, hx0, hx1, 0, 2.14, -1, CREAM, [[hx0 + 0.02, hx1 - 0.02, 0.66, 2.12]])
  const [cx0, cx1, cz0, cz1] = BAYS.city
  S.quad([cx0, 0.78, cz1], [cx1, 0.78, cz1], [cx1, 0.78, cz0], [cx0, 0.78, cz0], [0, 1, 0], WHITE, STONE); S.quad([cx0, 2.14, cz0], [cx1, 2.14, cz0], [cx1, 2.14, cz1], [cx0, 2.14, cz1], [0, -1, 0], CEIL)
  S.quad([cx1, 0.78, cz1], [cx0, 0.78, cz1], [cx0, 2.14, cz1], [cx1, 2.14, cz1], [0, 0, -1], CREAM); S.quad([cx0, 0.78, cz0], [cx1, 0.78, cz0], [cx1, 2.14, cz0], [cx0, 2.14, cz0], [0, 0, 1], CREAM)
  ground(L[0], L[1], L[2], L[3])
  for (const [a, b] of [[0, 0.44], [1.46, L[3]]]) skirt('x', L[0], a, b, 1)
  skirt('z', L[3], 0.01, C[0], -1); skirt('z', L[3], C[1], hx0, -1); skirt('z', L[2], 2.75, L[1], 1); skirt('x', L[1], L[2], L[3], -1); skirt('z', L[3], hx1, L[1], -1)

  // the soffit over the harbour window, with a slot of light in its face, and the one over the city window
  const soffit = (x0: number, x1: number, z0: number, y: number, s0: number, s1: number) => {
    S.quad([x0, y, z0], [x1, y, z0], [x1, y, L[3]], [x0, y, L[3]], [0, -1, 0], CEIL)
    wall('z', z0, x0, x1, y, TALL, -1, CEIL, [[s0, s1, y + 0.11, y + 0.24]])
    S.quad([x0, y, z0], [x0, y, L[3]], [x0, TALL, L[3]], [x0, TALL, z0], [-1, 0, 0], CEIL)
    const lo = y + 0.11, hi = y + 0.24, d = z0 + 0.16
    S.quad([s0, lo, d], [s1, lo, d], [s1, lo, z0], [s0, lo, z0], [0, 1, 0], AMBER); S.quad([s0, hi, z0], [s1, hi, z0], [s1, hi, d], [s0, hi, d], [0, -1, 0], AMBER)
    S.quad([s1, lo, d], [s0, lo, d], [s0, hi, d], [s1, hi, d], [0, 0, -1], AMBER); S.quad([s0, lo, d], [s0, lo, z0], [s0, hi, z0], [s0, hi, d], [1, 0, 0], AMBER); S.quad([s1, lo, z0], [s1, lo, d], [s1, hi, d], [s1, hi, z0], [-1, 0, 0], AMBER)
    S.box((s0 + s1) / 2, lo + 0.014, d - 0.035, s1 - s0 - 0.04, 0.02, 0.03, hue('#ffc568'), [GLOW, COVE, 6], 0.004)
    lights.push({ group: 0, power: 1.0, at: [(s0 + s1) / 2, lo + 0.026, d - 0.035], u: [(s1 - s0) / 2 - 0.02, 0, 0], v: [0, 0, 0.015], n: [0, 0.8, -0.6] })
  }
  soffit(5.25, L[1], 1.2, 2.24, 5.75, 9.0)
  S.box(9.42, 2.42, -0.26, 0.36, 0.36, 2.9, CEIL, [PAINT], 0.004, 'x+y+')
  // light along the top of the long wall, over the dining table: a trough, open at the top
  S.box(4.0, 2.36, -1.61, 2.44, 0.14, 0.17, CEIL, [PAINT], 0.004, 'z-')
  S.box(4.0, 2.44, -1.63, 2.36, 0.02, 0.05, hue('#ffc568'), [GLOW, COVE, 6], 0.004)
  lights.push({ group: 0, power: 1.25, at: [4.0, 2.452, -1.63], u: [1.18, 0, 0], v: [0, 0, 0.025], n: [0, 1, 0] })
  /** A small light let into the ceiling. */
  const downlight = (x: number, y: number, z: number, power = 1) => {
    S.turn(x, y, z, [[0.058, 0], [0.062, -0.006], [0.046, -0.008], [0.042, -0.002]], STEELY, [STEEL, 0.5], 20)
    disc(x, y - 0.003, z, 0.043, hue('#ffe6bc'), [GLOW, COVE, 11], -1); lights.push({ group: 0, power: 0.8 * power, at: [x, y - 0.012, z], u: [0.03, 0, 0], v: [0, 0, 0.03], n: [0, -1, 0] })
  }
  downlight(1.35, LOW, -0.62); downlight(2.35, LOW, -0.55); downlight(1.0, LOW, 0.95); downlight(2.3, LOW, 0.95, 0.8); downlight(1.68, LOW, 2.65, 0.9); downlight(0.4, 2.3, 2.5, 1); downlight(-0.35, 2.3, 2.5, 0.8)
  for (const [x, y, z] of [[3.6, TALL, 0.35], [7.0, TALL, -0.1], [3.0, TALL, 4.6], [3.4, TALL, 2.8]]) S.turn(x, y, z, [[0.055, 0], [0.055, -0.02], [0.03, -0.034], [0.0001, -0.036]], WHITE, [LACQUER, 0.3], 18)

  // ---- the front door, in a dark red frame, and what is on it
  casing('x', -0.1, 0, 0.5, 1.4, 2.06, RED, [WOOD, 1, 0.5])
  // the lift lobby behind it
  ground(-1.4, 0, 0.1, 1.7); wall('x', -1.4, 0.1, 1.7, 0, LOW, 1, hue('#cdbfa8')); wall('z', 0.1, -1.4, -0.1, 0, LOW, 1, hue('#cdbfa8')); wall('z', 1.7, -1.4, -0.1, 0, LOW, -1, hue('#cdbfa8')); ceiling(-1.4, -0.1, 0.1, 1.7, LOW); wall('x', -0.1, 0.1, 1.7, 0, LOW, -1, hue('#cdbfa8'), [[0.5, 1.4, 0, 2.06]]); downlight(-0.75, LOW, 0.95, 0.9); S.box(-1.385, 1.05, 0.95, 0.03, 2.1, 0.9, STEELY, [STEEL, 0.5], 0.004)
  door.box(-0.035, 1.03, 0.95, 0.045, 2.03, 0.872, OAK, [WOOD, 2, 0.35], 0.003)
  door.box(-0.006, 1.0, 1.31, 0.012, 0.24, 0.06, STEELY, [STEEL, 0.6], 0.004); door.rod([-0.01, 1.03, 1.31], [0.05, 1.03, 1.31], 0.011, STEELY, [STEEL, 0.8], 10); door.pipe([[0.05, 1.03, 1.32], [0.052, 1.03, 1.26], [0.05, 1.03, 1.18]], () => 0.010, STEELY, [STEEL, 0.8], 10)
  door.turn(-0.012, 1.18, 1.31, [[0.0001, 0.024], [0.018, 0.02], [0.024, 0], [0.018, -0.02], [0.0001, -0.024]], STEELY, [STEEL, 0.7], 14)
  door.rod([-0.013, 1.5, 0.95], [-0.004, 1.5, 0.95], 0.011, STEELY, [STEEL, 0.7], 12); door.box(-0.008, 1.42, 0.95, 0.008, 0.16, 0.24, WHITE, [PRINT, 1], 0.002)
  // switches
  const plate = (x: number, y: number, z: number, axis: 'x' | 'z', out: number, n = 2) => { for (let i = 0; i < n; i++) { const o = (i - (n - 1) / 2) * 0.095; if (axis === 'z') { S.box(x + o, y, z + out * 0.005, 0.086, 0.086, 0.01, WHITE, [LACQUER, 0.5], 0.004); S.box(x + o, y, z + out * 0.012, 0.03, 0.05, 0.006, WHITE, [LACQUER, 0.6], 0.003) } else { S.box(x + out * 0.005, y, z + o, 0.01, 0.086, 0.086, WHITE, [LACQUER, 0.5], 0.004); S.box(x + out * 0.012, y, z + o, 0.006, 0.05, 0.03, WHITE, [LACQUER, 0.6], 0.003) } } }
  plate(2.66, 1.2, L[3], 'z', -1); plate(0.35, 1.2, L[3], 'z', -1); plate(5.7, 0.32, L[3], 'z', -1, 1); plate(2.55, 1.2, N[2], 'z', 1, 1); plate(2.3, 1.2, 3.3, 'x', 1, 1)

  // ---- the kitchen
  {
    const stone = hue('#e9dfc8'), under = 0.86, top = 0.9
    const fronts = (axis: 'x' | 'z', at: number, a: number, b: number, n: number, out: number) => { for (let i = 0; i < n; i++) { const w = (b - a) / n, u = a + (i + 0.5) * w; for (const [y, h] of [[0.76, 0.17], [0.375, 0.57]]) { if (axis === 'x') S.box(at + out * 0.009, y, u, 0.018, h, w - 0.006, OAK, [WOOD, 2, 0.3], 0.003); else S.box(u, y, at + out * 0.009, w - 0.006, h, 0.018, OAK, [WOOD, 0, 0.3], 0.003) } } }
    // carcasses, then their fronts, then the stone
    S.box(0.29, 0.47, -1.16, 0.56, 0.76, 1.06, DARKOAK, [WOOD, 1, 0.1]); S.box(1.32, 0.47, -1.41, 1.5, 0.76, 0.56, DARKOAK, [WOOD, 1, 0.1]); S.box(2.36, 0.4, -0.55, 0.56, 0.62, 1.12, DARKOAK, [WOOD, 1, 0.1])
    fronts('x', 0.57, -1.12, -0.64, 1, 1); fronts('z', -1.13, 0.6, 2.06, 3, 1); fronts('x', 2.08, -1.1, -0.0, 2, -1)
    S.box(1.32, 0.05, -1.36, 2.6, 0.1, 0.62, hue('#2a2624'), [PAINT], 0.003); S.box(2.38, 0.05, -0.55, 0.5, 0.1, 1.08, hue('#2a2624'), [PAINT], 0.003)
    S.box(0.3, (under + top) / 2, -1.16, 0.62, top - under, 1.06, stone, [STONE], 0.006); S.box(1.64, (under + top) / 2, -1.39, 2.07, top - under, 0.62, stone, [STONE], 0.006)
    // the leaf of stone with the sink in it
    for (const [x, z, w, d] of [[2.105, -0.55, 0.11, 1.12], [2.6, -0.55, 0.14, 1.12], [2.345, -0.98, 0.38, 0.26], [2.345, -0.16, 0.38, 0.34]]) S.box(x, (under + top) / 2, z, w, top - under, d, stone, [STONE], 0.006)
    S.quad([2.16, 0.74, -0.33], [2.53, 0.74, -0.33], [2.53, 0.74, -0.85], [2.16, 0.74, -0.85], [0, 1, 0], stone, STONE); for (const s of [-1, 1]) { S.box(2.345, 0.8, -0.59 + s * 0.265, 0.38, 0.14, 0.012, stone, [STONE], 0.002); S.box(2.345 + s * 0.19, 0.8, -0.59, 0.012, 0.14, 0.53, stone, [STONE], 0.002) }
    S.turn(2.345, 0.742, -0.59, [[0.035, 0], [0.03, 0.004], [0.0001, 0.003]], STEELY, [STEEL, 0.7]); S.pipe([[2.5, 0.9, -0.59], [2.5, 1.1, -0.59], [2.485, 1.16, -0.59], [2.44, 1.185, -0.59], [2.36, 1.175, -0.59], [2.34, 1.15, -0.59]], () => 0.011, STEELY, [STEEL, 0.9], 10); S.rod([2.5, 0.9, -0.5], [2.5, 0.95, -0.5], 0.016, STEELY, [STEEL, 0.9], 12); S.rod([2.5, 0.955, -0.5], [2.44, 0.98, -0.5], 0.006, STEELY, [STEEL, 0.9], 8)
    // the breakfast bar: a raised shelf, wood in front, with two lit shelves let into it
    S.box(2.655, 0.53, 0.0, 0.055, 1.06, 0.03, OAK, [WOOD, 1, 0.3], 0.004); S.box(2.62, 1.085, -0.53, 0.33, 0.045, 1.2, stone, [STONE], 0.01)
    S.box(2.69, 0.95, -0.54, 0.03, 0.22, 1.12, OAK, [WOOD, 2, 0.3], 0.003); S.box(2.69, 0.12, -0.54, 0.03, 0.24, 1.12, OAK, [WOOD, 2, 0.3], 0.003); S.box(2.69, 0.54, -0.05, 0.03, 0.62, 0.12, OAK, [WOOD, 1, 0.3], 0.003); S.box(2.69, 0.54, -1.06, 0.03, 0.62, 0.08, OAK, [WOOD, 1, 0.3], 0.003)
    S.quad([2.63, 0.24, -0.1], [2.63, 0.24, -1.02], [2.63, 0.84, -1.02], [2.63, 0.84, -0.1], [1, 0, 0], hue('#8f7b62'), GLASS, 0.5); S.box(2.67, 0.54, -0.56, 0.07, 0.012, 0.92, hue('#cfe0dc'), [LACQUER, 0.9], 0.002)
    S.box(2.6, 1.0, -0.55, 0.02, 0.14, 1.12, stone, [STONE], 0.002)
    // behind the hob: a sheet of steel; the hood; mirror under the cupboards
    S.box(1.35, 1.2, -1.692, 0.9, 0.58, 0.012, STEELY, [STEEL, 0.55, 1], 0.002)
    S.quad([0.02, 0.9, -1.696], [0.9, 0.9, -1.696], [0.9, 1.5, -1.696], [0.02, 1.5, -1.696], [0, 0, 1], hue('#bfae90'), GLASS, 0.7); S.quad([1.8, 0.9, -1.696], [2.7, 0.9, -1.696], [2.7, 1.5, -1.696], [1.8, 1.5, -1.696], [0, 0, 1], hue('#bfae90'), GLASS, 0.7)
    S.quad([0.004, 0.9, -0.62], [0.004, 0.9, -1.69], [0.004, 1.5, -1.69], [0.004, 1.5, -0.62], [1, 0, 0], stone, STONE)
    S.box(1.35, 1.47, -1.47, 0.9, 0.07, 0.44, STEELY, [STEEL, 0.6, 1], 0.004)
    // cupboards of ribbed bronze mirror in two rows, a silver strip between them
    const cupboard = (axis: 'x' | 'z', a: number, b: number, n: number, y0: number, y1: number) => {
      const deep = 0.34, mid = (a + b) / 2, h = y1 - y0
      if (axis === 'z') S.box(mid, (y0 + y1) / 2, -1.7 + deep / 2, b - a, h, deep, hue('#8b7f72'), [PAINT], 0.003, 'z-y+'); else S.box(deep / 2, (y0 + y1) / 2, mid, deep, h, b - a, hue('#8b7f72'), [PAINT], 0.003, 'x-y+')
      const rows: [number, number][] = [[y0, y0 + h * 0.42], [y0 + h * 0.42, y1]]
      for (let i = 0; i < n; i++) for (const [p, q] of rows) {
        const w = (b - a) / n, u = a + (i + 0.5) * w, y = (p + q) / 2, hh = q - p - 0.006
        if (axis === 'z') { S.box(u, y, -1.7 + deep + 0.009, w - 0.006, hh, 0.018, hue('#7c6b5a'), [BRONZE], 0.004); S.box(u, p + 0.012, -1.7 + deep + 0.02, w - 0.006, 0.02, 0.012, STEELY, [STEEL, 0.6], 0.003) }
        else { S.box(deep + 0.009, y, u, 0.018, hh, w - 0.006, hue('#7c6b5a'), [BRONZE], 0.004); S.box(deep + 0.02, p + 0.012, u, 0.012, 0.02, w - 0.006, STEELY, [STEEL, 0.6], 0.003) }
      }
    }
    cupboard('z', 0.36, 2.66, 4, 1.52, LOW); cupboard('x', -1.36, 0.0, 2, 1.64, LOW)
    // a warm strip under them
    S.box(2.2, 1.512, -1.5, 0.8, 0.012, 0.03, hue('#ffd28a'), [GLOW, COVE, 6], 0.003); lights.push({ group: 0, power: 0.5, at: [2.2, 1.504, -1.5], u: [0.4, 0, 0], v: [0, 0, 0.015], n: [0, -1, 0] })
    S.box(0.62, 1.512, -1.5, 0.5, 0.012, 0.03, hue('#ffd28a'), [GLOW, COVE, 6], 0.003); lights.push({ group: 0, power: 0.4, at: [0.62, 1.504, -1.5], u: [0.25, 0, 0], v: [0, 0, 0.015], n: [0, -1, 0] })
    // the hob, with a pan and a kettle on it
    S.box(1.35, 0.906, -1.4, 0.56, 0.014, 0.42, BLACK, [GLASS, 0.4], 0.004); for (const s of [-1, 1]) { S.turn(1.35 + s * 0.14, 0.914, -1.43, [[0.08, 0], [0.082, 0.012], [0.06, 0.014], [0.03, 0.008], [0.0001, 0.008]], hue('#2b2b2c'), [STEEL, 0.3], 20); S.turn(1.35 + s * 0.14, 0.913, -1.235, [[0.016, 0], [0.014, 0.016], [0.0001, 0.017]], STEELY, [STEEL, 0.7], 12) }
    S.turn(1.21, 0.934, -1.43, [[0.0001, 0], [0.085, 0.0], [0.1, 0.02], [0.092, 0.09], [0.05, 0.135], [0.03, 0.14], [0.0001, 0.142]], STEELY, [STEEL, 0.95], 26); S.pipe([[1.12, 1.03, -1.43], [1.14, 1.12, -1.43], [1.21, 1.155, -1.43], [1.28, 1.12, -1.43], [1.3, 1.03, -1.43]], () => 0.007, BLACK, [LACQUER, 0.5], 8); S.rod([1.29, 1.0, -1.43], [1.35, 1.05, -1.43], 0.014, STEELY, [STEEL, 0.9], 10, 0.009)
    S.turn(1.49, 0.934, -1.43, [[0.0001, 0], [0.105, 0], [0.112, 0.01], [0.112, 0.075], [0.118, 0.078], [0.106, 0.076], [0.104, 0.012], [0.0001, 0.01]], STEELY, [STEEL, 0.95], 26); S.rod([1.6, 1.0, -1.4], [1.8, 1.02, -1.32], 0.011, BLACK, [LACQUER, 0.4], 10)
    // a microwave on its shelf, bottles, a jar of yellow flowers, a board, a bowl of fruit
    S.box(0.25, 1.19, -1.02, 0.42, 0.02, 0.56, WHITE, [LACQUER, 0.4]); S.box(0.235, 1.34, -1.02, 0.38, 0.27, 0.48, WHITE, [LACQUER, 0.6], 0.012); S.box(0.428, 1.345, -1.07, 0.012, 0.2, 0.32, BLACK, [GLASS, 0.5], 0.004); for (const y of [1.4, 1.3]) S.turn(0.44, y, -0.845, [[0.0001, 0.018], [0.018, 0], [0.0001, -0.018]], STEELY, [STEEL, 0.7], 12); S.box(0.437, 1.445, -0.845, 0.003, 0.024, 0.06, hue('#59f0a8', 0.5), [GLOW, ALWAYS, 1], 0.001)
    for (const [x, z, h, c] of [[0.2, -1.52, 0.28, '#3c6a34'], [0.29, -1.56, 0.24, '#8c1f1a'], [0.38, -1.53, 0.2, '#d8b45a']] as [number, number, number, string][]) S.turn(x, 0.9, z, [[0.0001, 0], [0.034, 0], [0.036, 0.01], [0.036, h * 0.62], [0.014, h * 0.78], [0.013, h], [0.0001, h]], hue(c), [LACQUER, 0.8], 16)
    S.turn(0.56, 0.9, -1.55, [[0.0001, 0], [0.045, 0], [0.05, 0.2], [0.046, 0.2]], hue('#b9c2c0'), [LACQUER, 0.9], 18); for (let i = 0; i < 15; i++) { const a = i * 2.4, r = 0.012 + (i % 5) * 0.016, h = 1.17 + (i % 4) * 0.035, x = 0.56 + Math.cos(a) * r, z = -1.55 + Math.sin(a) * r; S.rod([0.56 + Math.cos(a) * 0.02, 0.95, -1.55 + Math.sin(a) * 0.02], [x, h, z], 0.0025, hue('#5a7a34'), [PAINT], 5); S.turn(x, h, z, [[0.0001, -0.016], [0.015, -0.008], [0.017, 0], [0.012, 0.012], [0.0001, 0.017]], hue('#eec21a'), [CLOTH, PLAIN], 9) }
    S.box(1.98, 1.06, -1.655, 0.24, 0.32, 0.02, hue('#c48a4a'), [WOOD, 1, 0.3], 0.008)
    for (const [i, c] of ['#d94f1c', '#e88a1a', '#c02a1c', '#e0b21c'].entries()) { const a = i * 1.57 + 0.4; S.turn(2.6 + Math.cos(a) * 0.045, 1.155 + (i % 2) * 0.012, -0.86 + Math.sin(a) * 0.045, [[0.0001, -0.036], [0.026, -0.026], [0.037, 0], [0.028, 0.025], [0.0001, 0.034]], hue(c), [LACQUER, 0.35], 14) }
    S.turn(2.6, 1.108, -0.86, [[0.0001, 0], [0.04, 0], [0.045, 0.012], [0.105, 0.055], [0.1, 0.056], [0.04, 0.018], [0.0001, 0.016]], hue('#e9e4d8'), [LACQUER, 0.8], 26)
    for (const [z, c] of [[-0.58, '#b5342a'], [-0.44, '#d79a2c'], [-0.3, '#6d8a3a']] as [number, string][]) { S.turn(2.62, 1.108, z, [[0.0001, 0], [0.03, 0], [0.032, 0.005], [0.032, 0.075], [0.026, 0.085]], hue(c), [LACQUER, 0.6], 16); S.turn(2.62, 1.193, z, [[0.029, 0], [0.029, 0.016], [0.0001, 0.017]], STEELY, [STEEL, 0.8], 16) }
    S.box(2.62, 0.62, -0.32, 0.05, 0.14, 0.02, WHITE, [PRINT, 0], 0.002)
    // the fridge: its body, open at the front, and what is in it
    const F = WHITE, x1 = 0.6
    S.box(0.31, 0.03, -0.31, 0.56, 0.06, 0.56, hue('#55534f'), [PAINT], 0.004); for (const z of [-0.6, -0.02]) S.box(0.32, 0.815, z, 0.56, 1.51, 0.03, F, [LACQUER, 0.55], 0.008); S.box(0.32, 1.57, -0.31, 0.56, 0.03, 0.6, F, [LACQUER, 0.55], 0.008); S.box(0.32, 0.075, -0.31, 0.56, 0.03, 0.6, F, [LACQUER, 0.55], 0.008); S.box(0.32, 1.1, -0.31, 0.56, 0.05, 0.56, F, [LACQUER, 0.55], 0.004)
    { const g: [number, number, number] = [GLOW, ALWAYS, 0.26], a = 0.06, b = 0.6, y0 = 0.092, y1 = 1.074, z0 = -0.584, z1 = -0.036
      S.quad([a, y0, z1], [a, y0, z0], [a, y1, z0], [a, y1, z1], [1, 0, 0], F, ...g); S.quad([a, y0, z0], [b, y0, z0], [b, y1, z0], [a, y1, z0], [0, 0, 1], F, ...g); S.quad([b, y0, z1], [a, y0, z1], [a, y1, z1], [b, y1, z1], [0, 0, -1], F, ...g); S.quad([a, y0, z1], [b, y0, z1], [b, y0, z0], [a, y0, z0], [0, 1, 0], F, ...g); S.quad([a, y1, z0], [b, y1, z0], [b, y1, z1], [a, y1, z1], [0, -1, 0], F, ...g) }
    S.box(0.075, 1.0, -0.31, 0.02, 0.06, 0.12, hue('#eaf6ff'), [GLOW, ALWAYS, 1.6], 0.004)
    for (const y of [0.36, 0.62, 0.86]) S.box(0.32, y, -0.31, 0.46, 0.008, 0.55, hue('#cfe4ea'), [GLOW, ALWAYS, 0.2], 0.002)
    const inFridge = (x: number, y: number, z: number, r: number, h: number, c: string, neck = 0.4) => S.turn(x, y, z, [[0.0001, 0], [r, 0], [r, h * 0.66], [r * neck, h * 0.82], [r * neck, h], [0.0001, h]], hue(c), [GLOW, ALWAYS, 0.24], 14)
    for (const [z, c] of [[-0.5, '#e8892a'], [-0.42, '#d8b88a'], [-0.32, '#e8892a']] as [number, string][]) inFridge(0.42, 0.624, z, 0.032, 0.2, c)
    for (const [z, c] of [[-0.52, '#c9241e'], [-0.44, '#c9241e'], [-0.36, '#3a8a4a'], [-0.28, '#3a8a4a'], [-0.18, '#e9e4d8']] as [number, string][]) inFridge(0.44, 0.364, z, 0.031, 0.115, c, 0.9)
    inFridge(0.4, 0.094, -0.46, 0.05, 0.2, '#8fc04a', 0.9); inFridge(0.4, 0.094, -0.3, 0.06, 0.16, '#d83a2a', 0.8); inFridge(0.38, 0.864, -0.4, 0.07, 0.07, '#f0e6c8', 0.95); inFridge(0.4, 0.864, -0.18, 0.045, 0.12, '#f4f2ec', 0.8)
    // the freezer's door stays shut; the other one opens about the edge by the way in
    S.box(x1 + 0.025, 1.355, -0.31, 0.05, 0.44, 0.59, F, [LACQUER, 0.6], 0.016); S.box(x1 + 0.062, 1.17, -0.52, 0.024, 0.045, 0.14, hue('#d8d4c8'), [LACQUER, 0.6], 0.008)
    fridge.box(x1 + 0.025, 0.605, -0.31, 0.05, 1.03, 0.59, F, [LACQUER, 0.6], 0.016); fridge.box(x1 + 0.062, 1.07, -0.52, 0.024, 0.045, 0.14, hue('#d8d4c8'), [LACQUER, 0.6], 0.008)
    fridge.plain = true
    for (const y of [0.3, 0.62]) { fridge.box(x1 - 0.045, y, -0.31, 0.09, 0.012, 0.5, F, [GLOW, ALWAYS, 0.2], 0.002); fridge.box(x1 - 0.088, y + 0.04, -0.31, 0.006, 0.07, 0.5, hue('#cfe4ea'), [GLOW, ALWAYS, 0.17], 0.002); for (let i = 0; i < 4; i++) fridge.turn(x1 - 0.045, y + 0.006, -0.5 + i * 0.12, [[0.0001, 0], [0.032, 0], [0.032, 0.14], [0.013, 0.19], [0.013, 0.22], [0.0001, 0.22]], hue(['#5a2c14', '#e0a43a', '#5a2c14', '#e9e4d8'][i]), [GLOW, ALWAYS, 0.22], 12) }
  }

  // ---- the dining table, on the long wall under the big mirror
  {
    const x = 3.9, z = -1.05, w = 0.8, d = 1.2
    S.box(x, 0.735, z, w, 0.03, d, ESPRESSO, [WOOD, 2, 0.6], 0.004); S.box(x, 0.752, z, w - 0.16, 0.008, d - 0.12, BLACK, [GLASS, 0.45], 0.002)
    for (const a of [-1, 1]) { S.box(x, 0.69, z + a * (d / 2 - 0.03), w - 0.04, 0.06, 0.02, STEELY, [STEEL, 0.6]); S.box(x + a * (w / 2 - 0.03), 0.69, z, 0.02, 0.06, d - 0.04, STEELY, [STEEL, 0.6]); for (const b of [-1, 1]) S.box(x + a * (w / 2 - 0.03), 0.36, z + b * (d / 2 - 0.03), 0.034, 0.72, 0.034, STEELY, [STEEL, 0.7], 0.003) }
    for (const s of [-1, 1]) for (const zz of [-1.34, -0.76]) {
      S.box(x + s * 0.24, 0.758, zz, 0.27, 0.003, 0.4, GOLDY, [CLOTH, GOLD, 0.5], 0.001)
      S.turn(x + s * 0.24, 0.76, zz, [[0.0001, 0], [0.07, 0], [0.076, 0.003], [0.128, 0.016], [0.126, 0.018], [0.074, 0.006], [0.0001, 0.005]], hue('#f4f2ee'), [LACQUER, 0.85], 28)
      for (const [o, l] of [[0.165, 0.19], [0.18, 0.2], [-0.165, 0.18]]) S.box(x + s * 0.24, 0.762, zz + o, l, 0.003, 0.012, STEELY, [STEEL, 0.9], 0.001)
      // a folded napkin and a glass
      S.soft(x + s * 0.24, 0.776, zz, 0.08, 0.02, 0.12, 0.01, hue('#a8232c'), [CLOTH, PLAIN], 0.004, 0.3 * s, 0, 2)
      const gx = x + s * 0.1, gz = zz - 0.17; clear.turn(gx, 0.757, gz, [[0.033, 0], [0.03, 0.003], [0.004, 0.008], [0.004, 0.08], [0.02, 0.1], [0.036, 0.135], [0.034, 0.19]], hue('#dfe8ea'), [GLASS], 18)
      // chairs of pale leather on steel legs, pushed in
      const cx = x + s * 0.62, tint = zz < -1 ? hue('#d9c9a6') : hue('#c9b7a4')
      S.soft(cx, 0.44, zz, 0.43, 0.09, 0.43, 0.03, tint, [LEATHER], 0.012); S.soft(cx + s * 0.2, 0.7, zz, 0.055, 0.5, 0.42, 0.024, tint, [LEATHER], 0, 0, 0, 3, (p) => { p[0] += s * 0.05 * ((p[1] + 0.25) / 0.5) ** 2 })
      for (const a of [-1, 1]) for (const b of [-1, 1]) S.rod([cx + a * 0.185, 0.4, zz + b * 0.185], [cx + a * 0.2, 0, zz + b * 0.195], 0.013, STEELY, [STEEL, 0.7], 10, 0.01)
    }
    clear.turn(x, 0.757, z + 0.0, [[0.05, 0], [0.07, 0.03], [0.05, 0.1], [0.022, 0.15], [0.03, 0.2]], hue('#c9dcd8'), [GLASS], 22)
    S.pipe([[x, 0.77, z], [x + 0.01, 0.96, z + 0.01], [x + 0.05, 1.1, z + 0.02]], () => 0.003, hue('#5a7a34'), [PAINT], 5); S.pipe([[x, 0.77, z], [x - 0.02, 0.98, z - 0.01], [x - 0.05, 1.06, z - 0.04]], () => 0.003, hue('#5a7a34'), [PAINT], 5)
    for (const [a, b, c] of [[0.05, 1.11, 0.02], [-0.05, 1.07, -0.04]]) for (let i = 0; i < 6; i++) { const q = i * 1.05; S.sheet(2, 3, (u, v) => { const l = v * 0.05, k = Math.sin(v * Math.PI) * 0.02 * (u * 2 - 1); return [x + a + Math.cos(q) * l - Math.sin(q) * k, b + v * v * 0.02 + 0.01 * Math.abs(u * 2 - 1), z + c + Math.sin(q) * l + Math.cos(q) * k] }, hue('#e8dcea'), [LEAF, 0.6]) }
    // the mirror: bronze glass strips for a frame
    const mx = 3.9, my = 1.24, mw = 0.8, mh = 0.98, f = 0.1, bronze = hue('#6d5a4a')
    for (const s of [-1, 1]) { S.box(mx + s * (mw - f / 2), my, L[2] + 0.025, f, mh * 2, 0.05, bronze, [GLASS, 0.7], 0.012); S.box(mx, my + s * (mh - f / 2), L[2] + 0.025, (mw - f) * 2, f, 0.05, bronze, [GLASS, 0.7], 0.012) }
    for (const s of [-1, 1]) { S.box(mx + s * (mw - f - 0.004), my, L[2] + 0.03, 0.012, (mh - f) * 2, 0.05, STEELY, [STEEL, 0.8], 0.003); S.box(mx, my + s * (mh - f - 0.004), L[2] + 0.03, (mw - f) * 2, 0.012, 0.05, STEELY, [STEEL, 0.8], 0.003) }
    mirrors.push({ id: 'dining', at: [mx, my, L[2] + 0.036], n: [0, 0, 1], w: mw - f, h: mh - f, tint: [0.86, 0.85, 0.82] })
  }

  /** A split air conditioner high on a wall. */
  const cooler = (x: number, y: number, z: number, axis: 'x' | 'z', out: number, w = 0.84) => {
    const put = (a: number, b: number, c: number, p: number, q: number, r: number, col: Three, look: Look, e: number) => (axis === 'z' ? S.box(x + a, y + b, z + out * c, p, q, r, col, look, e) : S.box(x + out * c, y + b, z + a, r, q, p, col, look, e))
    put(0, 0, 0.1, w, 0.27, 0.19, WHITE, [LACQUER, 0.35], 0.03); put(0, 0.02, 0.198, w - 0.05, 0.19, 0.008, WHITE, [LACQUER, 0.45], 0.004)
    put(0, -0.105, 0.165, w - 0.08, 0.05, 0.05, hue('#5e6062'), [GRILLE], 0.004); put(0, -0.09, 0.198, w - 0.06, 0.012, 0.03, WHITE, [LACQUER, 0.4], 0.004); put(w * 0.38, -0.05, 0.203, 0.03, 0.008, 0.004, hue('#66ff9a', 0.6), [GLOW, ALWAYS, 0.8], 0.001)
  }
  cooler(4.62, 2.3, L[3], 'z', -1)

  /** A table lamp: a glass ball foot under a shade. */
  const lamp = (x: number, y: number, z: number, r: number, h: number, c: Three, pleats: number, foot: number, square = false, tall = 0) => {
    if (tall) { S.box(x, 0.012, z, 0.26, 0.024, 0.26, GOLDY, [STEEL, 0.7], 0.004); S.rod([x, 0.02, z], [x, tall, z], 0.016, ESPRESSO, [LACQUER, 0.4], 12); S.rod([x, tall, z], [x, y + h * 0.6, z], 0.008, GOLDY, [STEEL, 0.8], 10) }
    else { S.turn(x, y - foot, z, [[0.0001, 0], [0.06, 0], [0.06, 0.012], [0.02, 0.02], [0.03, 0.035], [0.058, 0.07], [0.062, 0.1], [0.04, 0.14], [0.02, 0.15], [0.036, 0.17], [0.036, 0.185], [0.012, 0.2], [0.012, foot + 0.05]], hue('#c9ccd0'), [STEEL, 1], 24) }
    if (square) { const q = r; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const px = x + a * q, pz = z + b * q, tx = -b * q, tz = a * q; S.quad([px - tx, y, pz - tz], [px + tx, y, pz + tz], [px + tx, y + h, pz + tz], [px - tx, y + h, pz - tz], [a, 0, b], c, SHADE, 0, LAMPS, y + h / 2) } }
    else S.turn(x, y, z, [[r, 0], [r * 0.9, h]], c, [SHADE, pleats, LAMPS, y + h / 2], 40)
    disc(x, y + 0.015, z, r * 0.9, hue('#ffe2b0'), [GLOW, LAMPS, 1.5], -1, S, 20); disc(x, y + h - 0.015, z, r * 0.82, hue('#ffe2b0'), [GLOW, LAMPS, 1.8], 1, S, 20)
    lights.push({ group: 1, power: 1, lamp: [x, y + h / 2, z], r })
  }
  /** A small dark table with a glass top. */
  const side = (x: number, z: number, w: number, d: number) => { S.box(x, 0.49, z, w, 0.03, d, RED, [WOOD, 0, 0.6], 0.004); S.box(x, 0.507, z, w - 0.05, 0.006, d - 0.05, BLACK, [GLASS, 0.5], 0.002); for (const a of [-1, 1]) { for (const b of [-1, 1]) S.box(x + a * (w / 2 - 0.02), 0.24, z + b * (d / 2 - 0.02), 0.022, 0.48, 0.022, STEELY, [STEEL, 0.7], 0.003); S.box(x + a * (w / 2 - 0.02), 0.02, z, 0.022, 0.022, d - 0.05, STEELY, [STEEL, 0.7], 0.003) } S.box(x, 0.44, z, w - 0.06, 0.07, d - 0.05, RED, [WOOD, 0, 0.5], 0.003) }

  // ---- the long sofa: a pale frame, a back in one piece, two mauve seats, cushions
  {
    const x0 = 5.6, x1 = 8.0, mid = (x0 + x1) / 2, z1 = -0.86
    S.soft(mid, 0.2, -1.26, x1 - x0, 0.17, 0.8, 0.025, TAUPE, [LEATHER], 0, 0, 0, 10); S.soft(mid, 0.6, -1.605, x1 - x0, 0.72, 0.13, 0.04, TAUPE, [LEATHER], 0, 0, 0, 10); S.pipe([[x0 + 0.02, 0.955, -1.56], [x1 - 0.02, 0.955, -1.56]], () => 0.006, hue('#8c7668'), [LEATHER], 6)
    for (const s of [0, 1]) { const w = (x1 - x0) / 2, x = x0 + w * (s + 0.5); S.soft(x, 0.365, -1.2, w - 0.008, 0.16, 0.7, 0.045, MAUVE, [CLOTH, PLAIN, 1], 0.012, 0, 0, 8); for (const y of [0.318, 0.412]) S.pipe([[x - w / 2 + 0.05, y, z1 - 0.0045], [x + w / 2 - 0.05, y, z1 - 0.0045]], () => 0.0045, hue('#7c5c6e'), [CLOTH], 6); for (const a of [-1, 1]) S.soft(x + a * (w / 4) , 0.65, -1.5, w / 2 - 0.012, 0.42, 0.11, 0.045, MAUVE, [CLOTH, PLAIN, 1], 0, 0, -0.12, 5) }
    for (const x of [x0 + 0.1, mid, x1 - 0.1]) for (const z of [-1.55, -0.95]) S.box(x, 0.06, z, 0.05, 0.12, 0.05, ESPRESSO, [WOOD, 1, 0.3], 0.004)
    for (const [x, t, l] of [[5.86, 0.35, -0.42], [7.3, -0.12, -0.36], [7.72, -0.4, -0.45]]) S.soft(x, 0.625, -1.32, 0.4, 0.38, 0.13, 0.05, hue('#ece4e2'), [CLOTH, STREAKS, 1], 0, t, l, 5, (p) => { const k = 1 - Math.min(1, Math.hypot(p[0], p[1]) / 0.26); p[2] *= 1 + 0.75 * k; const c = Math.abs(p[0] * p[1]) / 0.038; p[0] *= 1 + 0.05 * c; p[1] *= 1 + 0.05 * c })
    side(5.34, -1.46, 0.42, 0.42); side(8.26, -1.46, 0.42, 0.42)
    lamp(5.34, 0.79, -1.5, 0.15, 0.24, PURPLE, 26, 0.28); lamp(8.26, 0.79, -1.5, 0.15, 0.24, PURPLE, 26, 0.28)
    S.box(5.42, 0.535, -1.32, 0.17, 0.05, 0.12, hue('#2b2c30'), [LACQUER, 0.4], 0.01); S.soft(5.42, 0.575, -1.32, 0.05, 0.035, 0.2, 0.014, hue('#2b2c30'), [LACQUER, 0.4], 0, 0, 0, 2) // a telephone
    // the silver waves on the wall over it: two ribbons that cross, with copper knots
    const wave = (a: number, b: number, y: number, amp: number, ph: number, n: number) => S.pipe(Array.from({ length: 49 }, (_, i) => { const k = i / 48; return [a + (b - a) * k, y + amp * Math.sin(ph + k * n) * (0.55 + 0.45 * Math.sin(k * 3.1)), -1.655 + 0.012 * Math.sin(k * 9 + ph)] as Three }), (k) => 0.003 + 0.02 * Math.sin(Math.PI * Math.min(1, k * 1.02)) ** 0.7, hue('#c9cbce'), [STEEL, 0.3], 10)
    wave(6.05, 7.5, 1.62, 0.085, 0.4, 7.4); wave(6.3, 7.65, 1.60, 0.07, 3.3, 7.0); wave(6.75, 7.4, 1.67, 0.05, 1.2, 5.2)
    for (const [x, y] of [[6.2, 1.67], [6.93, 1.60], [7.52, 1.57]]) S.turn(x, y, -1.635, [[0.0001, -0.03], [0.021, -0.022], [0.03, 0], [0.021, 0.022], [0.0001, 0.03]], hue('#a8622c'), [STEEL, 0.8], 14)
  }
  // ---- the rug, the coffee table, the armchair
  {
    S.box(7.2, 0.007, -0.16, 2.3, 0.014, 1.36, hue('#6d7079'), [RUG], 0.005)
    const x = 7.22, z = -0.14
    S.box(x, 0.4, z, 1.0, 0.035, 0.52, RED, [WOOD, 0, 0.6], 0.005); S.box(x, 0.419, z, 0.9, 0.006, 0.42, BLACK, [GLASS, 0.5], 0.002); S.box(x, 0.16, z, 0.9, 0.018, 0.42, ESPRESSO, [WOOD, 0, 0.5], 0.003); for (const a of [-1, 1]) for (const b of [-1, 1]) S.box(x + a * 0.46, 0.2, z + b * 0.22, 0.045, 0.37, 0.045, RED, [WOOD, 1, 0.5], 0.004)
    // a tray with cups on it
    S.box(x - 0.2, 0.43, z + 0.02, 0.36, 0.014, 0.28, ESPRESSO, [WOOD, 0, 0.5], 0.003); for (const s of [-1, 1]) { S.box(x - 0.2 + s * 0.175, 0.45, z + 0.02, 0.012, 0.05, 0.28, ESPRESSO, [WOOD, 2, 0.5], 0.003); S.box(x - 0.2, 0.45, z + 0.02 + s * 0.134, 0.34, 0.05, 0.012, ESPRESSO, [WOOD, 0, 0.5], 0.003) }
    for (const [a, b] of [[-0.09, -0.06], [0.08, -0.05], [-0.07, 0.08], [0.09, 0.075]]) S.turn(x - 0.2 + a, 0.438, z + 0.02 + b, [[0.0001, 0], [0.02, 0], [0.036, 0.03], [0.04, 0.052], [0.037, 0.052], [0.03, 0.03], [0.0001, 0.02]], hue('#f1eee8'), [LACQUER, 0.8], 20)
    S.turn(x + 0.08, 0.422, z - 0.02, [[0.0001, 0], [0.045, 0], [0.066, 0.04], [0.06, 0.08], [0.024, 0.1], [0.022, 0.13], [0.03, 0.14], [0.0001, 0.142]], hue('#f1eee8'), [LACQUER, 0.8], 24)
    for (const [a, r] of [[0.26, 0.034], [0.36, 0.028]]) { S.turn(x + a, 0.422, z + 0.03, [[0.0001, 0], [r, 0], [r * 1.25, 0.07], [r * 1.1, 0.07]], hue('#d8d3c8'), [LACQUER, 0.6], 18); for (let i = 0; i < 7; i++) { const q = i * 0.9; S.sheet(2, 4, (u, v) => { const l = v * 0.075, k = Math.sin(v * Math.PI) * 0.016 * (u * 2 - 1); return [x + a + Math.cos(q) * l - Math.sin(q) * k, 0.485 + v * 0.07 - v * v * 0.045 + 0.006 * Math.abs(u * 2 - 1), z + 0.03 + Math.sin(q) * l + Math.cos(q) * k] }, hue('#4f8a3c'), [LEAF]) } }
    // the armchair, turned to the room
    const ax = 8.95, az = -0.74, t = -2.2, c = Math.cos(t), s = Math.sin(t), at = (a: number, b: number): [number, number] => [ax + a * c + b * s, az - a * s + b * c], tan = hue('#b0937f')
    { const [px, pz] = at(0, 0.03); S.soft(px, 0.36, pz, 0.5, 0.17, 0.52, 0.045, tan, [LEATHER], 0.014, t, 0, 5) }
    { const [px, pz] = at(0, -0.29); S.soft(px, 0.46, pz, 0.72, 0.62, 0.12, 0.05, tan, [LEATHER], 0, t, 0, 5) }
    for (const o of [-1, 1]) { const [px, pz] = at(o * 0.305, 0.02); S.soft(px, 0.37, pz, 0.115, 0.44, 0.62, 0.05, tan, [LEATHER], 0, t, 0, 5) }
    { const [px, pz] = at(0, 0); S.soft(px, 0.2, pz, 0.66, 0.16, 0.62, 0.03, tan, [LEATHER], 0, t, 0, 3) }
    for (const a of [-1, 1]) for (const b of [-1, 1]) { const [px, pz] = at(a * 0.28, b * 0.26); S.rod([px, 0, pz], [px, 0.13, pz], 0.016, ESPRESSO, [WOOD, 1, 0.4], 8, 0.022) }
  }
  // ---- under the harbour window: the sill, and the television on its long low cupboard
  {
    S.box((hx0 + hx1) / 2, 0.635, 1.92, hx1 - hx0, 0.05, 0.46, hue('#d9d2c6'), [STONE], 0.006); wall('z', L[3] + 0.002, hx0, hx1, 0, 0.62, -1)
    S.box(7.85, 0.6, 1.47, 2.46, 0.045, 0.45, hue('#a69c92'), [WOOD, 0, 0.3], 0.004); S.box(7.85, 0.09, 1.49, 2.46, 0.04, 0.41, hue('#6a4f45'), [WOOD, 0, 0.4], 0.003); S.quad([9.08, 0.1, 1.68], [6.62, 0.1, 1.68], [6.62, 0.58, 1.68], [9.08, 0.58, 1.68], [0, 0, -1], hue('#4a3a34'), WOOD, 0, 0.2)
    for (const x of [6.63, 7.45, 8.25, 9.07]) S.box(x, 0.335, 1.48, 0.028, 0.5, 0.42, hue('#6a4f45'), [WOOD, 1, 0.4], 0.003); S.box(7.85, 0.34, 1.5, 2.4, 0.02, 0.36, hue('#6a4f45'), [WOOD, 0, 0.4], 0.003); for (const x of [6.7, 7.85, 9.0]) S.box(x, 0.035, 1.48, 0.05, 0.07, 0.34, ESPRESSO, [WOOD, 1, 0.3], 0.003)
    S.box(7.03, 0.22, 1.275, 0.76, 0.2, 0.016, hue('#8a7d74'), [WOOD, 0, 0.4], 0.003); S.box(7.85, 0.225, 1.3, 0.34, 0.06, 0.26, BLACK, [LACQUER, 0.5], 0.005); S.box(7.78, 0.23, 1.168, 0.05, 0.008, 0.003, hue('#59f0a8', 0.5), [GLOW, ALWAYS, 0.8], 0.001)
    for (const [i, c] of ['#c8b8a0', '#5e6c78', '#a4523c', '#dcd4c4'].entries()) S.box(8.5 + i * 0.045, 0.21, 1.44, 0.036, 0.19 + (i % 2) * 0.025, 0.2, hue(c), [PAINT], 0.003)
    // the television, 80 cm across: the picture itself is a mesh of its own in flat.ts
    S.box(7.75, 0.9, 1.45, 0.76, 0.45, 0.03, BLACK, [LACQUER, 0.5], 0.006); S.box(7.75, 0.655, 1.45, 0.05, 0.08, 0.02, BLACK, [LACQUER, 0.4], 0.003); S.box(7.75, 0.628, 1.45, 0.34, 0.012, 0.17, BLACK, [LACQUER, 0.6], 0.004)
    lights.push({ group: 3, power: 1, at: [7.75, 0.905, 1.43], u: [0.36, 0, 0], v: [0, 0.2, 0], n: [0, 0, -1] })
    // a red glass vase, a carved stone, a bowl, a little plant on the sill
    S.turn(6.98, 0.66, 1.80, [[0.0001, 0], [0.05, 0], [0.05, 0.012], [0.018, 0.04], [0.022, 0.09], [0.06, 0.16], [0.085, 0.3], [0.08, 0.3], [0.05, 0.16], [0.0001, 0.12]], hue('#6a1418'), [LACQUER, 1], 26); S.turn(7.16, 0.66, 1.83, [[0.0001, 0], [0.034, 0], [0.036, 0.16], [0.03, 0.19], [0.0001, 0.2]], hue('#8b7566'), [CLOTH, PLAIN], 12)
    S.turn(8.55, 0.623, 1.42, [[0.0001, 0], [0.05, 0], [0.12, 0.05], [0.115, 0.052], [0.05, 0.012], [0.0001, 0.01]], hue('#e2d6b8'), [LACQUER, 0.5], 26); for (const [a, b, c] of [[-0.03, 0.01, '#e6cf9a'], [0.04, 0.02, '#e9dcb4'], [0.0, -0.04, '#caa05a']] as [number, number, string][]) S.turn(8.55 + a, 0.665, 1.42 + b, [[0.0001, -0.03], [0.024, -0.02], [0.033, 0], [0.024, 0.022], [0.0001, 0.03]], hue(c), [LACQUER, 0.3], 14)
    lamp(6.1, 1.24, 1.49, 0.15, 0.27, hue('#e6cfa4'), 0, 0, true, 1.2)
    // the plant in its basket: leaves with deep cuts, each on a bent stalk
    const bx = 9.33, bz = 1.22; S.turn(bx, 0, bz, [[0.0001, 0.0], [0.1, 0], [0.135, 0.1], [0.14, 0.2], [0.125, 0.27], [0.115, 0.27], [0.12, 0.23], [0.0001, 0.225]], hue('#a5824e'), [CLOTH, GOLD, 2], 26)
    for (let i = 0; i < 13; i++) {
      const a = 2.0 + i * 2.4, r = 0.13 + 0.2 * ((i * 0.37) % 1), h = 0.5 + 0.42 * ((i * 0.618) % 1), len = 0.24 + 0.09 * ((i * 0.29) % 1), tx = Math.min(9.5, bx + Math.cos(a) * r), tz = Math.min(1.6, bz + Math.sin(a) * r)
      S.pipe([[bx + Math.cos(a) * 0.03, 0.22, bz + Math.sin(a) * 0.03], [bx + Math.cos(a) * r * 0.45, 0.22 + (h - 0.22) * 0.65, bz + Math.sin(a) * r * 0.45], [tx, h, tz]], () => 0.0055, hue('#4c7d34'), [PAINT], 6)
      const dx = Math.cos(a) * (tx > 9.45 ? -0.4 : 1), dz = Math.sin(a) * (tz > 1.5 ? -0.4 : 1)
      const o = S.v, N_ = 22, tilt = 0.35 + 0.5 * ((i * 0.77) % 1), tint = hue(['#3c6b3c', '#4a7a42', '#335c36'][i % 3])
      // from the stalk round the edge of the leaf and back: a heart, cut in seven times
      const pt = (f: number, cutIn: number): [Three, Three] => { const th = f * Math.PI * 2, heart = 0.55 + 0.42 * (1 - Math.cos(th)) * 0.5, rr = len * heart * cutIn * 0.62, u = -Math.cos(th) * rr + len * 0.36, v = Math.sin(th) * rr * 1.05, drop = u * tilt + (u * u + v * v) * 1.1, side_ = Math.abs(v) * 0.22; return [[tx + dx * u - dz * v, h - drop + side_, tz + dz * u + dx * v], [dx * tilt * 0.6, 1, dz * tilt * 0.6]] }
      const mid = [tx + dx * len * 0.34, h - len * 0.34 * tilt - 0.01, tz + dz * len * 0.34] as Three; S.put(mid, [dx * tilt * 0.6, 1, dz * tilt * 0.6], tint, [LEAF, 0.5])
      for (let j = 0; j <= N_; j++) { const f = j / N_, deep = j % 3 === 2 && j > 3 && j < 19 ? 0.52 : 1, [p, n] = pt(f, deep), l = Math.hypot(...n); S.put(p, n.map((q) => q / l) as Three, tint, [LEAF, deep < 1 ? 0.7 : 1]); if (j) S.i.push(o, o + j, o + j + 1) }
    }
  }

  // ---- windows: white frames, a grey blind rolled up at the top. The panes are in `panes`
  const panes: { x: 'x' | 'z'; at: number; a: number; b: number; y0: number; y1: number; out: number }[] = []
  const window_ = (axis: 'x' | 'z', at: number, a: number, b: number, y0: number, y1: number, bars: number[], blind = true) => {
    const bar = (u: number, w: number, y: number, h: number, d = 0.05) => (axis === 'z' ? S.box(u, y, at - 0.03, w, h, d, FRAME, [LACQUER, 0.4], 0.006) : S.box(at - 0.03, y, u, d, h, w, FRAME, [LACQUER, 0.4], 0.006))
    const mid = (a + b) / 2, y = (y0 + y1) / 2; for (const u of [y0 + 0.022, y1 - 0.022]) bar(mid, b - a, u, 0.044); for (const u of [a + 0.022, b - 0.022]) bar(u, 0.044, y, y1 - y0); for (const u of bars) bar(u, 0.07, y, y1 - y0, 0.06)
    if (axis === 'z') S.quad([b, y0, at + 0.02], [a, y0, at + 0.02], [a, y0, at - 0.05], [b, y0, at - 0.05], [0, 1, 0], FRAME); if (blind) { if (axis === 'z') S.box(mid, y1 - 0.045, at - 0.1, b - a - 0.03, 0.07, 0.07, hue('#5b5d60'), [CLOTH, PLAIN], 0.02); else S.box(at - 0.1, y1 - 0.045, mid, 0.07, 0.07, b - a - 0.03, hue('#5b5d60'), [CLOTH, PLAIN], 0.02) }
    panes.push({ x: axis, at, a, b, y0, y1, out: 1 })
    lights.push(axis === 'z' ? { group: 2, power: (b - a) * (y1 - y0), at: [mid, y, at - 0.07], u: [(b - a) / 2, 0, 0], v: [0, (y1 - y0) / 2, 0], n: [0, 0, -1] } : { group: 2, power: (b - a) * (y1 - y0), at: [at - 0.07, y, mid], u: [0, 0, (b - a) / 2], v: [0, (y1 - y0) / 2, 0], n: [-1, 0, 0] })
  }
  window_('z', hz, hx0 + 0.02, hx1 - 0.02, 0.66, 2.12, []); window_('x', cx1, cz0, cz1, 0.78, 2.14, [cz0 + 0.62, cz1 - 0.62])

  // ---- the corridor
  ground(C[0], C[1], C[2], C[3]); ceiling(C[0], C[1], C[2], C[3], LOW)
  wall('x', C[0], C[2], C[3], 0, LOW, 1, CREAM, [[2.2, 3.06, 0, 2.06]]); wall('x', C[1], C[2], C[3], 0, LOW, -1, CREAM, [[2.2, 3.06, 0, 2.06]]); wall('z', C[3], C[0], C[1], 0, LOW, -1, CREAM, [[1.24, 2.1, 0, 2.06]])
  casing('x', 1.05, 1.15, 2.2, 3.06, 2.06); casing('x', 2.2, 2.3, 2.2, 3.06, 2.06); casing('z', 3.6, 3.7, 1.24, 2.1, 2.06)
  for (const [x, o] of [[C[0], 1], [C[1], -1]]) for (const [a, b] of [[C[2], 2.15], [3.11, C[3]]]) skirt('x', x, a, b, o)
  /** An inner door, standing open: from its hinge along x or z. */
  const leaf = (x: number, z: number, axis: 'x' | 'z', dir: number) => {
    const w = 0.82, cx = axis === 'x' ? x + dir * w / 2 : x, cz = axis === 'z' ? z + dir * w / 2 : z
    if (axis === 'x') S.box(cx, 1.02, cz, w, 2.02, 0.04, OAK, [WOOD, 0, 0.35], 0.003); else S.box(cx, 1.02, cz, 0.04, 2.02, w, OAK, [WOOD, 2, 0.35], 0.003)
    for (const s of [-1, 1]) { const hx = axis === 'x' ? x + dir * (w - 0.07) : x + s * 0.024, hz_ = axis === 'z' ? z + dir * (w - 0.07) : z + s * 0.024; S.turn(hx, 1.0, hz_, [[0.0001, -0.024], [0.022, -0.02], [0.026, 0], [0.022, 0.02], [0.0001, 0.024]], STEELY, [STEEL, 0.7], 12); const o = 0.045 * s; if (axis === 'x') S.pipe([[hx, 1.0, z + s * 0.02], [hx, 1.0, z + o + s * 0.015], [hx - dir * 0.11, 1.0, z + o + s * 0.018]], () => 0.009, STEELY, [STEEL, 0.8], 8); else S.pipe([[x + s * 0.02, 1.0, hz_], [x + o + s * 0.015, 1.0, hz_], [x + o + s * 0.018, 1.0, hz_ - dir * 0.11]], () => 0.009, STEELY, [STEEL, 0.8], 8) }
  }
  leaf(1.21, 3.71, 'z', 1); S.box(2.25, 1.02, 3.01, 0.036, 2.02, 0.1, OAK, [WOOD, 2, 0.35], 0.003) // the small bedroom has a sliding one, let into the wall

  // ---- the bathroom: dark tiles, mirror all round above them, a bath with a shower
  {
    const T = hue('#4a424c'), top = 2.3, half = 1.0
    ground(B[0], B[1], B[2], B[3], 1); ground(1.05, 1.15, 2.2, 3.06, 1); ceiling(B[0], B[1], B[2], B[3], top, [PANEL])
    wall('z', B[2], B[0], B[1], 0, half, 1, T, [], [TILE, 0.075]); wall('x', B[0], B[2], 2.9, 0, half, 1, T, [], [TILE, 0.075]); wall('x', B[0], 2.9, B[3], 0, top, 1, hue('#b9ab98'), [], [TILE, 0.3]); wall('z', B[3], B[0], B[1], 0, top, -1, hue('#b9ab98'), [], [TILE, 0.3]); wall('x', B[1], B[2], B[3], 0, top, -1, hue('#b9ab98'), [[2.2, 3.06, 0, 2.06]], [TILE, 0.3])
    wall('z', B[2], B[0], B[1], half, top, 1, CREAM); S.quad([B[0], half, 2.9], [B[0], half, B[2]], [B[0], top, B[2]], [B[0], top, 2.9], [1, 0, 0], hue('#b4b0a8'), GLASS, 1); S.box(B[0] + 0.02, half, 2.35, 0.05, 0.02, 1.1, STEELY, [STEEL, 0.6], 0.004); S.box(0.1, half, B[2] + 0.02, 1.9, 0.02, 0.05, STEELY, [STEEL, 0.6], 0.004)
    mirrors.push({ id: 'bath', at: [0.1, (half + top) / 2, B[2] + 0.004], n: [0, 0, 1], w: 0.95, h: (top - half) / 2 - 0.01, tint: [0.88, 0.9, 0.9] })
    // the basin on a dark shelf, a tap, soap, towels under it
    S.box(0.42, 0.62, 1.99, 1.25, 0.05, 0.38, ESPRESSO, [WOOD, 0, 0.6], 0.004); S.box(0.42, 0.52, 2.16, 1.25, 0.15, 0.02, ESPRESSO, [WOOD, 0, 0.5], 0.004); S.box(0.42, 0.28, 1.98, 1.2, 0.03, 0.34, ESPRESSO, [WOOD, 0, 0.5], 0.004); for (const x of [-0.18, 1.02]) S.box(x, 0.31, 1.98, 0.03, 0.62, 0.34, ESPRESSO, [WOOD, 1, 0.5], 0.004)
    for (const [x, z, w, d] of [[0.42, 1.835, 0.5, 0.03], [0.42, 2.155, 0.5, 0.03], [0.185, 1.995, 0.03, 0.34], [0.655, 1.995, 0.03, 0.34]]) S.soft(x, 0.71, z, w, 0.13, d, 0.012, WHITE, [LACQUER, 0.9], 0, 0, 0, 2); S.quad([0.19, 0.67, 2.15], [0.65, 0.67, 2.15], [0.65, 0.67, 1.84], [0.19, 0.67, 1.84], [0, 1, 0], WHITE, LACQUER, 0.9); disc(0.42, 0.672, 1.99, 0.02, STEELY, [STEEL, 0.8])
    S.pipe([[0.42, 0.64, 1.83], [0.42, 0.88, 1.84], [0.42, 0.91, 1.87], [0.42, 0.9, 1.96]], () => 0.013, STEELY, [STEEL, 1], 10); S.turn(0.8, 0.645, 1.93, [[0.0001, 0], [0.03, 0], [0.03, 0.12], [0.01, 0.135], [0.01, 0.16], [0.0001, 0.162]], hue('#cfe0d0'), [LACQUER, 0.8], 16); S.turn(-0.02, 0.645, 1.93, [[0.0001, 0], [0.035, 0], [0.05, 0.05], [0.03, 0.12], [0.006, 0.18], [0.0001, 0.185]], hue('#b02a18'), [LACQUER, 0.9], 18)
    for (let i = 0; i < 3; i++) S.soft(0.1 + i * 0.33, 0.345, 1.98, 0.28, 0.1, 0.26, 0.045, hue(['#efe9dd', '#d8cbb8', '#efe9dd'][i]), [CLOTH, PLAIN, 2], 0, 0, 0, 2)
    // the toilet
    S.soft(-0.75, 0.62, 2.44, 0.18, 0.38, 0.38, 0.03, WHITE, [LACQUER, 0.85], 0, 0, 0, 3); S.turn(-0.46, 0, 2.44, [[0.0001, 0], [0.12, 0], [0.115, 0.1], [0.15, 0.27], [0.19, 0.36], [0.195, 0.385], [0.19, 0.4]], WHITE, [LACQUER, 0.85], 28); S.turn(-0.46, 0.4, 2.44, [[0.19, 0], [0.2, 0.008], [0.198, 0.025], [0.17, 0.032], [0.0001, 0.034]], WHITE, [LACQUER, 0.8], 28); S.box(-0.62, 0.2, 2.44, 0.2, 0.4, 0.22, WHITE, [LACQUER, 0.85], 0.02); disc(-0.75, 0.813, 2.44, 0.022, STEELY, [STEEL, 0.9])
    // the bath: a rim, a hollow, tiles in front
    wall('z', 2.9, B[0], B[1], 0, 0.5, -1, T, [], [TILE, 0.075]); const rim = WHITE; for (const [x, z, w, d] of [[0.1, 2.94, 1.9, 0.08], [0.1, 3.56, 1.9, 0.08], [-0.79, 3.25, 0.12, 0.7], [0.99, 3.25, 0.12, 0.7]]) S.box(x, 0.52, z, w, 0.045, d, rim, [LACQUER, 0.85], 0.012)
    S.quad([-0.66, 0.14, 3.44], [0.86, 0.14, 3.44], [0.86, 0.14, 3.06], [-0.66, 0.14, 3.06], [0, 1, 0], rim, LACQUER, 0.85)
    S.quad([-0.66, 0.14, 3.06], [0.86, 0.14, 3.06], [0.93, 0.51, 2.98], [-0.73, 0.51, 2.98], [0, 0.2, 0.98], rim, LACQUER, 0.85); S.quad([0.86, 0.14, 3.44], [-0.66, 0.14, 3.44], [-0.73, 0.51, 3.52], [0.93, 0.51, 3.52], [0, 0.2, -0.98], rim, LACQUER, 0.85); S.quad([-0.66, 0.14, 3.44], [-0.66, 0.14, 3.06], [-0.73, 0.51, 2.98], [-0.73, 0.51, 3.52], [0.98, 0.2, 0], rim, LACQUER, 0.85); S.quad([0.86, 0.14, 3.06], [0.86, 0.14, 3.44], [0.93, 0.51, 3.52], [0.93, 0.51, 2.98], [-0.98, 0.2, 0], rim, LACQUER, 0.85)
    S.rod([-0.84, 0.8, 3.25], [-0.76, 0.8, 3.25], 0.03, STEELY, [STEEL, 1], 12); S.pipe([[-0.8, 0.8, 3.33], [-0.74, 0.79, 3.33], [-0.7, 0.74, 3.33]], () => 0.012, STEELY, [STEEL, 1], 8); S.rod([-0.81, 1.05, 3.25], [-0.81, 1.95, 3.25], 0.009, STEELY, [STEEL, 1], 8); S.pipe([[-0.81, 1.85, 3.25], [-0.74, 1.9, 3.25], [-0.68, 1.88, 3.25]], () => 0.011, STEELY, [STEEL, 1], 8); S.turn(-0.67, 1.85, 3.25, [[0.05, 0], [0.045, 0.02], [0.012, 0.035]], STEELY, [STEEL, 1], 18)
    S.rod([-0.85, 2.05, 2.93], [1.05, 2.05, 2.93], 0.011, STEELY, [STEEL, 0.9], 8); S.sheet(44, 6, (u, v) => [-0.80 + u * 0.36, 2.04 - v * 1.72, 2.93 + 0.028 * Math.sin(u * 48) * (0.6 + 0.5 * v)], hue('#f0eee8'), [CLOTH, PLAIN, 3])
    for (const x of [0.12, 0.72]) { S.rod([x, top, 2.02], [x, 1.86, 2.02], 0.004, BLACK, [PAINT], 6); S.turn(x, 1.74, 2.02, [[0.05, 0], [0.045, 0.04], [0.018, 0.12]], hue('#6a4a34'), [STEEL, 0.6], 18); disc(x, 1.752, 2.02, 0.043, hue('#ffe2b0'), [GLOW, COVE, 5], -1); lights.push({ group: 0, power: 0.35, at: [x, 1.735, 2.02], u: [0.03, 0, 0], v: [0, 0, 0.03], n: [0, -1, 0] }) }
  }

  // ---- the small bedroom: a bed along one wall, a desk under the window
  {
    ground(M[0], M[1], M[2], M[3]); ground(2.2, 2.3, 2.2, 3.06); ceiling(M[0], 4.4, M[2], M[3], TALL)
    wall('z', M[2], M[0], M[1], 0, TALL, 1); wall('z', M[3], M[0], M[1], 0, TALL, -1); wall('x', M[0], M[2], M[3], 0, TALL, 1, CREAM, [[2.2, 3.06, 0, 2.06]]); const [bx0, bx1, bz0, bz1] = BAYS.small
    wall('x', M[1], M[2], M[3], 0, TALL, -1, CREAM, [[bz0, bz1, 0.78, 2.14]])
    S.quad([bx0, 0.78, bz1], [bx1, 0.78, bz1], [bx1, 0.78, bz0], [bx0, 0.78, bz0], [0, 1, 0], WHITE, STONE); S.quad([bx0, 2.14, bz0], [bx1, 2.14, bz0], [bx1, 2.14, bz1], [bx0, 2.14, bz1], [0, -1, 0], CEIL); S.quad([bx1, 0.78, bz1], [bx0, 0.78, bz1], [bx0, 2.14, bz1], [bx1, 2.14, bz1], [0, 0, -1], CREAM); S.quad([bx0, 0.78, bz0], [bx1, 0.78, bz0], [bx1, 2.14, bz0], [bx0, 2.14, bz0], [0, 0, 1], CREAM)
    window_('x', bx1, bz0, bz1, 0.78, 2.14, [2.9], false)
    S.quad([4.4, 2.26, M[2]], [M[1], 2.26, M[2]], [M[1], 2.26, M[3]], [4.4, 2.26, M[3]], [0, -1, 0], CEIL); wall('x', 4.4, M[2], M[3], 2.26, TALL, -1, CEIL, [[2.0, 3.4, 2.36, 2.48]]); S.quad([4.4, 2.36, 3.4], [4.54, 2.36, 3.4], [4.54, 2.36, 2.0], [4.4, 2.36, 2.0], [0, 1, 0], AMBER); S.quad([4.54, 2.36, 2.0], [4.54, 2.36, 3.4], [4.54, 2.48, 3.4], [4.54, 2.48, 2.0], [-1, 0, 0], AMBER); S.quad([4.4, 2.48, 2.0], [4.54, 2.48, 2.0], [4.54, 2.48, 3.4], [4.4, 2.48, 3.4], [0, -1, 0], AMBER)
    S.quad([4.4, 2.36, 2.0], [4.54, 2.36, 2.0], [4.54, 2.48, 2.0], [4.4, 2.48, 2.0], [0, 0, 1], AMBER); S.quad([4.54, 2.36, 3.4], [4.4, 2.36, 3.4], [4.4, 2.48, 3.4], [4.54, 2.48, 3.4], [0, 0, -1], AMBER)
    S.box(4.5, 2.372, 2.7, 0.03, 0.02, 1.36, hue('#ffc568'), [GLOW, COVE, 6], 0.004); lights.push({ group: 0, power: 0.9, at: [4.49, 2.386, 2.7], u: [0, 0, 0.68], v: [0.015, 0, 0], n: [-0.6, 0.8, 0] })
    S.box(3.82, 0.17, 2.22, 2.04, 0.34, 0.82, OAK, [WOOD, 0, 0.3], 0.005); S.soft(3.82, 0.44, 2.22, 2.0, 0.2, 0.8, 0.05, hue('#f1ece2'), [CLOTH, SPRIGS, 1], 0.012, 0, 0, 10); S.soft(3.68, 0.505, 2.26, 1.72, 0.13, 0.9, 0.05, hue('#f1ece2'), [CLOTH, SPRIGS, 1], 0.014, 0, 0, 12, (p) => { if (p[2] > 0.385) p[1] -= (p[2] - 0.385) * 4; p[1] += 0.006 * Math.sin(p[0] * 9 + p[2] * 5) })
    S.soft(3.3, 0.72, 1.93, 0.4, 0.38, 0.12, 0.05, hue('#f0e6e2'), [CLOTH, FLOWERS, 3], 0, 0.1, -0.3, 4, (p) => { const k = 1 - Math.min(1, Math.hypot(p[0], p[1]) / 0.26); p[2] *= 1 + 0.75 * k }); S.soft(4.3, 0.7, 2.0, 0.4, 0.38, 0.12, 0.05, hue('#e9d9b4'), [CLOTH, SPRIGS, 2], 0, -0.5, -0.4, 4, (p) => { const k = 1 - Math.min(1, Math.hypot(p[0], p[1]) / 0.26); p[2] *= 1 + 0.75 * k })
    S.box(2.53, 1.1, 1.95, 0.46, 2.2, 0.3, WHITE, [LACQUER, 0.3], 0.004); S.box(2.53, 1.12, 2.105, 0.4, 2.06, 0.012, hue('#8f8478'), [GLASS, 0.85], 0.004)
    S.box(4.62, 0.735, 3.11, 0.46, 0.03, 0.96, ESPRESSO, [WOOD, 2, 0.6], 0.004); S.box(4.62, 0.67, 3.11, 0.42, 0.1, 0.92, ESPRESSO, [WOOD, 2, 0.4], 0.004); for (const z of [2.66, 3.56]) S.box(4.62, 0.33, z, 0.4, 0.66, 0.03, ESPRESSO, [WOOD, 1, 0.4], 0.004)
    lamp(4.66, 1.0, 3.38, 0.13, 0.22, hue('#c9ae74'), 22, 0.25); for (const [i, c] of ['#d8cdb8', '#a8bcc0', '#c86a5a'].entries()) S.box(4.6 + i * 0.006, 0.757 + i * 0.012, 2.95 + i * 0.01, 0.2, 0.012, 0.27, hue(c), [PRINT, 0], 0.001)
    S.soft(4.14, 0.44, 3.2, 0.4, 0.08, 0.4, 0.03, hue('#c9b7a4'), [LEATHER], 0.01); S.soft(3.95, 0.7, 3.2, 0.05, 0.46, 0.4, 0.022, hue('#c9b7a4'), [LEATHER], 0, 0, 0, 3); for (const a of [-1, 1]) for (const b of [-1, 1]) S.rod([4.14 + a * 0.17, 0.4, 3.2 + b * 0.17], [4.14 + a * 0.185, 0, 3.2 + b * 0.18], 0.012, STEELY, [STEEL, 0.7], 8)
    skirt('z', M[3], M[0], M[1], -1); cooler(3.4, 2.34, M[2], 'z', 1, 0.76)
  }

  // ---- the main bedroom: the bed, a wall of sliding mirrors, a desk in the bay
  {
    ground(N[0], N[1], N[2], N[3]); ground(1.24, 2.1, 3.6, 3.7); ceiling(N[0], 4.4, N[2], N[3], TALL); ceiling(4.4, N[1], N[2], 4.1, TALL); ceiling(4.4, N[1], 6.1, N[3], TALL)
    const [bx0, bx1, bz0, bz1] = BAYS.main
    wall('z', N[2], N[0], N[1], 0, TALL, 1, CREAM, [[1.24, 2.1, 0, 2.06]]); wall('z', N[3], N[0], N[1], 0, TALL, -1); wall('x', N[0], N[2], N[3], 0, TALL, 1); wall('x', N[1], N[2], N[3], 0, TALL, -1, CREAM, [[bz0, bz1, 0, 2.14]])
    wall('z', bz0, bx0, bx1, 0, 2.14, 1); wall('z', bz1, bx0, bx1, 0, 2.14, -1); ceiling(bx0, bx1, bz0, bz1, 2.14); wall('x', bx1, bz0, bz1, 0, 0.8, -1); ground(bx0, bx1, bz0, bz1)
    window_('x', bx1, bz0, bz1, 0.8, 2.14, [bz0 + 0.55], false)
    // over the window: a soffit with light in it
    S.quad([4.4, 2.26, 4.1], [N[1], 2.26, 4.1], [N[1], 2.26, 6.1], [4.4, 2.26, 6.1], [0, -1, 0], CEIL); wall('x', 4.4, 4.1, 6.1, 2.26, TALL, -1, CEIL, [[4.35, 5.85, 2.36, 2.48]]); for (const [z, o] of [[4.1, -1], [6.1, 1]]) { const p: Three[] = [[4.4, 2.26, z], [N[1], 2.26, z], [N[1], TALL, z], [4.4, TALL, z]]; if (o < 0) p.reverse(); S.quad(p[0], p[1], p[2], p[3], [0, 0, o], CEIL) }
    S.quad([4.4, 2.36, 5.85], [4.54, 2.36, 5.85], [4.54, 2.36, 4.35], [4.4, 2.36, 4.35], [0, 1, 0], AMBER); S.quad([4.54, 2.36, 4.35], [4.54, 2.36, 5.85], [4.54, 2.48, 5.85], [4.54, 2.48, 4.35], [-1, 0, 0], AMBER); S.quad([4.4, 2.48, 4.35], [4.54, 2.48, 4.35], [4.54, 2.48, 5.85], [4.4, 2.48, 5.85], [0, -1, 0], AMBER)
    S.quad([4.4, 2.36, 4.35], [4.54, 2.36, 4.35], [4.54, 2.48, 4.35], [4.4, 2.48, 4.35], [0, 0, 1], AMBER); S.quad([4.54, 2.36, 5.85], [4.4, 2.36, 5.85], [4.4, 2.48, 5.85], [4.54, 2.48, 5.85], [0, 0, -1], AMBER)
    S.box(4.5, 2.372, 5.1, 0.03, 0.02, 1.46, hue('#ffc568'), [GLOW, COVE, 6], 0.004); lights.push({ group: 0, power: 0.95, at: [4.49, 2.386, 5.1], u: [0, 0, 0.73], v: [0.015, 0, 0], n: [-0.6, 0.8, 0] })
    // the wardrobe: two sliding doors of dark glass, light on top of it
    S.box(1.24, 1.13, 5.575, 0.58, 2.26, 2.05, hue('#8f8478'), [PAINT], 0.004, 'x-z+'); for (const [z, y, h, w] of [[4.57, 1.13, 2.26, 0.04], [6.58, 1.13, 2.26, 0.04], [5.575, 2.24, 0.04, 2.05], [5.575, 0.03, 0.06, 2.05], [5.575, 1.13, 2.26, 0.05]]) S.box(1.55, y, z, 0.05, h, w, STEELY, [STEEL, 0.6], 0.004)
    S.quad([1.542, 0.06, 6.56], [1.542, 0.06, 5.6], [1.542, 2.22, 5.6], [1.542, 2.22, 6.56], [1, 0, 0], hue('#4a4048'), GLASS, 0.8); mirrors.push({ id: 'robe', at: [1.544, 1.14, 5.075], n: [1, 0, 0], w: 0.48, h: 1.08, tint: [0.62, 0.58, 0.56] })
    S.box(1.2, 2.275, 5.6, 0.04, 0.02, 1.8, hue('#ffc568'), [GLOW, COVE, 6], 0.004); lights.push({ group: 0, power: 0.9, at: [1.2, 2.288, 5.6], u: [0, 0, 0.9], v: [0.02, 0, 0], n: [0, 1, 0] })
    // the bed
    const x = 2.88, w = 1.44; S.box(x, 0.16, 5.6, w - 0.04, 0.2, 1.94, ESPRESSO, [WOOD, 0, 0.3], 0.006); S.soft(x, 0.36, 5.59, w, 0.22, 1.96, 0.05, hue('#f4efe8'), [CLOTH, PLAIN, 1], 0, 0, 0, 6)
    S.soft(x, 0.455, 5.36, w + 0.15, 0.15, 1.64, 0.06, hue('#f6f1ea'), [CLOTH, FLOWERS, 1], 0.02, 0, 0, 14, (p) => { const a = Math.max(0, Math.abs(p[0]) - 0.732), b = Math.max(0, -0.757 - p[2]); p[1] -= Math.max(a, b) * 3.6; if (a > 0) p[0] += Math.sign(p[0]) * 0.012 * Math.sin(p[2] * 17); if (b > 0) p[2] += 0.012 * Math.sin(p[0] * 15); p[1] += 0.007 * Math.sin(p[0] * 7 + p[2] * 4) * Math.sin(p[2] * 6) })
    S.soft(x, 0.68, 6.545, w + 0.06, 0.7, 0.09, 0.03, PURPLE, [LEATHER, 1], 0, 0, 0, 8)
    for (const s of [-1, 1]) { const plump = (p: Three) => { const k = 1 - Math.min(1, Math.hypot(p[0] / 1.3, p[1]) / 0.26); p[2] *= 1 + 0.7 * k }; S.soft(x + s * 0.36, 0.63, 6.36, 0.62, 0.4, 0.13, 0.06, hue('#f6f1ea'), [CLOTH, FLOWERS, 2], 0, 0, -0.35, 5, plump); S.soft(x + s * 0.34, 0.64, 6.2, 0.4, 0.38, 0.12, 0.05, hue('#a9a49c'), [CLOTH, SILVER, 1], 0, -0.15 * s, -0.42, 5, plump); S.soft(x + s * 0.31, 0.58, 6.0, 0.52, 0.24, 0.11, 0.05, hue('#9c7434'), [CLOTH, GOLD, 1], 0, 0.06 * s, -0.55, 5, plump) }
    side(1.85, 6.39, 0.42, 0.38); lamp(1.85, 0.78, 6.4, 0.14, 0.2, hue('#8f7d62'), 24, 0.26); lamp(3.9, 1.3, 6.41, 0.15, 0.26, hue('#ecdcb4'), 0, 0, true, 1.26)
    for (const y of [1.36, 1.56, 1.76]) S.box(1.85, y, 6.585, 0.17, 0.17, 0.025, hue('#93b8ae'), [CLOTH, SILVER, 2], 0.004)
    // the desk: black glass on a shelf in the bay, a chair, a small tree of iron
    S.box(4.95, 0.74, 5.1, 0.7, 0.03, 1.58, BLACK, [GLASS, 0.5], 0.004); S.box(4.97, 0.675, 5.1, 0.6, 0.1, 1.56, hue('#d9d0c2'), [WOOD, 2, 0.4], 0.004)
    S.soft(4.36, 0.44, 5.15, 0.42, 0.09, 0.42, 0.03, hue('#c9b060'), [LEATHER], 0.012, 0.25); S.soft(4.165, 0.7, 5.1, 0.055, 0.5, 0.42, 0.024, hue('#c9b060'), [LEATHER], 0, 0.25, 0, 3); for (const a of [-1, 1]) for (const b of [-1, 1]) S.rod([4.36 + a * 0.17, 0.4, 5.15 + b * 0.18], [4.36 + a * 0.185, 0, 5.15 + b * 0.19], 0.013, ESPRESSO, [WOOD, 1, 0.4], 8)
    const twig = (p: Three, a: number, l: number, r: number, n: number) => { const q: Three = [p[0] + 0.02 * Math.sin(a * 3), p[1] + Math.cos(a) * l, p[2] + Math.sin(a) * l]; S.rod(p, q, r, BLACK, [LACQUER, 0.4], 7, r * 0.72); if (n) for (const s of [-0.62, 0.55]) twig(q, a + s, l * 0.76, r * 0.72, n - 1); else S.turn(q[0], q[1], q[2], [[0.0001, -0.014], [0.014, 0], [0.0001, 0.014]], BLACK, [LACQUER, 0.5], 8) }; S.turn(5.06, 0.755, 5.02, [[0.0001, 0.014], [0.05, 0.01], [0.055, 0]].reverse() as [number, number][], BLACK, [LACQUER, 0.4]); twig([5.06, 0.76, 5.02], 0.05, 0.13, 0.013, 3)
    S.box(5.04, 0.763, 4.6, 0.2, 0.016, 0.28, hue('#a83a24'), [LACQUER, 0.4], 0.002); S.box(5.03, 0.778, 4.61, 0.18, 0.014, 0.25, hue('#e4ddd0'), [PRINT, 0], 0.002)
    skirt('z', N[3], 1.6, N[1], -1); skirt('z', N[2], 2.16, N[1], 1); skirt('x', N[1], N[2], bz0, -1); skirt('x', N[1], bz1, N[3], -1); cooler(4.4, 2.43, 5.1, 'x', -1, 0.8)
  }
  // the inside of a slot of light is brightest at the bottom, where the strip lies
  for (let k = 0; k < S.c.length; k += 3) if (S.c[k] === AMBER[0] && S.c[k + 1] === AMBER[1] && S.c[k + 2] === AMBER[2]) { const up = Math.min(1, Math.max(0, (S.p[k + 1] - 2.33) / 0.15)); S.c[k + 1] *= 1.06 - 0.2 * up; S.c[k + 2] *= 1.5 - 1.0 * up }
  return { still: S, floor, door, fridge, clear, lights, mirrors, panes }
}
export type Furnished = ReturnType<typeof furnish>

/** Find room for every chart on the sheet of light: rows of them, the tallest first. Says how high the sheet has to be. */
export function lay(shapes: Shape[]) {
  const all = shapes.flatMap((s) => s.charts); let x = 0, y = 0, row = 0
  for (const c of [...all].map((q, i) => ({ q, i })).sort((a, b) => b.q.h - a.q.h || b.q.w - a.q.w || a.i - b.i)) {
    const q = c.q; if (x + q.w + 2 > SHEET) { x = 0; y += row; row = 0 }
    q.x = x + 1; q.y = y + 1; x += q.w + 2; row = Math.max(row, q.h + 2)
  }
  return { w: SHEET, h: y + row }
}
/** Where each corner finds its light: a place on the sheet (0 to 1), or the number of its own dot, below nought. */
export function lit(shapes: Shape[], h: number) {
  let dots = 0; const all: { shape: Shape; at: Float32Array }[] = []
  for (const s of shapes) {
    const at = new Float32Array(s.v * 2), done = new Uint8Array(s.v)
    for (const c of s.charts) for (const [j, [u, v]] of [[0, 0], [1, 0], [1, 1], [0, 1]].entries()) { at[(c.v + j) * 2] = (c.x + 0.5 + u * (c.w - 1)) / SHEET; at[(c.v + j) * 2 + 1] = (c.y + 0.5 + v * (c.h - 1)) / h; done[c.v + j] = 1 }
    for (const [a, b] of s.same) { at[a * 2] = at[b * 2]; at[a * 2 + 1] = at[b * 2 + 1]; done[a] = 1 }
    for (let i = 0; i < s.v; i++) if (!done[i]) at[i * 2] = -1 - dots++
    all.push({ shape: s, at })
  }
  return { all, dots }
}
