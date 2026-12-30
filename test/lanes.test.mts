// The harbour front's lanes: on the road, on the left, the way the Transport Department has them, and each knows where it meets another
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { gunzipSync } from 'node:zlib'
import * as THREE from 'three'
registerHooks({ resolve: (what, from, next) => { try { return next(what, from) } catch (e) { if (what.startsWith('.')) return next(`${what}.ts`, from); throw e } } })
const { LANES, CROSS } = await import('../src/station/city/cars.ts')

// the picture of roads, a quarter of a metre to a dot: how far inside the road each is
const W = 1152 * 4, D = 376 * 4, packed = gunzipSync(readFileSync(new URL('../public/city/mask.gz', import.meta.url))), road = new Uint8Array(W * D)
for (let j = 0; j < D; j++) for (let i = 0, v = 0; i < W; i++) road[j * W + i] = v = (v + packed[j * W + i]) & 255
const inside = (x: number, z: number) => (road[Math.floor((z + 160) * 4) * W + Math.floor((x + 560) * 4)] - 128) / 127 * 4
const lines = LANES.map((l) => { const c = new THREE.CatmullRomCurve3(l.p.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal'); c.arcLengthDivisions = 600; return c.getSpacedPoints(Math.ceil(c.getLength())) })

test('every lane lies on the road, as far as the harbour front has one', () => {
  lines.forEach((l, i) => { const out = l.filter((q) => q.z > -96 && q.x > -230 && q.x < 420 && inside(q.x, q.z) < 0.8); assert.ok(out.length <= 3, `lane ${i} leaves it at ${out.slice(0, 5).map((q) => `${q.x.toFixed(0)}, ${q.z.toFixed(0)}`).join('; ')}`) })
})

test('they keep left: whoever comes the other way is on the right', () => {
  // eastwards along the north side of the water road, westwards along the south
  const at = (i: number, x: number) => lines[i].find((q) => Math.abs(q.x - x) < 0.8 && Math.abs(q.z) < 40)!
  for (const x of [20, 60, 130, 200]) for (const a of [0, 1]) for (const b of [2, 3]) assert.ok(at(a, x).z < at(b, x).z, `at ${x}`)
  // down to the harbour on the east side of each road, up on the west
  const on = (i: number, z: number, x: number) => lines[i].find((q) => Math.abs(q.z - z) < 0.8 && Math.abs(q.x - x) < 25)!
  for (const z of [-110, -90, -60, -40]) { assert.ok(on(0, z, -80).x > on(2, z, -90).x + 6, `the drive by the old police houses at ${z}`); assert.ok(on(4, z, 100).x > 97, `the road by the hotel at ${z}`) }
  // nobody goes up the road that only comes down
  for (const l of lines) assert.ok(!l.some((q, k) => k && q.x < -180 && q.x > -240 && q.z < -25 && q.z < l[k - 1].z))
})

test('where two lanes meet is where they are said to', () => {
  // every stretch of lane a that lies within a car's width of lane b, from where to where
  const near = (a: number, b: number) => { const runs: [number, number][] = []; lines[a].forEach((q, k) => { if (!lines[b].some((r) => Math.hypot(q.x - r.x, q.z - r.z) < 2)) return; const last = runs[runs.length - 1]; if (last && k - last[1] < 2) last[1] = k; else runs.push([k, k]) }); return runs }
  for (const zone of CROSS) { const ids = Object.keys(zone).map(Number); for (const a of ids) for (const b of ids) if (zone[a][2] !== zone[b][2]) { const [from, to] = zone[a]; assert.ok(near(a, b).some((r) => r[0] >= from - 1 && (r[1] <= to + 1 || (r[1] - r[0] > 100 && r[0] < to))), `lane ${a} meets ${b} at ${near(a, b).join(' and ')}, not ${from} to ${to}`) } }
})
