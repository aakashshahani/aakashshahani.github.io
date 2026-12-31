// What is painted on the roads fits the cars that drive there and the people who cross
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { existsSync, readFileSync } from 'node:fs'
import { test } from 'node:test'
import { gunzipSync } from 'node:zlib'
registerHooks({ resolve: (what, from, next) => { try { return next(what, from) } catch (e) { if (what.startsWith('.')) return next(`${what}.ts`, from); throw e } } })
const { crossing, lanes, ways } = await import('../src/station/city/big/plan.ts'), { along, EACH, FIRST, GROUND, Painter, WHITE, YELLOW } = await import('../src/station/city/marks.ts'), { read } = await import('../src/station/city/land-tile.ts'), { web } = await import('../src/station/city/pavement.ts')
type Tile = ReturnType<typeof read>
const file = (f: string) => new Uint8Array(gunzipSync(readFileSync(new URL(`../public/city/${f}`, import.meta.url)))), w = ways(file('big/ways.gz'))

const T = new Map<string, Tile | null>(), tile = (x: number, z: number) => { const n = `${Math.floor(x / 256)}_${Math.floor(z / 256)}`; if (!T.has(n)) T.set(n, existsSync(new URL(`../public/city/land/${n}.gz`, import.meta.url)) ? read(file(`land/${n}.gz`)) : null); return T.get(n)! }
const dot = (i: number, j: number) => { const t = tile(i / 2, j / 2); return t ? (t.kerb[((j & 511) * 512 + (i & 511)) * 2] - 128) / 24 : -5 }
const kerb = (x: number, z: number) => { const u = x * 2 - 0.5, v = z * 2 - 0.5, i = Math.floor(u), j = Math.floor(v), f = u - i, g = v - j; return (dot(i, j) * (1 - f) + dot(i + 1, j) * f) * (1 - g) + (dot(i, j + 1) * (1 - f) + dot(i + 1, j + 1) * f) * g }
const free = (x: number, z: number) => { const t = tile(x, z); return !!t && !t.shut[(Math.floor(z * 2) & 511) * 512 + (Math.floor(x * 2) & 511)] && kerb(x, z) < 0 }
const hand = new Painter(w, { has: (x, z) => !!tile(x, z), kerb, bridge: (x, z) => { const d = tile(x, z)?.deck?.[(Math.floor(z) & 255) * 256 + (Math.floor(x) & 255)]; return d ? d / 100 - 5 : GROUND } })
// the streets round the wide road up from the harbour
const X = [-200, 300], Z = [-1250, -130], here = w.roads.map((_, i) => i).filter((i) => { const r = w.roads[i]; for (let k = 0; k < r.p.length; k += 3) if (r.p[k] < X[0] || r.p[k] > X[1] || r.p[k + 2] < Z[0] || r.p[k + 2] > Z[1]) return false; return true })
const each = (o: number[]) => Array.from({ length: o.length / EACH }, (_, i) => ({ x: o[i * EACH], z: o[i * EACH + 1], a: o[i * EACH + 3], long: o[i * EACH + 4] * 2, wide: o[i * EACH + 5] * 2, what: o[i * EACH + 6] }))

test('the roads go the way the Transport Department has them, and cars keep left', () => {
  assert.ok(w.roads.length > 4000 && w.lit.filter(Boolean).length > 400 && w.bays.length > 400)
  // up from the harbour on the west side of the wide road and down on the east; one street goes east, the next hill street both ways
  const find = (x: number, z: number) => { let best = -1, d = 9; w.roads.forEach((r, i) => { if (!r.bridge) for (let s = 0; s < r.long; s += 2) { const p = along(w, i, s), l = Math.hypot(p.x - x, p.z - z); if (l < d) { d = l; best = i } } }); assert.ok(best >= 0, `a road at ${x}, ${z}`); let s = 0, m = 1e9; for (let q = 0; q < w.roads[best].long; q++) { const p = along(w, best, q), l = Math.hypot(p.x - x, p.z - z); if (l < m) { m = l; s = q } } return { ...along(w, best, s), way: w.roads[best].way } }
  const up = find(82, -300), down = find(90, -300), east = find(-100, -385); assert.ok(up.way === 1 && up.dz < -0.9, 'up'); assert.ok(down.way === 1 && down.dz > 0.9, 'down'); assert.ok(east.way === 1 && east.dx > 0.9, 'east')
})

test('no lane line where a car drives, and all paint is on the road', () => {
  let lines = 0
  for (const i of here) {
    const r = w.roads[i], n = lanes(r.half, r.way), all = each(hand.road(i)), at = Array.from({ length: Math.ceil(r.long) }, (_, s) => along(w, i, s))
    for (const m of all) {
      if (!r.bridge) assert.ok(kerb(m.x, m.z) > -0.05, `off the road at ${m.x.toFixed(0)}, ${m.z.toFixed(0)}`)
      if (m.what !== WHITE || m.long < 1.3) continue
      let d = 1e9, u = 0, turn = 0; for (const p of at) { const l = Math.hypot(m.x - p.x, m.z - p.z); if (l < d) { d = l; u = (m.x - p.x) * p.dz - (m.z - p.z) * p.dx; turn = Math.abs(Math.cos(m.a) * p.dx + Math.sin(m.a) * p.dz) } }
      if (turn < 0.9 || m.wide > 0.12) continue
      lines++; const cars = r.way ? n.map((v) => (r.way === 1 ? v : -v)) : [...n, ...n.map((v) => -v)]; assert.ok(Math.min(...cars.map((v) => Math.abs(v - u))) > 0.75 || Math.abs(u) > r.half - 1, `a car drives on the line at ${m.x.toFixed(0)}, ${m.z.toFixed(0)}`)
    }
  }
  assert.ok(lines > 600, `${lines} pieces of line`)
})

test('at a light people walk over on the yellow bars, and cars stop before them', () => {
  const bars = here.flatMap((i) => each(hand.road(i))).filter((m) => m.what === YELLOW), g = web(w, 50, -700, 700, free); let n = 0
  for (const o of g.over) {
    if (!w.lit[o.node] || !here.includes(o.road)) continue; const a = g.nodes[o.a], b = g.nodes[o.b], x = (a[0] + b[0]) / 2, z = (a[1] + b[1]) / 2, c = crossing(w, o.road, o.node)
    assert.ok(c && c.stop > c.at + c.wide / 2 + 1, 'they stop before it'); n++; assert.ok(bars.some((m) => Math.hypot(m.x - x, m.z - z) < (o.twin === undefined ? 2.6 : 5)), `nothing painted at ${x.toFixed(0)}, ${z.toFixed(0)}`)
  }
  assert.ok(n > 15, `${n} ways over`)
})

test('words and arrows can be read by whoever drives up to them', () => {
  const seen = new Set<number>(); for (const i of here) { const r = w.roads[i]; for (const m of each(hand.road(i))) if (m.what >= FIRST && m.what < FIRST + 9) { seen.add(m.what - FIRST); let d = 1e9, on = 0, u = 0; for (let s = 0; s < r.long; s++) { const p = along(w, i, s), l = Math.hypot(m.x - p.x, m.z - p.z); if (l < d) { d = l; on = Math.cos(m.a) * p.dx + Math.sin(m.a) * p.dz; u = (m.x - p.x) * p.dz - (m.z - p.z) * p.dx } } assert.ok(r.way ? on * (r.way === 1 ? 1 : -1) > 0.9 : on * u > 0, `against the way at ${m.x.toFixed(0)}, ${m.z.toFixed(0)}`) } }
  assert.ok(seen.size >= 5)
})
