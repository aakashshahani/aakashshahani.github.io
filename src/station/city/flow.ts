import { crossing, lanes, onward, type Ways } from './big/plan.ts'

/** Traffic on the whole network of roads, round whoever looks. No three.js here, so it can be tested. A vehicle is on one lane of one road, or on the bend
 * from a road to the next; at a crossing one road at a time has right of way, and nobody drives into what is ahead. */

export interface Make { long: number; v: number; acc: number; big?: boolean }
export interface Rider {
  id: number; make: number; road: number; forth: boolean; lane: number; s: number; v: number; brake: number
  /** what comes next, chosen well before the crossing, so that it can signal */ next: { road: number; forth: boolean; lane: number } | null; sign: number
  /** on the way over a crossing: how far, and how long that way is */ bend: number; over: number; /** how far round it is after each eighth */ way: number[]
  x: number; y: number; z: number; dx: number; dy: number; dz: number
  /** how long it has stood still */ still: number
}
/** Somebody or something in the road that is no vehicle of ours. */
export interface Block { x: number; z: number; r: number }
/** how much room drivers leave round somebody who walks over the road */
export const BERTH = 1.8

const CYCLE = 34
type Spot = { x: number; y: number; z: number; dx: number; dy: number; dz: number }

export class Flow {
  riders: Rider[] = []
  private w: Ways; private makes: Make[]; private ids = 0; private time = 0; private rnd: () => number
  /** the middle of each road, and the roads by squares of a hundred metres */
  private grid = new Map<number, number[]>()
  private count: number[]
  /** the way in to each crossing, sorted into two groups that take turns; nothing where there are no lights */
  private lit = new Map<number, Map<number, 0 | 1>>()
  constructor(w: Ways, makes: Make[], rnd: () => number = Math.random) {
    this.w = w; this.makes = makes; this.rnd = rnd; this.count = w.roads.map((r) => lanes(r.half, r.way).length)
    w.roads.forEach((r, i) => { const seen = new Set<number>(); for (let k = 0; k < r.p.length; k += 3) seen.add(this.key(r.p[k], r.p[k + 2])); for (const q of seen) { const l = this.grid.get(q); if (l) l.push(i); else this.grid.set(q, [i]) } })
    w.at.forEach((all, node) => {
      const comes = all.filter((k) => this.enters(k, node)); if (!w.lit[node] || !comes.length) return
      // those that run nearly in line with the widest go together, all others when it is their turn
      const lead = comes.reduce((a, b) => (w.roads[b].half > w.roads[a].half ? b : a)), [ax, az] = this.leaves(lead, node), g = new Map<number, 0 | 1>()
      for (const k of comes) { const [x, z] = this.leaves(k, node); g.set(k, Math.abs(ax * x + az * z) > 0.75 ? 0 : 1) }
      this.lit.set(node, g)
    })
  }
  private key(x: number, z: number) { return (Math.floor(x / 100) + 500) * 1000 + Math.floor(z / 100) + 500 }
  private enters(road: number, node: number) { const r = this.w.roads[road]; return r.way === 0 || (r.way === 1 ? r.b === node : r.a === node) }
  /** which way a road goes from a crossing */
  private leaves(road: number, node: number): [number, number] {
    const p = this.w.roads[road].p, n = p.length, from = this.w.roads[road].a === node ? 0 : n - 3, to = from ? Math.max(0, n - 9) : Math.min(n - 3, 6), x = p[to] - p[from], z = p[to + 2] - p[from + 2], l = Math.hypot(x, z) || 1
    return [x / l, z / l]
  }
  /** Roads within reach. */
  around(x: number, z: number, reach: number) {
    const o = new Set<number>(); for (let i = Math.floor((x - reach) / 100); i <= Math.floor((x + reach) / 100); i++) for (let j = Math.floor((z - reach) / 100); j <= Math.floor((z + reach) / 100); j++) for (const r of this.grid.get((i + 500) * 1000 + j + 500) ?? []) o.add(r)
    return [...o]
  }
  /** may those who come along this road drive on over the crossing now? */
  green(road: number, node: number) { const g = this.lit.get(node)?.get(road); if (g === undefined) return true; const t = (this.time + ((node * 7) % CYCLE)) % CYCLE; return g === 0 ? t < CYCLE * 0.55 : t > CYCLE * 0.62 && t < CYCLE * 0.94 }
  /** may one walk over this road at that end of it now, from `a` to `b`? Its own traffic has to have a red light for as long as it takes, or be nowhere near,
   * nobody may stand in the way, and nobody be coming close from any side. */
  walk(road: number, node: number, a: readonly [number, number], b: readonly [number, number]) {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, secs = l / 1.9 + 1, ux = (b[0] - a[0]) / l, uz = (b[1] - a[1]) / l
    if (this.riders.some((c) => { const x = c.x - a[0], z = c.z - a[1]; if (Math.abs(x) > 60 || Math.abs(z) > 60) return false
      // where it is now, and where it will be in two seconds
      for (const t of [0, 1, 2]) { const u = x + c.dx * c.v * t, v = z + c.dz * c.v * t, on = Math.max(0, Math.min(l, u * ux + v * uz)); if (Math.hypot(u - ux * on, v - uz * on) < this.makes[c.make].long / 2 + (t ? 1 : 0.6)) return true } return false })) return false
    const g = this.lit.get(node)?.get(road)
    if (g !== undefined) for (let t = 0; t <= secs; t += 1) { const k = (this.time + t + ((node * 7) % CYCLE)) % CYCLE; if (g === 0 ? k < CYCLE * 0.55 : k > CYCLE * 0.62 && k < CYCLE * 0.94) return false }
    const reach = g === undefined ? 45 : 16, r = this.w.roads[road]
    return !this.riders.some((c) => { if (c.road === road) { const to = this.end(c) === node ? r.long - c.s : c.s; return c.over ? true : to < reach && (c.v > 0.4 || to < 3) } return c.next?.road === road && this.end(c) === node && (c.over > 0 || (this.w.roads[c.road].long - c.s < 32 && c.v > 0.4)) })
  }
  /** Somebody on the way over the road, heading along ux, uz: is a vehicle on the next step, or about to be? Then they wait for it. */
  wary(x: number, z: number, ux: number, uz: number) {
    return this.riders.some((c) => { const m = this.makes[c.make].long / 2, u = x - c.x, v = z - c.z; if (Math.abs(u) > 16 || Math.abs(v) > 16) return false
      const on = (e: number) => { const p = u + ux * e, q = v + uz * e, by = Math.abs(p * c.dz - q * c.dx), a = p * c.dx + q * c.dz; return by < 1.35 && a > -m - 0.4 && a < m + 0.4 + c.v * 0.9 }
      return !on(0) && (on(0.6) || on(1.2)) })
  }
  end(r: { road: number; forth: boolean }) { const q = this.w.roads[r.road]; return r.forth ? q.b : q.a }
  /** A place on a lane, `s` metres along the way they go there. Keeping left. */
  spot(road: number, forth: boolean, lane: number, s: number): Spot {
    const r = this.w.roads[road], a = Math.min(r.long, Math.max(0, forth ? s : r.long - s)); let lo = 1, hi = r.s.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (r.s[m] < a) lo = m + 1; else hi = m }
    const q = lo * 3, k = (a - r.s[lo - 1]) / (r.s[lo] - r.s[lo - 1] || 1), f = forth ? 1 : -1, side = lanes(r.half, r.way)[Math.min(lane, this.count[road] - 1)]
    // to the side of the line, turning evenly from one corner to the next, or it would jump there
    const [ux, uz] = this.square(road, lo - 1), [vx, vz] = this.square(road, lo), sx = (ux + (vx - ux) * k) * f, sz = (uz + (vz - uz) * k) * f, dx = -sz, dz = sx, m = Math.hypot(dx, dz) || 1
    return { x: r.p[q - 3] + (r.p[q] - r.p[q - 3]) * k + sx * side, y: r.p[q - 2] + (r.p[q + 1] - r.p[q - 2]) * k, z: r.p[q - 1] + (r.p[q + 2] - r.p[q - 1]) * k + sz * side, dx: dx / m, dy: ((r.p[q + 1] - r.p[q - 2]) / (r.s[lo] - r.s[lo - 1] || 1)) * f, dz: dz / m }
  }
  /** which way is left of a road at one of its corners, going from its first point to its last */
  private lefts: (Float32Array | undefined)[] = []
  private square(road: number, i: number): [number, number] {
    let l = this.lefts[road]
    if (!l) {
      const p = this.w.roads[road].p, n = p.length / 3; l = this.lefts[road] = new Float32Array(n * 2)
      for (let j = 0; j < n; j++) { let x = 0, z = 0; for (const [a, b] of [[j - 1, j], [j, j + 1]]) if (a >= 0 && b < n) { const u = p[b * 3] - p[a * 3], v = p[b * 3 + 2] - p[a * 3 + 2], m = Math.hypot(u, v) || 1; x += u / m; z += v / m } const m = Math.hypot(x, z) || 1; l[j * 2] = z / m; l[j * 2 + 1] = -x / m }
    }
    return [l[i * 2], l[i * 2 + 1]]
  }
  /** how much of its end a road leaves to the crossing */
  private rim(road: number, node: number) { const long = this.w.roads[road].long, all = this.w.at[node]; if (all.length < 3) return Math.min(1, long * 0.2); return Math.min(this.w.roads[road].open[this.w.roads[road].a === node ? 0 : 1], long * 0.45) }
  /** how far before the crossing they stop: at the line, where there is a light */
  private back(road: number, node: number) { const c = crossing(this.w, road, node); return c ? Math.max(0.5, c.stop - this.rim(road, node) + 0.4) : this.w.at[node].length > 2 ? 2 : 0 }
  private choose(c: Rider) {
    const node = this.end(c), on = onward(this.w, c.road, c.forth); if (!on.length) return null
    const make = this.makes[c.make], here = this.w.roads[c.road], [bx, bz] = this.leaves(c.road, node)
    const all = on.map((q) => { const r = this.w.roads[q.road], [x, z] = this.leaves(q.road, node), ahead = -(x * bx + z * bz); return { ...q, n: Math.max(0.02, (ahead + 1.05) * Math.min(2, r.half / here.half)) * (make.big && r.half < 3.6 ? 0.02 : 1) * (ahead < -0.7 ? 0.05 : 1), x, z } })
    let k = this.rnd() * all.reduce((a, q) => a + q.n, 0), q = all[all.length - 1]; for (const o of all) { k -= o.n; if (k <= 0) { q = o; break } }
    // to the left out of the left lane into the left lane, to the right out of the right one
    const side = -bx * q.z + bz * q.x, n = this.count[q.road]; c.sign = side > 0.35 ? 1 : side < -0.35 ? -1 : 0
    return { road: q.road, forth: q.forth, lane: Math.min(n - 1, c.sign ? (this.leftmost(q.road) === (c.sign < 0) ? 0 : n - 1) : c.lane) }
  }
  /** true if lane 0 is the one by the left kerb */
  private leftmost(road: number) { const l = lanes(this.w.roads[road].half, this.w.roads[road].way); return l[0] >= l[l.length - 1] }
  /** Put somebody on the road; false when there is no room. */
  add(make: number, road: number, forth: boolean, lane: number, s: number) {
    const M = this.makes[make]; for (const o of this.riders) if (o.road === road && o.forth === forth && o.lane === lane && (o.over ? this.makes[o.make].long + o.s - s : Math.abs(o.s - s)) < (M.long + this.makes[o.make].long) / 2 + 4) return null
    const p = this.spot(road, forth, lane, s), c: Rider = { id: this.ids++, make, road, forth, lane, s, v: M.v * 0.6, brake: 0, next: null, sign: 0, bend: 0, over: 0, way: [], still: 0, ...p }
    this.riders.push(c); return c
  }
  /** As many as the roads round here should have, coming in where `hidden` says that nobody sees it. */
  fill(x: number, z: number, reach: number, most: number, pick: () => number, hidden: (x: number, y: number, z: number) => boolean, tries = 40) {
    const near = this.around(x, z, reach).filter((i) => this.w.roads[i].half > 1.9 && this.w.roads[i].long > 16); if (!near.length) return
    const much = (i: number) => this.w.roads[i].long * this.count[i] * (this.w.roads[i].way ? 1 : 2) * (this.w.roads[i].half > 4 ? 1 : 0.5), sum = near.reduce((a, i) => a + much(i), 0)
    for (let k = 0; k < tries && this.riders.length < Math.min(most, sum / 32); k++) {
      let q = this.rnd() * sum, road = near[near.length - 1]; for (const i of near) { q -= much(i); if (q <= 0) { road = i; break } }
      const r = this.w.roads[road], forth = r.way ? r.way === 1 : this.rnd() < 0.5, lane = Math.floor(this.rnd() * this.count[road]), from = this.rim(road, forth ? r.a : r.b) + 1, s = from + this.rnd() * Math.max(0, r.long - this.rim(road, forth ? r.b : r.a) - from - 3), p = this.spot(road, forth, lane, s); if (Math.hypot(p.x - x, p.z - z) > reach || !hidden(p.x, p.y, p.z)) continue
      let make = pick(); if (this.makes[make].big && r.half < 3.6) make = 0; this.add(make, road, forth, lane, s)
    }
  }
  /** Whoever is too far away goes. */
  thin(x: number, z: number, reach: number) { this.riders = this.riders.filter((c) => Math.hypot(c.x - x, c.z - z) < reach && c.still < 60) }

  step(dt: number, blocks: readonly Block[] = []) {
    this.time += dt; const by = new Map<number, Rider[]>(), over = new Map<number, Rider[]>(), way = (road: number, forth: boolean, lane: number) => (road * 2 + (forth ? 1 : 0)) * 8 + lane
    for (const c of this.riders) { if (c.over) { const n = this.end(c), l = over.get(n); if (l) l.push(c); else over.set(n, [c]) } const k = c.over && c.next ? way(c.next.road, c.next.forth, c.next.lane) : way(c.road, c.forth, c.lane), l = by.get(k); if (l) l.push(c); else by.set(k, [c]) }
    /** how far along a road somebody is who has not quite got there yet */
    const along = (c: Rider) => (c.over ? c.bend - c.over + (c.next ? this.rim(c.next.road, this.end(c)) : 0) : c.s)
    for (const c of this.riders) {
      const M = this.makes[c.make], r = this.w.roads[c.road], node = this.end(c), rim = this.rim(c.road, node), left = r.long - rim - c.s; let gap = 1e9
      const at = along(c), mine = c.over && c.next ? way(c.next.road, c.next.forth, c.next.lane) : way(c.road, c.forth, c.lane)
      for (const o of by.get(mine) ?? []) if (o !== c) { const d = along(o) - at; if (d > 0 || (d === 0 && o.id < c.id)) gap = Math.min(gap, d - (M.long + this.makes[o.make].long) / 2 - 2) }
      for (const o of over.get(node) ?? []) if (o !== c && o.road === c.road && o.forth === c.forth && o.lane === c.lane) { const d = c.over ? o.bend - c.bend : left + o.bend; if (d > 0 || (d === 0 && o.id < c.id)) gap = Math.min(gap, d - (M.long + this.makes[o.make].long) / 2 - 2) }
      if (!c.over) {
        if (!c.next && left < 55) c.next = this.choose(c)
        if (left < 45) {
          const to = left - M.long / 2 - this.back(c.road, node), busy = (over.get(node) ?? []).some((o) => o !== c && this.crosses(o, c, this.w.at[node].length)), ok = this.green(c.road, node) && !busy && this.room(c, by, over, way) && !this.walked(c, node, blocks)
          if (c.next && !ok && to > -2.5) gap = Math.min(gap, Math.max(0, to))
        }
      }
      // whoever stands still waits for people who are yet to pass in front, too
      for (const b of blocks) { const x = b.x - c.x, z = b.z - c.z, ahead = x * c.dx + z * c.dz; const by = Math.abs(x * c.dz - z * c.dx); if (ahead > 0 && ahead < 34 && (by < b.r + 0.95 || (c.v < 1.6 && b.r === BERTH && by < 6 && ahead < M.long / 2 + 5))) gap = Math.min(gap, ahead - M.long / 2 - b.r - 1) }
      let want = gap > 70 ? M.v : Math.min(M.v, Math.sqrt(Math.max(0, gap) * 2 * 2.2)); if (r.half < 3) want = Math.min(want, 7.5)
      if (c.sign && (c.over || left < 22)) want = Math.min(want, 5.5)
      const a = Math.max(-7, Math.min(M.acc, (want - c.v) * 2.2)); c.v = Math.max(0, c.v + a * dt); c.brake += ((a < -0.4 || c.v < 0.3 ? 1 : 0) - c.brake) * Math.min(1, dt * 9); c.still = c.v < 0.1 ? c.still + dt : 0
      const go = Math.min(c.v * dt, Math.max(0, gap + 0.4)); if (c.over) c.bend += go; else c.s += go
      if (!c.over && c.s >= r.long - rim) {
        if (!c.next) { if (!this.w.at[node].some((k) => k !== c.road)) { c.still = 99; c.s = r.long - rim; c.v = 0; continue } c.next = this.choose(c); if (!c.next) { c.still = 99; continue } }
        const a_ = this.spot(c.road, c.forth, c.lane, r.long - rim), b = this.spot(c.next.road, c.next.forth, c.next.lane, this.rim(c.next.road, node)); c.way = this.curve(a_, b); c.over = Math.max(0.5, c.way[8]); c.bend = Math.max(0, c.s - (r.long - rim)); const l = over.get(node); if (l) l.push(c); else over.set(node, [c])
      }
      if (c.over && c.next && c.bend >= c.over) { const s = this.rim(c.next.road, node) + c.bend - c.over; c.road = c.next.road; c.forth = c.next.forth; c.lane = c.next.lane; c.s = s; c.next = null; c.over = c.bend = 0; c.sign = 0 }
      let p = this.place(c)
      // on the outside of a bend the way is longer than along the middle of the road
      for (let k = 0, on = go; k < 3 && !c.over && on > 0; k++) { const l = Math.hypot(p.x - c.x, p.z - c.z); if (l < go * 1.2 || c.s < on) break; c.s -= on * (1 - go / l); on *= go / l; p = this.place(c) }
      Object.assign(c, p)
    }
  }
  /** Is somebody who is on the crossing in the way of this one? */
  private crosses(o: Rider, c: Rider, roads: number) {
    const a = o.next, b = c.next; if (!a || !b) return true; const same = a.road === b.road && a.forth === b.forth
    if (o.road === c.road && o.forth === c.forth) return o.lane !== c.lane && ((same && a.lane === b.lane) || o.sign !== c.sign || (o.sign !== 0 && !same)) // out of the same road, side by side
    if (same) return a.lane === b.lane || roads > 2
    if (roads < 3) return false // no crossing at all, only a bend, and they come the other way
    const g = this.lit.get(this.end(c)); return !!o.sign || !!c.sign || !g || g.get(o.road) !== g.get(c.road)
  }
  /** Somebody is walking over the road this one wants to turn into: they go first. */
  private walked(c: Rider, node: number, blocks: readonly Block[]) {
    if (!c.next || !blocks.length) return false
    const wide = this.w.roads[c.next.road].half * 2 + 1.5, e = this.spot(c.next.road, c.next.forth, c.next.lane, this.rim(c.next.road, node)); return blocks.some((b) => { const x = b.x - e.x, z = b.z - e.z; return Math.abs(x * e.dx + z * e.dz) < 6 && Math.abs(x * e.dz - z * e.dx) < wide })
  }
  /** nobody drives onto a crossing without room behind it */
  private room(c: Rider, by: Map<number, Rider[]>, over: Map<number, Rider[]>, way: (r: number, f: boolean, l: number) => number) {
    const q = c.next; if (!q) return true; const need = this.rim(q.road, this.end(c)) + this.makes[c.make].long + 2.5, back = (o: Rider, s: number) => o !== c && o.v < 4 && s - this.makes[o.make].long / 2 < need, long = this.w.roads[q.road].long
    return !(by.get(way(q.road, q.forth, q.lane)) ?? []).some((o) => !o.over && back(o, o.s)) && !(over.get(this.end(q)) ?? []).some((o) => o.road === q.road && o.forth === q.forth && o.lane === q.lane && back(o, long - this.rim(o.road, this.end(q)) + o.bend))
  }
  private mid(a: Spot, b: Spot): [number, number] {
    // where the two ways would meet, or half way between
    const d = a.dx * b.dz - a.dz * b.dx, x = b.x - a.x, z = b.z - a.z; if (Math.abs(d) > 0.2) { const k = (x * b.dz - z * b.dx) / d, far = Math.hypot(x, z); if (k > 0 && k < far * 1.6) return [a.x + a.dx * k, a.z + a.dz * k] }
    return [(a.x + b.x) / 2, (a.z + b.z) / 2]
  }
  private curve(a: Spot, b: Spot) { const [x, z] = this.mid(a, b); const o = [0]; let l = 0, px = a.x, pz = a.z; for (let i = 1; i <= 8; i++) { const k = i / 8, n = 1 - k, u = n * n * a.x + 2 * n * k * x + k * k * b.x, v = n * n * a.z + 2 * n * k * z + k * k * b.z; l += Math.hypot(u - px, v - pz); o.push(l); px = u; pz = v } return o }
  /** how much of the bend is behind it, as the curve counts */
  private part(c: Rider) { let i = 1; while (i < 8 && c.way[i] < c.bend) i++; const l = c.way[i] - c.way[i - 1]; return Math.min(1, (i - 1 + (l > 0 ? (c.bend - c.way[i - 1]) / l : 1)) / 8) }
  private place(c: Rider): Spot {
    if (!c.over || !c.next) return this.spot(c.road, c.forth, c.lane, c.s)
    const node = this.end(c), a = this.spot(c.road, c.forth, c.lane, this.w.roads[c.road].long - this.rim(c.road, node)), b = this.spot(c.next.road, c.next.forth, c.next.lane, this.rim(c.next.road, node)), [x, z] = this.mid(a, b), k = this.part(c), n = 1 - k
    const dx = n * (x - a.x) + k * (b.x - x), dz = n * (z - a.z) + k * (b.z - z), m = Math.hypot(dx, dz) || 1
    return { x: n * n * a.x + 2 * n * k * x + k * k * b.x, y: a.y + (b.y - a.y) * k, z: n * n * a.z + 2 * n * k * z + k * k * b.z, dx: dx / m, dy: (b.y - a.y) / c.over, dz: dz / m }
  }
}
