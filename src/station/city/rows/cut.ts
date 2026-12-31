/** Reads the walls of one square of the map: where along a street the ground floors really have a wall, put together into straight runs and
 * those into bays, and where the windows above them are. The same square always gives the same answer, whichever way one came. It is done
 * in small slices: whoever asks goes on with `next()` as long as there is time. No three.js here, so it can be tested. */

/** A square's corners as they lie in memory (big/tiles.ts): x, y, z and what in sixteen bits, the way at byte 12, the window grid at 15. */
export interface Raw { v: Uint8Array; stride: number; index: ArrayLike<number>; groups: { start: number; count: number }[]; o: readonly [number, number]; s: number; sy: number; oy: number; fine: boolean }
export interface Land { level(x: number, z: number): number; /** metres to the kerb, more than nothing on the road */ kerb(x: number, z: number): number }
/** A straight piece of wall on a street: the middle of its foot, the way it looks, how long, how high it goes up, which house. */
export interface Run { x: number; z: number; turn: number; long: number; up: number; dice: number; /** from floor to floor, and how sure */ floor: number; sure: number }
/** One shop's width of it. `walk` is how far the kerb is, `road` how wide the road is, `flags` what juts out before the wall; `eave` how far out something
 * goes at the height of the boards, `over` the floors above. */
export interface Bay { x: number; y: number; z: number; turn: number; wide: number; run: number; i: number; of: number; walk: number; road: number; flags: number; eave: number; over: number }
/** A window: the middle of its foot on the wall, the size of its share of the wall. */
export interface Pane { x: number; y: number; z: number; turn: number; w: number; h: number; dice: number; i: number; j: number; high: number }
export interface Found { runs: Run[]; bays: Bay[]; panes: Pane[] }

const STEP = 0.6, HALF = 0.5
/** what stands before a wall: something at the height of people, at the height of the boards, of the first floor, further up */
export const JUT = { door: 1, board: 2, first: 4, up: 8 } as const
const LEVELS: [number, number][] = [[0.6, 1], [1.7, 1], [2.75, 2], [3.6, 2], [4.6, 4], [5.8, 4], [7.5, 8], [10, 8]]

interface Col { out: number; top: number; a: number; b: number }
interface Frame { dice: number; nx: number; nz: number; cols: Map<number, Col>; fl: number; bay: number; px: number; py: number; sure: number; cells: Map<number, number>; outs: Map<number, [number, number]> }
interface Seg { dice: number; nx: number; nz: number; s0: number; s1: number; out: number; top: number; fl: number; sure: number }

export function* read(q: Raw, land: Land): Generator<void, Found> {
  const S = q.stride, P = new Uint16Array(q.v.buffer, q.v.byteOffset, q.v.byteLength >> 1), N = new Int8Array(q.v.buffer, q.v.byteOffset, q.v.byteLength), I = q.index, frames = new Map<string, Frame>(), clutter = new Map<number, number>()
  const mark = (x: number, z: number, f: number) => { const k = (Math.floor(x / HALF) + 20000) * 40000 + Math.floor(z / HALF) + 20000; clutter.set(k, (clutter.get(k) ?? 0) | f) }
  const seen = (x: number, z: number) => clutter.get((Math.floor(x / HALF) + 20000) * 40000 + Math.floor(z / HALF) + 20000) ?? 0
  const X = [0, 0, 0], Y = [0, 0, 0], Z = [0, 0, 0]; let n = 0
  for (const { start, count } of q.groups) for (let t = start; t < start + count; t += 3) {
    if (++n % 40 === 0) yield
    for (let k = 0; k < 3; k++) { const o = I[t + k] * (S / 2); X[k] = q.o[0] + P[o] * q.s; Y[k] = P[o + 1] * q.sy - q.oy; Z[k] = q.o[1] + P[o + 2] * q.s }
    const c = I[t + 2], what = P[c * (S / 2) + 3], kind = what & 255, lo = Math.min(Y[0], Y[1], Y[2]), hi = Math.max(Y[0], Y[1], Y[2]), mx = (X[0] + X[1] + X[2]) / 3, mz = (Z[0] + Z[1] + Z[2]) / 3, g = land.level(mx, mz)
    if (hi < g + 0.3 || lo > g + 32) continue
    // whatever is near the ground stands in somebody's way
    if (lo < g + 11) for (const [h, f] of LEVELS) {
      const y = g + h; if (y < lo || y > hi) continue; let ax = 0, az = 0, m = 0
      for (let k = 0; k < 3; k++) { const l = (k + 1) % 3; if (Y[k] < y === Y[l] < y) continue; const r = (y - Y[k]) / (Y[l] - Y[k]), x = X[k] + (X[l] - X[k]) * r, z = Z[k] + (Z[l] - Z[k]) * r; if (m++) { const d = Math.hypot(x - ax, z - az), e = Math.min(400, Math.ceil(d / 0.4)); for (let u = 0; u <= e; u++) mark(ax + ((x - ax) * u) / (e || 1), az + ((z - az) * u) / (e || 1), f) } ax = x; az = z }
    }
    const b = c * S, ny = N[b + 13] / 127, nl = Math.hypot(N[b + 12], N[b + 14])
    if (Math.abs(ny) > 0.35 || !nl) { // a roof or the underside of something over the pavement
      const h = (lo + hi) / 2 - g; if (kind !== 2 && h > 2.2 && h < 9 && hi - lo < 3) { const f = h < 4.1 ? 2 : h < 6.4 ? 4 : 8, e = Math.min(60, Math.ceil(Math.max(Math.hypot(X[1] - X[0], Z[1] - Z[0]), Math.hypot(X[2] - X[0], Z[2] - Z[0])) / 0.45)); for (let u = 0; u <= e; u++) for (let v = 0; v <= e - u; v++) mark(X[0] + ((X[1] - X[0]) * u + (X[2] - X[0]) * v) / (e || 1), Z[0] + ((Z[1] - Z[0]) * u + (Z[2] - Z[0]) * v) / (e || 1), f) }
      continue
    }
    if (kind !== 0) continue
    const nx = N[b + 12] / nl, nz = N[b + 14] / nl, dice = what >> 8, id = q.fine ? `${dice} ${N[b + 12]} ${N[b + 14]} ${q.v[b + 15]} ${q.v[b + 16]} ${q.v[b + 17]} ${q.v[b + 18]}` : `${dice} ${N[b + 12]} ${N[b + 14]}`
    let f = frames.get(id)
    if (!f) { const w = q.v[b + 19] / 16; f = q.fine ? { dice, nx, nz, cols: new Map(), fl: 2.5 + q.v[b + 15] / 50, bay: Math.max(1.5, q.v[b + 16] / 32), px: q.v[b + 17] / 255, py: q.v[b + 18] / 255, sure: Math.floor(w) / 15, cells: new Map(), outs: new Map() } : { dice, nx, nz, cols: new Map(), fl: 3.15, bay: 3, px: 0, py: 0, sure: 0, cells: new Map(), outs: new Map() }; frames.set(id, f) }
    // along the wall, to the right for whoever looks at it, and how far out it stands
    const A = [0, 1, 2].map((k) => X[k] * nz - Z[k] * nx), O = [0, 1, 2].map((k) => X[k] * nx + Z[k] * nz), a0 = Math.min(...A), a1 = Math.max(...A)
    /** the triangle over that spot of the wall: from and to what height, the furthest it stands out, and how far below and above */
    const span = (s: number): [number, number, number, number, number] | null => { let u = 1e9, v = -1e9, m = 0, n = 0; for (let k = 0; k < 3; k++) { const l = (k + 1) % 3; if (A[k] < s === A[l] < s) continue; const r = (s - A[k]) / (A[l] - A[k]), y = Y[k] + (Y[l] - Y[k]) * r, o = O[k] + (O[l] - O[k]) * r; if (y < u) { u = y; m = o } if (y > v) { v = y; n = o } } return v > -1e8 ? [u, v, Math.max(m, n), m, n] : null }
    for (let k = Math.ceil(a0 / STEP); k <= Math.floor(a1 / STEP); k++) {
      const p = span(k * STEP); if (!p) continue; const s = k * STEP, at = f.cols.get(k); let h = g; if (lo < g + 6 && a1 - a0 > 4) h = land.level(s * nz + (p[2] + 1.2) * nx, -s * nx + (p[2] + 1.2) * nz)
      const low = p[0] < h + 2.6 && p[1] > h + 2.0
      if (at) { at.top = Math.max(at.top, p[1]); if (low) { at.out = Math.max(at.out, p[2]); at.a = Math.min(at.a, a0); at.b = Math.max(at.b, a1) } } else f.cols.set(k, { out: low ? p[2] : -1e9, top: p[1], a: a0, b: a1 })
    }
    if (hi > g + 5.5) {
      const from = q.fine ? q.o[0] * nz - q.o[1] * nx : 0, i0 = Math.floor((a0 - from) / f.bay - f.px), i1 = Math.floor((a1 - from) / f.bay - f.px)
      for (let i = i0; i <= i1; i++) for (const e of [0, 1]) {
        const p = span((i + (e ? 0.8 : 0.2) + f.px) * f.bay + from); if (!p) continue
        for (let j = Math.max(Math.floor(p[0] / f.fl - f.py), Math.floor((g + 4.4) / f.fl - f.py)); j <= Math.min(Math.floor(p[1] / f.fl - f.py), Math.floor((g + 30) / f.fl - f.py)); j++) for (const d of [0, 1]) { const y = (j + (d ? 0.85 : 0.2) + f.py) * f.fl; if (y > p[0] - 0.01 && y < p[1] + 0.01) { const key = (i + 32768) * 256 + j + 64; f.cells.set(key, (f.cells.get(key) ?? 0) | (1 << (e * 2 + d))); const u = p[3] + (p[4] - p[3]) * ((y - p[0]) / (p[1] - p[0] || 1)), was = f.outs.get(key); if (was) { was[0] = Math.max(was[0], u); was[1] = Math.min(was[1], u) } else f.outs.set(key, [u, u]) } }
      }
    }
  }
  yield
  // columns side by side are one piece of wall
  const segs: Seg[] = []
  for (const f of frames.values()) {
    if (++n % 60 === 0) yield
    const ks = [...f.cols].filter((c) => c[1].out > -1e8).sort((a, b) => a[0] - b[0]); let from = 0
    for (let i = 1; i <= ks.length; i++) {
      if (i < ks.length && ks[i][0] - ks[i - 1][0] <= 2 && Math.abs(ks[i][1].out - ks[i - 1][1].out) < 0.3) continue
      const l = ks.slice(from, i), a = l[0], b = l[l.length - 1], tops = l.map((c) => c[1].top).sort((x, y) => x - y); from = i
      segs.push({ dice: f.dice, nx: f.nx, nz: f.nz, s0: Math.max(a[1].a, (a[0] - 1) * STEP), s1: Math.min(b[1].b, (b[0] + 1) * STEP), out: Math.max(...l.map((c) => c[1].out)), top: tops[tops.length >> 1], fl: f.fl, sure: f.sure })
    }
  }
  yield
  // pieces that go on from one another in nearly the same direction are one wall
  segs.sort((a, b) => b.s1 - b.s0 - (a.s1 - a.s0) || a.out - b.out || a.s0 - b.s0); const by = new Map<number, Seg[]>(); for (const s of segs) { const l = by.get(s.dice); if (l) l.push(s); else by.set(s.dice, [s]) }
  const runs: Run[] = [], bays: Bay[] = [], used = new Set<Seg>(), walls: Seg[] = []
  for (const s of segs) {
    if (used.has(s)) continue; used.add(s); if (++n % 12 === 0) yield; const w = { ...s }; let more = true, high = s.top * (s.s1 - s.s0), len = s.s1 - s.s0
    while (more) {
      more = false
      for (const r of by.get(s.dice)!) {
        if (used.has(r) || r.nx * w.nx + r.nz * w.nz < 0.985) continue
        const e = [r.s0, r.s1].map((a) => { const x = a * r.nz + r.out * r.nx, z = -a * r.nx + r.out * r.nz; return [x * w.nz - z * w.nx, x * w.nx + z * w.nz] }), u = Math.min(e[0][0], e[1][0]), v = Math.max(e[0][0], e[1][0]); if (Math.abs(e[0][1] - w.out) > 0.45 || Math.abs(e[1][1] - w.out) > 0.45 || u > w.s1 + 0.8 || v < w.s0 - 0.8) continue
        used.add(r); more = true; w.s0 = Math.min(w.s0, u); w.s1 = Math.max(w.s1, v); w.out = Math.max(w.out, Math.min(w.out + 0.3, Math.max(e[0][1], e[1][1]))); high += r.top * (r.s1 - r.s0); len += r.s1 - r.s0; if (r.sure > w.sure) { w.sure = r.sure; w.fl = r.fl }
      }
    }
    w.top = high / (len || 1); if (w.s1 - w.s0 > 2.3) walls.push(w)
  }
  yield
  const taken = new Map<number, Bay[]>(), near = (x: number, z: number) => { const o: Bay[] = []; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) o.push(...(taken.get((Math.floor(x / 4) + a + 5000) * 10000 + Math.floor(z / 4) + b + 5000) ?? [])); return o }
  n = 0
  for (const w of walls) {
    const long = w.s1 - w.s0, many = Math.max(1, Math.round((long - 0.1) / 3.6)), wide = long / many, turn = Math.atan2(w.nx, w.nz), mid = (w.s0 + w.s1) / 2, x = mid * w.nz + w.out * w.nx, z = -mid * w.nx + w.out * w.nz, run: Run = { x, z, turn, long, up: w.top - land.level(x + w.nx * 1.5, z + w.nz * 1.5), dice: w.dice, floor: w.fl, sure: w.sure }; let mine = 0
    if (run.up < 4) continue
    for (let i = 0; i < many; i++) {
      if (++n % 8 === 0) yield
      const s = w.s0 + (i + 0.5) * wide, bx = s * w.nz + w.out * w.nx, bz = -s * w.nx + w.out * w.nz, y = land.level(bx + w.nx * 1.2, bz + w.nz * 1.2), to = (d: number, r = 0): [number, number] => [bx + w.nx * d + w.nz * r, bz + w.nz * d - w.nx * r]
      // out from the wall to the kerb, with nothing in the way, and over the road
      let walk = -1, road = 0, shut = false
      for (let d = 0.95; d < 15; d += 0.5) { const [u, v] = to(d); if (land.kerb(u, v) > 0) { walk = d; break } if (seen(u, v) & 1 || Math.abs(land.level(u, v) - y) > 2.6) { shut = true; break } }
      if (shut || walk < 0) continue
      for (let d = walk; d < walk + 40; d += 1) if (land.kerb(...to(d)) > 0) road = d - walk + 1; else if (d > walk + road + 3) break
      let flags = 0; for (const r of [-wide * 0.35, 0, wide * 0.35]) for (const d of [0.95, 1.45]) flags |= seen(...to(d, r)); if (flags & JUT.door) continue; let eave = 0, over = 0; for (let d = 0.95; d < 5; d += 0.5) { const f = seen(...to(d)); if (f & JUT.board && d < eave + 1.6) eave = d + 0.3; if (f & (JUT.first | JUT.up) && d < over + 1.6) over = d + 0.3 }
      if (near(bx, bz).some((o) => Math.cos(o.turn - turn) > 0.8 && Math.hypot(o.x - bx, o.z - bz) < 1.7)) continue
      const b: Bay = { x: bx, y, z: bz, turn, wide, run: runs.length, i, of: many, walk, road, flags, eave, over }, key = (Math.floor(bx / 4) + 5000) * 10000 + Math.floor(bz / 4) + 5000, l = taken.get(key); if (l) l.push(b); else taken.set(key, [b])
      bays.push(b); mine++
    }
    if (mine) runs.push(run)
  }
  yield
  const panes: Pane[] = []
  for (const f of frames.values()) {
    const from = q.fine ? q.o[0] * f.nz - q.o[1] * f.nx : 0, turn = Math.atan2(f.nx, f.nz)
    for (const [key, m] of f.cells) {
      if (m !== 15) continue; if (++n % 100 === 0) yield
      const i = Math.floor(key / 256) - 32768, j = (key % 256) - 64, s = (i + 0.5 + f.px) * f.bay + from, [out, back] = f.outs.get(key)!, x = s * f.nz + out * f.nx, z = -s * f.nx + out * f.nz, y = (j + f.py) * f.fl, high = y - land.level(x + f.nx * 1.5, z + f.nz * 1.5)
      if (high > 3.7 && high < 27 && out - back < 0.3) panes.push({ x, y, z, turn, w: f.bay, h: f.fl, dice: f.dice, i, j, high })
    }
  }
  return { runs, bays, panes }
}
