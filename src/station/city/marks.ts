import { crossing, lanes, onward, type Ways } from './big/plan.ts'

/** What is painted on the roads, anywhere on the map: worked out from the road map (big/plan.ts) and the kerbs under it, so nothing has to be fetched
 * and it always fits the lanes the cars keep to and the places where people cross. Every mark is a straight piece: a bar, or a word or an arrow from one
 * sheet of them. No three.js here, so it can be tested. */

/** Numbers per mark: x, z, height or `GROUND`, the way it points, half its length and half its width in metres, what it is, and one more for chance. */
export const EACH = 8, GROUND = -99
export const WHITE = 0, YELLOW = 1, FIRST = 10
/** The sheet of words and arrows, in dots, and how many metres long and wide each is on the road. Its top points the way the mark does. */
export const SHEET = { w: 1024, h: 512 } as const
export const GLYPHS = {
  A: [0, 0, 64, 256, 5, 1.25], L: [64, 0, 64, 256, 5, 1.25], R: [128, 0, 64, 256, 5, 1.25], AL: [192, 0, 64, 256, 5, 1.25], AR: [256, 0, 64, 256, 5, 1.25], LR: [320, 0, 64, 256, 5, 1.25],
  give: [384, 0, 64, 256, 3.6, 1.2], stop: [512, 0, 160, 512, 9.5, 2.5], lane: [672, 0, 160, 512, 9.5, 2.3], right: [832, 0, 192, 160, 1.05, 1.3], left: [832, 160, 192, 160, 1.05, 1.3],
} as const
export type Glyph = keyof typeof GLYPHS
const ORDER = Object.keys(GLYPHS) as Glyph[]

/** the ground the paint lies on */
export interface Bed { has(x: number, z: number): boolean; kerb(x: number, z: number): number; bridge(x: number, z: number): number; /** the road of a ramp here, no more than a man's height over the ground, or -99 */ ramp?(x: number, z: number): number }

interface At { x: number; z: number; dx: number; dz: number }
/** a place `s` metres along a road and `u` to the left of its middle, and the way it goes there */
export function along(w: Ways, road: number, s: number, u = 0): At {
  const r = w.roads[road], a = Math.min(r.long, Math.max(0, s)); let i = 1; while (i < r.s.length - 1 && r.s[i] < a) i++
  const l = r.s[i] - r.s[i - 1] || 1, k = (a - r.s[i - 1]) / l, o = i * 3, dx = (r.p[o] - r.p[o - 3]) / l, dz = (r.p[o + 2] - r.p[o - 1]) / l
  return { x: r.p[o - 3] + dx * l * k + dz * u, z: r.p[o - 1] + dz * l * k - dx * u, dx, dz }
}

export class Painter {
  private w: Ways; private g: Bed; private o: number[] = []; private up = GROUND
  constructor(w: Ways, g: Bed) { this.w = w; this.g = g }

  /** one straight mark; not where there is no road under it */
  private bar(x: number, z: number, dx: number, dz: number, long: number, wide: number, what: number, edge = 0.12) {
    if (long < 0.05 || !this.g.has(x, z)) return
    let up = this.up
    if (up !== GROUND) { const y = this.g.bridge(x, z); if (y < -90) return; up = y }
    else if ((up = this.g.ramp?.(x, z) ?? -99) < -90) { up = GROUND; for (const k of [-1, 0, 1]) if (this.g.kerb(x + dx * long * 0.5 * k, z + dz * long * 0.5 * k) < edge) return }
    this.o.push(x, z, up, Math.atan2(dz, dx), long / 2, wide / 2, what, (Math.abs(x * 7.13 + z * 3.71)) % 1)
  }
  private glyph(g: Glyph, x: number, z: number, dx: number, dz: number, edge = 0.4) { const [, , , , long, wide] = GLYPHS[g]; this.bar(x, z, dx, dz, long, wide, FIRST + ORDER.indexOf(g), edge) }
  /** along a road, `u` to the left of its middle: in pieces of `on` metres with `off` between them, or in one line */
  private line(road: number, u: number, from: number, to: number, on: number, off: number, wide: number, what = WHITE) {
    const solid = off === 0, step = solid ? 2 : on + off
    for (let s = from; s < to - 0.3; s += step) { const long = Math.min(solid ? 2 : on, to - s), a = along(this.w, road, s, u), b = along(this.w, road, s + long, u), x = b.x - a.x, z = b.z - a.z, l = Math.hypot(x, z) || 1; this.bar((a.x + b.x) / 2, (a.z + b.z) / 2, x / l, z / l, l + (solid ? 0.12 : 0), wide, what, 0.5) }
  }
  /** how far the road reaches to one side of its middle there: 1 is left */
  reach(road: number, s: number, side: 1 | -1) {
    const r = this.w.roads[road], most = r.way ? r.half + 0.9 : r.half * 1.35 + 1.2; let u = Math.min(1, r.half * 0.4)
    for (; u <= most; u += 0.25) { const p = along(this.w, road, s, u * side); if (this.g.kerb(p.x, p.z) < 0.15) return u - 0.12 }
    return r.half - 0.1
  }

  /** Everything on one road: lanes, lines to stop at, ways over it, arrows, places for buses. */
  road(road: number): number[] {
    const w = this.w, r = w.roads[road]; this.o = []; if (r.half < 1.3) return this.o
    this.up = r.bridge ? 0 : GROUND
    const ends = [r.a, r.b].map((node, k) => { const many = w.at[node].length > 2, c = many || w.lit[node] ? crossing(w, road, node) : null, lit = w.lit[node] && !!c; return { node, many, c, lit, back: r.bridge ? (many ? 9 : 0) : lit ? c!.stop : many ? Math.min(r.open[k] + 1.2, r.long / 2) : 0 } })
    const from = ends[0].back, to = r.long - ends[1].back, n = lanes(r.half, r.way), ways = r.way === 0 ? [1, -1] : [r.way === 1 ? 1 : -1]
    // between lanes that go the same way: two metres of line and four of none, and the other way round before a light
    for (const d of ways) for (let i = 1; i < n.length; i++) {
      const u = ((n[i] + n[i - 1]) / 2) * d, bus = r.bus && i === 1 && r.way !== 0, near = ends[d > 0 ? 1 : 0].lit ? Math.min(24, (to - from) / 2) : 0
      if (bus) { this.line(road, u, from, to, 2, 0, 0.25); continue }
      const a = d > 0 ? from : from + near, b = d > 0 ? to - near : to; this.line(road, u, a, b, 2, 4, 0.1); if (near) this.line(road, u, d > 0 ? b : from, d > 0 ? to : a, 4, 2, 0.1)
    }
    // the middle, where they come from both sides: two lines where nobody may cross it
    if (!r.way && to - from > 4) { if (r.half > 5) for (const u of [-0.13, 0.13]) this.line(road, u, from, to, 2, 0, 0.1); else if (r.half > 2.7) this.line(road, 0, from, to, 4, 2, 0.1) }
    if (r.bridge) { for (const u of [r.half - 0.25, 0.25 - r.half]) this.line(road, u, from, to, 2, 0, 0.15); return this.o }
    ends.forEach((e, k) => {
      const enters = r.way === 0 || (r.way === 1) === (k === 1), s = (d: number) => (k ? r.long - d : d), out = k ? 1 : -1 // out: along the road towards the crossing
      if (e.lit) this.over(road, s(e.c!.at), e.c!.wide)
      if (!enters) return
      const left = (d: number) => (r.way ? [-this.reach(road, s(d), -out as 1 | -1), this.reach(road, s(d), out as 1 | -1)] : [0.1, this.reach(road, s(d), out as 1 | -1)])
      const across = (d: number, thick: number, dash = 0) => { const [a, b] = left(d), p = along(w, road, s(d)), lx = p.dz * out, lz = -p.dx * out, all = b - a, m = dash ? Math.max(1, Math.round(all / (dash * 1.5))) : Math.max(1, Math.round(all / 2.5)), one = all / m; for (let i = 0; i < m; i++) { const u = a + (i + 0.5) * one; this.bar(p.x + lx * u, p.z + lz * u, lx, lz, dash ? one * 0.64 : one + 0.04, thick, WHITE, 0.05) } }
      if (e.lit) { across(e.c!.stop, 0.3); this.arrows(road, k, e.c!.stop) }
      else if (e.many && this.gives(road, e.node)) { const d = r.open[k] + 0.5; if (d < r.long * 0.45) { across(d, 0.2, 0.6); across(d + 0.38, 0.2, 0.6); if (r.half > 2.4 && r.long > d + 14) { const [a, b] = left(d + 5), p = along(w, road, s(d + 5), ((a + b) / 2) * out); this.glyph('give', p.x, p.z, p.dx * out, p.dz * out) } } }
    })
    // which way a street goes, where it begins and there is no light to say so
    if (r.way && r.long > 60) { const k = r.way === 1 ? 0 : 1, d = r.way === 1 ? 1 : -1, s = ends[k].back + 16; if (ends[k].many) for (const u of n) { const p = along(w, road, k ? r.long - s : s, u * d); this.glyph('A', p.x, p.z, p.dx * d, p.dz * d) } if (r.bus) for (let q = s + 14; q < r.long - 40; q += 90) { const p = along(w, road, k ? r.long - q : q, n[0] * d); this.glyph('lane', p.x, p.z, p.dx * d, p.dz * d) } }
    for (const b of w.bays) if (b.road === road) this.bay(road, b.s, b.forth ? 1 : -1, Math.min(3, b.many), ends.map((e) => (e.lit ? e.c!.stop + 1 : e.back)) as [number, number])
    return this.o
  }
  /** Does whoever comes out of this road wait for the others there? If it ends there, or is much the smaller one. */
  private gives(road: number, node: number) {
    const w = this.w, out = (k: number) => { const q = w.roads[k], p = along(w, k, q.a === node ? Math.min(q.long, q.open[0] + 6) : Math.max(0, q.long - q.open[1] - 6)), m = q.a === node ? 1 : -1; return [p.dx * m, p.dz * m] }, [x, z] = out(road), rest = w.at[node].filter((k) => k !== road)
    if (w.roads[road].bridge || rest.some((k) => w.roads[k].bridge)) return false
    const go = rest.map(out), half = (i: number) => w.roads[rest[i]].half, on = go.some(([u, v]) => u * x + v * z < -0.75)
    // or a wider one goes straight on across it
    return !on || go.some(([u, v], i) => go.some(([p, q], j) => u * p + v * q < -0.75 && Math.min(half(i), half(j)) > w.roads[road].half + 1))
  }
  /** Where people walk over: yellow bars the way the cars go, between two rows of studs, and at the kerb which way to look. */
  private over(road: number, s: number, wide: number) {
    const a = this.reach(road, s, 1), b = -this.reach(road, s, -1), p = along(this.w, road, s), lx = p.dz, lz = -p.dx, r = this.w.roads[road], look = a - b > 5.4 ? 1.35 : 0
    for (let u = b + look + 0.3; u < a - look; u += 0.92) this.bar(p.x + lx * u, p.z + lz * u, p.dx, p.dz, wide, 0.3, YELLOW)
    for (const e of [-1, 1]) for (let u = b + 0.25; u < a; u += 0.5) this.bar(p.x + lx * u + (p.dx * e * (wide + 0.5)) / 2, p.z + lz * u + (p.dz * e * (wide + 0.5)) / 2, lx, lz, 0.12, 0.12, WHITE, 0)
    if (look) for (const [u, face] of [[a - 0.72, -1], [b + 0.72, 1]] as const) this.glyph(r.way === 0 || (r.way === 1) === (face < 0) ? 'right' : 'left', p.x + lx * u, p.z + lz * u, lx * face, lz * face, 0.02)
  }
  private arrows(road: number, k: number, stop: number) {
    const w = this.w, r = w.roads[road], f = k ? 1 : -1, room = r.long - stop - (w.at[k ? r.a : r.b].length > 2 ? r.open[k ? 0 : 1] : 0); if (room < 16) return
    const h = along(w, road, k ? r.long - stop : stop), turns = new Set<string>()
    for (const q of onward(w, road, !!k)) { const t = w.roads[q.road], m = along(w, q.road, q.forth ? t.open[0] + 5 : t.long - t.open[1] - 5), g = q.forth ? 1 : -1, x = m.dx * g, z = m.dz * g, side = (h.dx * z - h.dz * x) * f, on = (h.dx * x + h.dz * z) * f; if (on < -0.75) continue; turns.add(side > 0.5 ? 'R' : side < -0.5 ? 'L' : 'A') }
    const n = [...lanes(r.half, r.way)].sort((a, b) => b - a), m = n.length, has = (t: string) => turns.has(t)
    n.forEach((u, i) => {
      let t = ''; const first = i === 0, last = i === m - 1
      if (has('A')) t = `${'A'}${first && has('L') ? 'L' : ''}${last && has('R') ? 'R' : ''}`; else if (has('L') && has('R')) t = m === 1 ? 'LR' : i < m / 2 ? 'L' : 'R'; else t = has('L') ? 'L' : has('R') ? 'R' : ''
      if (t === 'ALR' || !(t in GLYPHS) || (m === 1 && t === 'A')) return
      for (const d of [8, 32]) if (d + 4 < room) { const p = along(w, road, k ? r.long - stop - d : stop + d, u * f); this.glyph(t as Glyph, p.x, p.z, p.dx * f, p.dz * f) }
    })
  }
  /** A box by the kerb where buses stop, with the words in it for whoever drives up to it. */
  private bay(road: number, s: number, f: number, many: number, ends: [number, number]) {
    const r = this.w.roads[road], long = 12.5 * many, mid = Math.min(r.long - ends[1] - long / 2 - 1, Math.max(ends[0] + long / 2 + 1, s - f * (long / 2 - 2))); if (r.long - ends[0] - ends[1] < long + 3) return
    let u = 1; while (u < r.half + 5) { const p = along(this.w, road, mid, u * f); if (this.g.kerb(p.x, p.z) < 0.3) break; u += 0.25 }
    if (u > r.half + 4.9 || u < 3.2) return
    const c = u - 1.75, side = (d: number) => { const at = (c + d) * f; this.line(road, at, mid - long / 2, mid + long / 2, 1, 1, 0.1) }; side(-1.45); side(1.45)
    for (const e of [-1, 1]) { const p = along(this.w, road, mid + (e * long) / 2, c * f); this.bar(p.x, p.z, p.dz, -p.dx, 2.9, 0.1, WHITE, 0.02) }
    for (let i = 0; i < many; i++) { const p = along(this.w, road, mid + (i - (many - 1) / 2) * 12.5, c * f); this.glyph('stop', p.x, p.z, p.dx * f, p.dz * f, 0.3) }
  }
  /** The yellow box on a crossing with lights where a wide road goes through: nobody stops in it. */
  box(node: number): number[] {
    const w = this.w; this.o = []; this.up = GROUND; const all = w.at[node]; if (!w.lit[node] || all.length < 3 || all.some((k) => w.roads[k].bridge)) return this.o
    // seen from the middle: the way each road leaves, and where it begins
    const arms = all.map((k) => { const q = w.roads[k], a = q.a === node, p = along(w, k, a ? Math.min(q.long, q.open[0] + 2) : Math.max(0, q.long - q.open[1] - 2)), m = a ? 1 : -1; return { x: p.x, z: p.z, dx: p.dx * m, dz: p.dz * m, half: q.half } }), lead = arms.reduce((a, b) => (b.half > a.half ? b : a)); if (lead.half < 3.3) return this.o
    const c = along(w, all[0], w.roads[all[0]].a === node ? 0 : w.roads[all[0]].long), { dx, dz } = lead; let l0 = 1e9, l1 = -1e9, half = 0
    for (const a of arms) { const on = a.dx * dx + a.dz * dz; if (Math.abs(on) > 0.8) { const u = (a.x - c.x) * dz - (a.z - c.z) * dx; l0 = Math.min(l0, u - a.half); l1 = Math.max(l1, u + a.half) } else if (Math.abs(on) < 0.55) { const s = (a.x - c.x) * dx + (a.z - c.z) * dz; half = Math.max(half, Math.abs(s) + a.half) } }
    if (half < 2.4 || l1 - l0 < 5) return this.o; half = Math.min(half, 11); l0 = Math.max(l0, -14) + 0.35; l1 = Math.min(l1, 14) - 0.35
    const wide = l1 - l0, mid = (l0 + l1) / 2, put = (s0: number, u0: number, s1: number, u1: number, thick: number) => { const L = Math.hypot(s1 - s0, u1 - u0), m = Math.max(1, Math.round(L / 1.2)), ds = (s1 - s0) / L, du = (u1 - u0) / L, x = dx * ds + dz * du, z = dz * ds - dx * du; for (let i = 0; i < m; i++) { const t = ((i + 0.5) * L) / m, s = s0 + ds * t, u = mid + u0 + du * t; this.bar(c.x + dx * s + dz * u, c.z + dz * s - dx * u, x, z, L / m + 0.06, thick, YELLOW, 0.25) } }
    const h = half, v = wide / 2; for (const e of [-1, 1]) { put(-h, e * v, h, e * v, 0.2); put(e * h, -v, e * h, v, 0.2) }
    for (const g of [1, -1]) for (let q = -(h + v) + 1.2; q < h + v; q += 2.4) { // s = g u + q, cut off at the edges
      const lo = Math.max(-v, g > 0 ? -h - q : q - h), hi = Math.min(v, g > 0 ? h - q : q + h); if (hi - lo > 0.4) put(g * lo + q, lo, g * hi + q, hi, 0.13) }
    return this.o
  }
}
