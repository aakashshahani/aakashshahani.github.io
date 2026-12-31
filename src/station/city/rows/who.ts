import { bit } from '../parts.ts'
import { MORE, TALL, WIDE } from '../sheet.ts'
import type { Bay, Found, Land, Run } from './cut.ts'

/** Who has the ground floors: read off the map, from how wide the road is, how high the house goes up, how close the houses stand and how far
 * the wall keeps from the kerb. Wide roads have gold, watches and chemists, narrow ones noodles, tools and laundries, high office houses a
 * hall of glass; in every old house one door leads up the stairs. The same spot always gets the same answer. */

export interface City extends Land { /** the highest thing that stands there, or the ground */ top(x: number, z: number): number }
export type Sort = 'wide' | 'middle' | 'narrow' | 'office' | 'hill'
/** what is in a front: a shop, the door to the stairs, a hall, a way in for lorries, a wall with doors for the meters */
export const KIND = { shop: 0, stairs: 1, hall: 2, lorry: 3, plain: 4 } as const
export interface Front {
  x: number; y: number; z: number; turn: number; wide: number; /** bays in it */ bays: number; kind: number; trade: number; /** which of the eight names */ name: number; shut: boolean; seed: number; sort: Sort
  /** how high the wall goes up over the pavement; to the kerb; across the road */ up: number; walk: number; road: number; flags: number; eave: number; over: number; /** last or first of its wall */ /** which of the big signs hangs here, broad or long: none like it within sight, as far as there are enough */ sign: number; first: boolean; last: boolean; dice: number
}
/** Each trade: the room one sees (the rows of TRADES in shops.ts), and the small sign that goes with it, from the first sheet (under 8) or the second. */
export const TRADES: { room: number; small: number }[] = [
  ...[0, -1, -1, -1, 1, -1, -1, -1, -1, -1, 4, -1, 2, 5, 7, -1].map((small, room) => ({ room, small })),
  { room: 4, small: 8 }, { room: 4, small: 9 }, { room: 1, small: 10 }, { room: 13, small: 11 }, { room: 1, small: 12 }, { room: 1, small: 13 }, { room: 15, small: 14 }, { room: 13, small: 15 },
  { room: 13, small: 16 }, { room: 2, small: 17 }, { room: 0, small: 18 }, { room: 13, small: 19 }, { room: 0, small: 20 }, { room: 15, small: 21 }, { room: 10, small: 22 }, { room: 7, small: 23 },
]
/** how many of each trade there are, by sort of street: trade, share */
const MIX: Record<'wide' | 'middle' | 'narrow', [number, number][]> = {
  wide: [[3, 5], [9, 4], [0, 5], [11, 4], [7, 5], [8, 3], [2, 3], [13, 3], [25, 3], [5, 2], [10, 2], [1, 2], [27, 2], [30, 2], [31, 1], [17, 1], [4, 1]],
  middle: [[4, 4], [16, 4], [17, 3], [1, 3], [0, 2], [5, 3], [27, 4], [12, 3], [28, 3], [6, 1], [25, 3], [20, 2], [7, 2], [10, 2], [14, 1], [19, 2], [2, 1], [13, 1], [24, 1], [26, 1]],
  narrow: [[16, 5], [4, 3], [17, 3], [18, 5], [19, 4], [20, 4], [21, 3], [22, 3], [23, 3], [29, 3], [15, 3], [12, 3], [26, 2], [31, 2], [28, 2], [14, 1], [1, 2], [24, 2], [6, 1], [5, 1]],
}
/** the island's side of the harbour begins here */
const ISLE = 500
/** a number of its own for a spot, the same however one comes to it */
export const seedOf = (x: number, z: number) => Math.imul(Math.round(x * 4) + 40000, 73856) ^ Math.imul(Math.round(z * 4) + 40000, 19349)
const pick = (seed: number, i: number) => bit((seed & 0xffff) + i * 13, (seed >>> 16) + i * 7)

/** What sort of street it is there, or nothing where no shops would be. */
export function sortOf(b: Bay, run: Run, land: City): { sort: Sort; high: number } | null {
  const nx = Math.sin(b.turn), nz = Math.cos(b.turn); let high = run.up
  for (const d of [3, 7, 11]) high = Math.max(high, land.top(b.x - nx * d, b.z - nz * d) - b.y)
  // a wall round a garden, a shed, a kiosk
  if (high < 5.2 || run.up < 4) return null
  let full = 0; for (let k = 0; k < 12; k++) { const a = (k * Math.PI) / 6, r = k & 1 ? 62 : 34; if (land.top(b.x + Math.cos(a) * r, b.z + Math.sin(a) * r) - land.level(b.x + Math.cos(a) * r, b.z + Math.sin(a) * r) > 9) full++ }
  if (full < 4 || (high < 7.5 && run.long < 18)) return null
  if (b.y > 52) return { sort: 'hill', high }
  const floors = run.sure > 0.3 && run.floor > 3.45
  if (high > 95 || (high > 48 && floors && b.z > ISLE) || (high > 60 && b.z > ISLE && run.long > 22)) return { sort: 'office', high }
  return { sort: b.road >= 13.5 ? 'wide' : b.road >= 8.5 ? 'middle' : 'narrow', high }
}

/** Lets the bays of one square. */
export function* rent(f: Found, land: City): Generator<void, Front[]> {
  const out: Front[] = [], walls = new Map<number, Bay[]>(), at = new Map<string, Bay[]>(); let n = 0
  for (const b of f.bays) {
    // where two walls of the scan lap over each other only one of them gets the shop
    const i = Math.floor(b.x / 12), j = Math.floor(b.z / 12), c = Math.cos(b.turn), s = Math.sin(b.turn); let free = true
    for (let k = 0; k < 9 && free; k++) for (const o of at.get(`${i + (k % 3) - 1} ${j + Math.floor(k / 3) - 1}`) ?? []) { const x = o.x - b.x, z = o.z - b.z; if (o.run !== b.run && Math.cos(o.turn - b.turn) > 0.9 && Math.abs(x * s + z * c) < 1.5 && Math.abs(x * c - z * s) < (o.wide + b.wide) / 2 - 0.5) { free = false; break } }
    if (++n % 60 === 0) yield
    if (!free) continue; const id = `${i} ${j}`, near = at.get(id), l = walls.get(b.run); if (near) near.push(b); else at.set(id, [b]); if (l) l.push(b); else walls.set(b.run, [b])
  }
  for (const [r, bays] of walls) {
    const run = f.runs[r]; bays.sort((a, b) => a.i - b.i); let was = -1, door = false
    // a house that keeps well away from the road is a school or stands in a park
    if (bays.map((b) => b.walk).sort((a, b) => a - b)[bays.length >> 1] > 12) continue
    for (let k = 0; k < bays.length; k++) {
      if (++n % 6 === 0) yield
      const b = bays[k], s = sortOf(b, run, land); if (!s) { was = -1; continue }
      const seed = seedOf(b.x, b.z), first = k === 0 || bays[k - 1].i !== b.i - 1, last = (q: number) => q === bays.length - 1 || bays[q + 1].i !== bays[q].i + 1, { sort, high } = s, up = Math.max(run.up, high * 0.6)
      if (first) door = false
      const make = (kind: number, many: number, trade = -1, shut = false): Front => {
        const c = bays[k + many - 1], q: Front = { x: (b.x + c.x) / 2, y: (b.y + c.y) / 2, z: (b.z + c.z) / 2, turn: b.turn, wide: b.wide * many, bays: many, kind, trade, name: Math.floor(pick(seed, 5) * 8), shut, seed, sort, up, walk: b.walk, road: b.road, flags: bays.slice(k, k + many).reduce((a, o) => a | o.flags, 0), eave: Math.max(...bays.slice(k, k + many).map((o) => o.eave)), over: Math.max(...bays.slice(k, k + many).map((o) => o.over)), sign: 0, first, last: last(k + many - 1), dice: run.dice }
        for (const o of out) if (o.kind === kind && o.trade === trade && trade >= 0 && o.name === q.name && Math.hypot(o.x - q.x, o.z - q.z) < 60) q.name = (q.name + 3) & 7
        k += many - 1; out.push(q); return q
      }
      /** how many bays in a row stand level with this one, at most `most` */
      const free = (most: number) => { let m = 1; while (m < most && !last(k + m - 1) && Math.abs(bays[k + m].y - b.y) < 0.3) m++; return m }
      if (sort === 'office') { const m = free(6); if (!door) { door = true; make(KIND.hall, m) } else if (pick(seed, 1) < 0.18) make(KIND.lorry, 1); else if (pick(seed, 1) < 0.45) make(KIND.plain, Math.min(m, 2)); else { const t = [10, 13, 28, 1, 5, 9][Math.floor(pick(seed, 2) * 6)]; make(KIND.shop, Math.min(m, 2), t, false) } was = -1; continue }
      if (sort === 'hill') { const c = pick(seed, 1); if (!door && c < 0.5) { door = true; make(KIND.hall, free(2)) } else if (c < 0.62) make(KIND.lorry, 1); else make(KIND.plain, 1); continue }
      const mix = MIX[sort]
      // the stairs: one door to about five shops, and each old house has one
      if (high > 11 && run.long > 6 && !door && (pick(seed, 1) < 0.3 || k >= bays.length - 1)) { door = true; make(KIND.stairs, 1); continue }
      if (door && pick(seed, 7) < 0.12) door = false
      if (sort === 'narrow' && pick(seed, 8) < 0.07) { make(pick(seed, 9) < 0.5 ? KIND.lorry : KIND.plain, 1); was = -1; continue }
      if (sort !== 'narrow' && high > 30 && k === 0 && bays.length > 5 && pick(seed, 8) < 0.5) { make(KIND.hall, free(2)); was = -1; continue }
      // streets have favourites: two trades each block has more of
      const cx = Math.floor(b.x / 130), cz = Math.floor(b.z / 130), liked = [0, 1].map((i) => mix[Math.floor(bit(cx * 3 + i, cz * 5 + 700) * mix.length)][0]), all = mix.map(([t, w]) => [t, t === was ? 0 : liked.includes(t) ? w * 3 : w]), sum = all.reduce((a, q) => a + q[1], 0); let c = pick(seed, 2) * sum, trade = all[0][0]; for (const [t, w] of all) { c -= w; if (c <= 0 && w) { trade = t; break } }
      const c2 = pick(seed, 3), m = sort === 'wide' ? (c2 < 0.12 ? 3 : c2 < 0.55 ? 2 : 1) : c2 < 0.28 ? 2 : 1
      make(KIND.shop, free(m), trade, pick(seed, 4) < (sort === 'wide' ? 0.04 : sort === 'middle' ? 0.10 : 0.18)); was = trade
    }
  }
  // the same tea house twice in one picture gives the game away
  const up: Record<'broad' | 'long', Front[]> = { broad: [], long: [] }
  for (const q of out) {
    const sort = signOf(q); if (++n % 12 === 0) yield; if (!sort) continue; const m = SIGNS[sort], last = new Array<number>(m).fill(170), from = Math.floor(pick(q.seed, 10) * m); let best = -1
    for (const o of up[sort]) last[o.sign] = Math.min(last[o.sign], Math.hypot(o.x - q.x, o.z - q.z))
    for (let k = 0; k < m; k++) { const i = (from + k * 5) % m; if (last[i] > best) { best = last[i]; q.sign = i } }
    up[sort].push(q)
  }
  return out
}

/** how many big signs there are of either sort, on both sheets */
export const SIGNS = { broad: WIDE + MORE.WIDE, long: TALL + MORE.TALL }
/** Does a big sign hang here: one of the broad ones that reach out over the road, or a long one down the wall? */
export function signOf(f: Front): 'broad' | 'long' | null {
  const a = pick(f.seed, 7); if (f.kind !== KIND.shop && f.kind !== KIND.stairs && f.kind !== KIND.hall) return null
  if (f.kind === KIND.stairs ? a < 0.70 : a > 0.24 && a < 0.54) return f.up > 12 ? 'long' : null
  return a > 0.56 && a < (f.sort === 'narrow' ? 0.74 : 0.84) && f.up > 13 ? 'broad' : null
}
