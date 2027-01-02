// The big map: how its files are unpacked, which squares are had, the way in, and that every file its lists name is there and fits the budget
import assert from 'node:assert/strict'
import { existsSync, readdirSync, statSync } from 'node:fs'
import { test } from 'node:test'
import { gunzipSync } from 'node:zlib'
import { approach, beside, KEYS, LONG } from '../src/station/city/big/approach.ts'
import { nearWater } from '../src/station/city/shore.ts'
import { BIG, brink, deep, FINE, HIGH, lanes, onward, Plan, thin, trees, ways } from '../src/station/city/big/plan.ts'
import { away, cell, parts, quarter, wanted, weight, type Square } from '../src/station/city/big/squares.ts'
import { bytes, read } from './kit.mts'

const unzip = (f: string) => new Uint8Array(gunzipSync(bytes(`public/city/big/${f}`)))
const json = <T,>(f: string) => JSON.parse(read(`public/city/big/${f}`)) as T
const plan = new Plan(deep(unzip('high.gz'), HIGH.w, HIGH.d), deep(unzip('roof.gz'), HIGH.w, HIGH.d), thin(unzip('road.gz'), FINE.w, FINE.d), thin(unzip('shore.gz'), FINE.w, FINE.d))
const far = json<Square[]>('far.json'), near = json<Square[]>('near.json'), sheets = json<string[]>('sheets.json')

test('rows kept as steps come back as they were', () => {
  const v = [5, 70, 3, 60000, 0, 65535], d = v.map((q, i) => (q - (i % 3 ? v[i - 1] : 0)) & 0xffff)
  assert.deepEqual([...deep(new Uint8Array([...d.map((q) => q & 255), ...d.map((q) => q >> 8)]), 3, 2)], v)
  assert.deepEqual([...thin(new Uint8Array([10, 255, 250, 1, 1, 1]), 3, 2)], [10, 9, 3, 1, 2, 3]); assert.throws(() => deep(new Uint8Array(3), 3, 2))
})
test('of a square only what nobody else draws is drawn', () => {
  const g: Square['g'] = [[0, 0, 0, 30], [0, 1, 30, 12], [1, 0, 42, 60], [3, 0, 102, 9]]
  assert.deepEqual(parts(g, () => false, 0), [{ start: 0, count: 111 }]); assert.deepEqual(parts(g, () => false, 1), [{ start: 0, count: 30 }, { start: 42, count: 69 }])
  assert.deepEqual(parts(g, (k) => k === 1, 0), [{ start: 0, count: 42 }, { start: 102, count: 9 }]); assert.equal(parts(g, () => true, 0).length, 0)
  assert.deepEqual(cell('n-3_12'), [-3, 12]); assert.equal(quarter([-2, 1], 3), 'n-3_3')
})
test('near squares: the closest first, and never more than there is room for', () => {
  const all = [{ id: 'a', far: 400, size: 5 }, { id: 'b', far: 0, size: 6 }, { id: 'c', far: 100, size: 4 }, { id: 'd', far: 900, size: 1 }]
  assert.deepEqual([...wanted(all, 620, 100)], ['b', 'c', 'a']); assert.deepEqual([...wanted(all, 620, 12)], ['b', 'c'])
  assert.equal(away({ lo: [0, 0, 0], hi: [10, 10, 10] }, 13, 5, 14), 5); assert.equal(away({ lo: [0, 0, 0], hi: [10, 10, 10] }, 3, 5, 4), 0)
})
test('cars keep to the left of the road and never turn back or against a one way street', () => {
  for (const l of lanes(5, 0)) assert.ok(l > 0 && l < 5); assert.equal(lanes(1.5, 0).length, 1); assert.ok(lanes(6, 1).some((l) => l < 0))
  const w = ways(unzip('ways.gz')); let stuck = 0, ends = 0
  w.roads.forEach((r, i) => { for (const forth of [true, false]) { if (r.way && (r.way === 1) !== forth) continue; const next = onward(w, i, forth), node = forth ? r.b : r.a; ends++; if (!next.length) stuck++; for (const q of next) { const o = w.roads[q.road]; assert.notEqual(q.road, i); assert.equal(q.forth ? o.a : o.b, node); assert.ok(!o.way || (o.way === 1) === q.forth) } } })
  assert.ok(w.roads.length > 400); assert.ok(stuck / ends < 0.35, `${stuck} of ${ends} ends lead nowhere`)
  // the roads are where the ground is painted as road; the painted ground is older and coarser, and leaves out lanes on the hills
  let on = 0, all = 0; for (const r of w.roads) if (!r.bridge) for (let i = 0; i < r.p.length; i += 3) { all++; if (plan.kerb(r.p[i], r.p[i + 2]) > -1) on++ } assert.ok(on / all > 0.78, `${on} of ${all}`)
})
test('the ground is as high as it really is', () => {
  assert.ok(Math.abs(plan.level(-2386, 2040) - 396) < 40, String(plan.level(-2386, 2040))) // the lookout on the hill
  assert.ok(plan.level(0, -400) > 3 && plan.level(0, -400) < 12); assert.ok(plan.coast(-300, 600) < 0); assert.equal(plan.level(-300, 600), -3) // the middle of the harbour
  assert.ok(Math.abs(plan.top(-1158, -942) - 487) < 8, String(plan.top(-1158, -942))) // the tallest tower of all, 484 m
  assert.equal(plan.level(9999, 0), -3)
})
test('where the map ends the made up land begins', () => {
  assert.equal(brink(0, -400)[2], 0); assert.deepEqual(brink(0, 2990), [0, 2884, 106]); assert.ok(brink(-2300, -1500)[2] > 300)
  for (let x = -1900; x < 2500; x += 100) assert.ok(plan.level(x, -2480) > 0 || plan.coast(x, -2480) < 0) // up to its edge there is ground or water
})
test('trees stand on dry land', () => { const t = trees(unzip('tree.gz')); let wet = 0; assert.ok(t.length / 3 > 5000); for (let i = 0; i < t.length; i += 3) { if (plan.coast(t[i], t[i + 1]) < -2) wet++; assert.ok(t[i + 2] > 1 && t[i + 2] < 40) } assert.ok(wet < t.length / 3 / 200, String(wet)) })
test('the way in: from the sky to the water without a jump, over every roof, at rest at the end', () => {
  let was = approach(0), last = 0; assert.deepEqual(was.p, KEYS[0][1])
  for (let t = 0.05; t <= LONG; t += 0.05) { const q = approach(t), v = Math.hypot(q.p[0] - was.p[0], q.p[1] - was.p[1], q.p[2] - was.p[2]) / 0.05; if (t > 0.1) assert.ok(Math.abs(v - last) < 30, `a jerk at ${t.toFixed(2)}`); last = v; was = q
    let top = 0; for (let a = 0; a < 8; a++) top = Math.max(top, plan.top(q.p[0] + 12 * Math.cos(a), q.p[2] + 12 * Math.sin(a))); assert.ok(q.p[1] > top + 6, `at ${t.toFixed(2)} s ${q.p[1].toFixed(0)} m high over something of ${top.toFixed(0)} m`) }
  assert.ok(last < 12); assert.deepEqual(approach(99).p.map(Math.round), KEYS[KEYS.length - 1][1]); assert.equal(Math.round(beside(KEYS[2][1][0], KEYS[2][1][2])), 0)
})
test('every file the lists name is there, and there is none too many', () => {
  const want = new Set(['far.json', 'near.json', 'sheets.json', 'ground.ktx2', 'high.gz', 'roof.gz', 'road.gz', 'shore.gz', 'tree.gz', 'ways.gz', ...sheets.map((s) => `g${s}.ktx2`), ...[...far, ...near].flatMap((q) => [`${q.id}.hk`, `${q.id}.ktx2`])])
  for (const f of want) assert.ok(existsSync(`public/city/big/${f}`), f); assert.deepEqual(readdirSync('public/city/big').filter((f) => !want.has(f)), [])
  for (const q of near) { const [x, z] = cell(q.id); assert.ok(far.some((f) => f.id === `f${x >> 1}_${z >> 1}`), q.id) }
  for (const q of [...far, ...near]) assert.equal(q.g.reduce((n, p) => n + p[3], 0), q.ni, q.id)
})
test('it all stays within the download and the memory it was given', () => {
  const size = (f: string) => statSync(`public/city/big/${f}`).size, all = readdirSync('public/city/big').reduce((n, f) => n + size(f), 0) / 1e6
  assert.ok(all < 72, `${all.toFixed(1)} MB in all`)
  // the walls from close by come only where he goes: what stands round any one spot
  const heavy = near.map((q) => [q, size(`${q.id}.hk`) + size(`${q.id}.ktx2`)] as const); let most = 0
  for (let x = BIG.x; x < BIG.x + BIG.w; x += 125) for (let z = BIG.z; z < BIG.z + BIG.d; z += 125) most = Math.max(most, heavy.reduce((n, [q, m]) => { const [i, j] = cell(q.id); return n + (Math.hypot(Math.max(i * 250 - x, 0, x - i * 250 - 250), Math.max(j * 250 - z, 0, z - j * 250 - 250)) < 200 ? m : 0) }, 0) / 1e6)
  assert.ok(most > 1 && most < 5, `${most.toFixed(1)} MB round one spot`)
  const maps = ['far.json', 'near.json', 'sheets.json', 'ground.ktx2', 'high.gz', 'roof.gz', 'road.gz', 'shore.gz', 'tree.gz', 'ways.gz'].reduce((n, f) => n + size(f), 0) / 1e6
  assert.ok(maps < 5, `maps ${maps.toFixed(1)} MB`)
  const looks = far.reduce((n, q) => n + weight(q), 0) / 1e6; assert.ok(looks < 60, `the far look takes ${looks.toFixed(0)} MB on the card`)
})

test('the famous towers wear their own lights on the big map too, from close by and from afar', () => {
  const s = read('src/station/city/big/front.ts'), shaders = s.split(/const (?:NEAR|FAR)_F = /).slice(1)
  assert.equal(shaders.length, 2); for (const f of shaders) { assert.ok(f.includes('${FAMOUS}')); assert.match(f, /glow \+= famous\(/) }
  // the places the lights are tied to lie on the map
  const at = [...read('src/station/city/famous.ts').matchAll(/vec[23]\( (-\d+\.0), (-?\d+\.0)(?:, \d+\.0)? \)/g)].map((m) => [+m[1], +m[2]])
  assert.ok(at.length >= 5); for (const [x, z] of at) assert.ok(x > BIG.x && x < BIG.x + BIG.w && z > BIG.z && z < BIG.z + BIG.d, `${x}, ${z}`)
})

test('no simple tree of the map stands in front of the lookout or the ferry, which have their own', () => {
  assert.match(read('src/station/city/big/big.ts'), /groves\.step\([^)]*, own \? 60 : 0\)/)
  assert.match(read('src/station/city/big/groves.ts'), /if \(bare && Math\.hypot\(a\[i\] - x, a\[i \+ 1\] - z\) < bare\) continue/)
})

test('shaders are asked for the way they will be used, and the crowd waits until the flight has begun', () => {
  assert.match(read('src/station/city/big/big.ts'), /this\.e\.ahead\('city', m\)/) // for the film's own target, or they would be built twice
  const quarter = read('src/station/abroad.ts'), raised = quarter.indexOf("await this.open('city'")
  assert.ok(raised > 0 && quarter.indexOf('void streets(spot, ok)') > raised)
  assert.match(read('src/station/StationHome.tsx'), /far\.city\.painted, far\.city\.peopled/) // without a flight the people are waited for
})

test('wherever he walks freely it says how, until his first step', () => {
  const home = read('src/station/StationHome.tsx'), free = home.match(/const FREE = \[(.+)\]/)![1]
  for (const place of ['city', 'night', 'market', 'court', 'peak']) assert.ok(free.includes(`'${place}'`), place)
  assert.match(home, /!walked && \(roam \|\| \(lined && !shop && !onWay && FREE\.includes\(stage\)\)\)/)
  assert.match(read('src/station/places.css'), /\.st-keys:not\(\.how\)/) // it stands at the top: the line at the bottom must not push it onto the buttons
})
test('the sea far off shows the sky of now, not the last picture that was painted of it', () => {
  const near = (x: number, z: number, y = 0) => nearWater((u, v) => plan.coast(u, v), x, z, y)
  assert.ok(near(-100, 120), 'the harbour front'); assert.ok(near(-1060, 920), 'the piers on the island'); assert.ok(near(64, -900, 60), 'from a helicopter')
  assert.ok(!near(64, -900), 'in the middle of Nathan Road'); assert.ok(!near(-1626, 1700), 'up in the lanes')
})
