// Traffic on the real network of roads: it keeps left and to the one way streets, nobody drives into anybody, and it does not come to a standstill.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { deep, FINE, HIGH, Plan, thin, ways } from '../src/station/city/big/plan.ts'
import { web } from '../src/station/city/pavement.ts'
import { BERTH, Flow, type Make } from '../src/station/city/flow.ts'

const W = ways(gunzipSync(readFileSync('public/city/big/ways.gz')))
const unzip = (f: string) => new Uint8Array(gunzipSync(readFileSync(`public/city/big/${f}`))), plan = new Plan(deep(unzip('high.gz'), HIGH.w, HIGH.d), deep(unzip('roof.gz'), HIGH.w, HIGH.d), thin(unzip('road.gz'), FINE.w, FINE.d), thin(unzip('shore.gz'), FINE.w, FINE.d))
const free = (x: number, z: number) => plan.coast(x, z) > 1 && plan.kerb(x, z) < -0.2
const MAKES: Make[] = [{ long: 4.7, v: 11, acc: 1.8 }, { long: 7.1, v: 10, acc: 1.3 }, { long: 12.1, v: 8.5, acc: 0.9, big: true }]
const dice = (n = 7) => () => { n = (n * 16807) % 2147483647; return n / 2147483647 }
/** a stretch of town, run for some minutes */
function town(x: number, z: number, minutes: number, each: (f: Flow, t: number) => void, on: { x: number; z: number; r: number }[] = []) {
  const r = dice(), f = new Flow(W, MAKES, r), pick = () => (r() < 0.75 ? 0 : r() < 0.5 ? 1 : 2); f.fill(x, z, 260, 90, pick, () => true, 900)
  for (let i = 0; i < minutes * 60 * 20; i++) { f.step(0.05, on); if (i % 20 === 0) { f.thin(x, z, 320); f.fill(x, z, 260, 90, pick, (u, _, v) => Math.hypot(u - x, v - z) > 180) } each(f, i / 20) }
  return f
}
const PLACES: [string, number, number][] = [['along the main road north of the harbour', 80, -520], ['in the streets round the night market', -100, -1300], ['on the island', -1400, 1300], ['further east on the island', 1200, 1900]]

for (const [name, x, z] of PLACES) test(`traffic ${name}: moves, keeps apart and does not jump`, () => {
  const was = new Map<number, [number, number]>(); let jumps = 0, hits = 0, looks = 0, moved = 0, n = 0, most = 0
  const f = town(x, z, 3, (g, t) => {
    for (const c of g.riders) { const p = was.get(c.id); if (p && Math.hypot(c.x - p[0], c.z - p[1]) > 1.2) jumps++; was.set(c.id, [c.x, c.z]) }
    if (t % 1 || t < 20) return
    most = Math.max(most, g.riders.length); for (const c of g.riders) { n++; if (c.v > 0.5) moved++ }
    for (let i = 0; i < g.riders.length; i++) for (let j = i + 1; j < g.riders.length; j++) { const a = g.riders[i], b = g.riders[j]; if (Math.hypot(a.x - b.x, a.z - b.z) > 14 || Math.abs(a.y - b.y) > 3) continue; looks++; if (touch(a, MAKES[a.make].long, b, MAKES[b.make].long)) hits++ }
  })
  console.log(`  ${name}: ${most} at most, ${((moved / n) * 100).toFixed(0)}% on the move, ${hits} of ${looks} close pairs touch, ${jumps} jumps, ${f.riders.length} at the end`)
  assert.ok(most > 12, 'somebody drives'); assert.ok(moved / n > 0.45, 'they get on'); assert.ok(hits / Math.max(1, looks) < 0.03, 'they keep apart'); assert.ok(jumps < 5, 'nobody jumps')
})
/** do two boxes touch? */
interface Box { x: number; z: number; dx: number; dz: number }
function touch(a: Box, la: number, b: Box, lb: number) {
  const ax = [[a.dx, a.dz], [-a.dz, a.dx], [b.dx, b.dz], [-b.dz, b.dx]], w = 0.85, x = b.x - a.x, z = b.z - a.z
  return ax.every(([u, v]) => Math.abs(x * u + z * v) < (la / 2 - 0.2) * Math.abs(a.dx * u + a.dz * v) + w * Math.abs(-a.dz * u + a.dx * v) + (lb / 2 - 0.2) * Math.abs(b.dx * u + b.dz * v) + w * Math.abs(-b.dz * u + b.dx * v))
}
test('everybody keeps to the left, and one way streets are driven one way', () => {
  town(80, -520, 1, (f) => { for (const c of f.riders) { const r = W.roads[c.road]; assert.ok(!r.way || (r.way === 1) === c.forth, 'against a one way street'); if (c.over || r.way) continue
    // the middle of the road lies to the right of whoever drives on the left
    let d = 1e9, side = 0; for (let k = 3; k < r.p.length; k += 3) { const u = r.p[k] - r.p[k - 3], v = r.p[k + 2] - r.p[k - 1], q = Math.max(0, Math.min(1, ((c.x - r.p[k - 3]) * u + (c.z - r.p[k - 1]) * v) / (u * u + v * v || 1))), x = r.p[k - 3] + u * q - c.x, z = r.p[k - 1] + v * q - c.z; if (Math.hypot(x, z) < d) { d = Math.hypot(x, z); side = -c.dz * x + c.dx * z } }
    assert.ok(side > -0.3, `on the wrong side by ${side.toFixed(2)} m`) } })
})
test('a car stops for somebody in the road, and drives on when he has gone', () => {
  const f = new Flow(W, MAKES, dice(3)), road = W.roads.findIndex((r) => r.half > 5 && r.long > 120), c = f.add(0, road, W.roads[road].way !== 2, 0, 10)!, p = f.spot(road, c.forth, 0, 70)
  for (let i = 0; i < 400; i++) f.step(0.05, [{ x: p.x, z: p.z, r: 0.5 }])
  assert.ok(c.v < 0.1 && c.s < 68, `stands at ${c.s.toFixed(1)}`); for (let i = 0; i < 100; i++) f.step(0.05); assert.ok(c.v > 3, 'and goes on')
})

test('whoever crosses when the road is free is not run over', () => {
  for (const [x, z] of [[80, -520], [-100, -1300], [1200, 1900]] as const) {
    const n = web(W, x, z, 150, free), r = dice(11), out: { x: number; z: number; r: number; a: [number, number]; b: [number, number]; k: number }[] = []; let over = 0, touched = 0, asked = 0
    town(x, z, 4, (f, t) => {
      if (t < 15) return
      if (r() < 0.12) { const o = n.over[Math.floor(r() * n.over.length)]; asked++; if (f.walk(o.road, o.node, n.nodes[o.a], n.nodes[o.b]) && (o.twin === undefined || f.walk(o.twin, o.there!, n.nodes[o.a], n.nodes[o.b]))) { const [a, b] = r() < 0.5 ? [o.a, o.b] : [o.b, o.a]; out.push({ x: 0, z: 0, r: BERTH, a: n.nodes[a], b: n.nodes[b], k: 0 }); over++ } }
      for (let i = out.length; i--;) { const p = out[i], l = Math.hypot(p.b[0] - p.a[0], p.b[1] - p.a[1]); if (!p.x || !f.wary(p.x, p.z, (p.b[0] - p.a[0]) / l, (p.b[1] - p.a[1]) / l)) p.k += (1.9 * 0.05) / l; if (p.k >= 1) { out.splice(i, 1); continue } p.x = p.a[0] + (p.b[0] - p.a[0]) * p.k; p.z = p.a[1] + (p.b[1] - p.a[1]) * p.k
        if (f.riders.some((c) => { const u = p.x - c.x, v = p.z - c.z; return c.v > 1 && Math.abs(u * c.dx + v * c.dz) < MAKES[c.make].long / 2 + 0.2 && Math.abs(u * c.dz - v * c.dx) < 1.1 })) { touched++; out.splice(i, 1) } }
    }, out)
    console.log(`  ${over} crossed of ${asked} who wanted to, ${touched} touched`); assert.ok(over > 40, 'they get over'); assert.equal(touched, 0, 'somebody was hit')
  }
})
