// The streets on the island: their maps read back, and where the cars, the taxi and the people are sent
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { gunzipSync } from 'node:zlib'
import { beat, bore, inTube, ISLE, LANDING, MARGIN, off, TUBE, within } from '../src/station/city/isle-map.ts'
import { beside, deep, every, Ground, kept, meets, pages, round, type Pt } from '../src/station/city/quarter-map.ts'

const file = (f: string) => new Uint8Array(gunzipSync(readFileSync(new URL(`../public/city/isle/${f}`, import.meta.url)))), { w, d } = ISLE
const g = new Ground(deep(file('walk.gz'), w * 2, d * 2), deep(file('tall.gz'), w, d), pages(file('kerb.gz'), w * 2, d * 2, 2), ISLE, [MARGIN, MARGIN, MARGIN, MARGIN]), b = beat()
const lanes = b.lanes.map((l) => (l.tram ? l.p : kept(l.p, (x, z) => g.kerb(x, z), 1.5, (x, z) => within(x, z, 2)))), shut = (x: number, z: number) => !!(g.at(x, z) & 0x8000)

g.clear(lanes)

test('maps kept as steps from dot to dot come back, and one of the wrong size is refused', () => {
  const v = [5, 9, 3, 60000, 2, 700], b16 = new Uint8Array(12); for (let z = 0; z < 2; z++) for (let x = 0; x < 3; x++) { const i = z * 3 + x, s = (v[i] - (x ? v[i - 1] : 0)) & 0xffff; b16[i] = s & 255; b16[6 + i] = s >> 8 }
  assert.deepEqual([...deep(b16, 3, 2)], v); assert.deepEqual([...pages(new Uint8Array([1, 1, 7, 255]), 2, 1, 2)], [1, 7, 2, 6])
  assert.throws(() => deep(b16, 4, 2)); assert.throws(() => pages(b16, 4, 2, 2))
})

test('a line beside another keeps its distance, on the left of the way it goes', () => {
  const p: Pt[] = [[0, 0], [100, 0], [100, 100]]
  assert.deepEqual(beside([[0, 0], [10, 0]], 2), [[0, -2], [10, -2]], 'eastward, left is north')
  for (const q of every(beside(p, 3), 5)) assert.ok(Math.abs(Math.min(...every(p, 0.5).map((s) => Math.hypot(s.x - q.x, s.z - q.z))) - 3) < 0.6)
  const r = round(p); assert.ok(r.every(([x, z]) => Math.hypot(x - 100, z) > 2), 'the corner is cut'); assert.equal(meets(p, [[50, -20], [50, 20]])![0] < 50, true); assert.equal(meets(p, [[0, 50], [10, 50]]), null)
})

test('the ground is level enough to walk on, and nobody can leave by its edge', () => {
  let n = 0; for (let z = ISLE.z + 20; z < ISLE.z + d - 20; z += 3) for (let x = ISLE.x + 20; x < ISLE.x + w - 20; x += 3) if (!shut(x, z)) { n++; assert.ok(g.level(x, z) > -2 && g.level(x, z) < 80, `${x}, ${z}: ${g.level(x, z)} m`) }
  assert.ok(n * 9 > 250000, `${n * 9} square metres of open ground`)
  for (let k = 0; k < w; k += 7) assert.ok(shut(ISLE.x + k, ISLE.z + 3) && shut(ISLE.x + k, ISLE.z + d - 3)); assert.ok(shut(0, 0)); assert.equal(off(ISLE.x + 5, ISLE.z + 5), 0); assert.equal(off(ISLE.x - 30, ISLE.z - 40), 50)
})

test('every lane lies on the road and goes through no wall', () => {
  lanes.forEach((p, i) => {
    const q = every(p, 2).filter((s) => within(s.x, s.z, 16)), out = q.filter((s) => g.kerb(s.x, s.z) < 0.4), hit = q.filter((s) => shut(s.x, s.z) && s.x < -1020), say = (l: typeof q) => l.slice(0, 6).map((s) => `${Math.round(s.x)},${Math.round(s.z)}`).join(' ')
    assert.ok(q.length > 200, `lane ${i} is ${q.length * 2} m long`); assert.ok(hit.length === 0, `lane ${i} goes through ${say(hit)}`); assert.ok(out.length <= q.length * 0.03, `lane ${i} leaves the road for ${out.length * 2} m at ${say(out)}`)
  })
})

test('the taxi waits on the road, the helicopter comes down beside it, and people cross from pavement to pavement', () => {
  const { x, z } = b.stand; for (const s of [-2.3, 0, 2.3]) assert.ok(!shut(x + s * Math.cos(b.stand.a), z - s * Math.sin(b.stand.a)) && g.kerb(x + s * Math.cos(b.stand.a), z - s * Math.sin(b.stand.a)) > 0.3)
  assert.ok(g.kerb(...LANDING) < -1 && !shut(...LANDING))
  for (const way of b.zebra) { assert.ok(way.length > 1); for (const q of [way[0], way[way.length - 1]]) assert.ok(g.kerb(...q) < -0.2 && !shut(...q), `${q} is not on the pavement: ${g.kerb(...q)}`); assert.ok(every(way, 1).some((s) => g.kerb(s.x, s.z) > 2)) }
})

test('in the tunnel the taxi keeps left with a lane to itself, and starts well inside', () => {
  for (const way of [1, -1] as const) {
    const { lanes: [l], stand: q } = bore(way), [a, b] = [l.p[0], l.p[l.p.length - 1]]
    assert.ok(Math.sign(b[1] - a[1]) === way && Math.abs(-Math.sin(q.a) - way) < 1e-9, 'both the same way'); assert.ok((q.x - TUBE.x) * way > 0, 'left of the middle'); assert.ok(Math.abs(l.p[0][0] - q.x) > 3.5)
    assert.ok(q.z > TUBE.from && q.z < TUBE.to && inTube(q.x, q.z)); for (const e of l.p) assert.ok(inTube(...e))
  }
})

test('where two ways cross, each knows from where to where, and waits before it', () => {
  assert.equal(b.cross.length, 2); for (const c of b.cross) { const sides = new Set(Object.values(c).map((v) => v[2])); assert.equal(sides.size, 2); for (const [i, [from, to]] of Object.entries(c)) { assert.ok(from < to && to - from < 80, `lane ${i} is ${to - from} m in the crossing`); assert.ok(b.lanes[+i].stop.some((s) => s <= from)) } }
})

test('where one line comes near another is found without looking at every metre, and is the same', () => {
  const slow = (a: Pt[], c: Pt[], wide: number) => { const near = every(a, 1).filter((s) => every(c, 1).some((t) => Math.hypot(s.x - t.x, s.z - t.z) < wide)).map((s) => s.s); return near.length ? [near[0], near[near.length - 1]] : null }
  const a: Pt[] = [[0, 0], [60, 10], [90, 80], [20, 120], [0, 60]], lines: Pt[][] = [[[30, -40], [30, 140]], [[-20, 60], [120, 60]], [[200, 0], [200, 90]], [[0, 4], [60, 14], [140, 14]]]
  for (const c of lines) for (const wide of [2, 3, 8]) assert.deepEqual(meets(a, c, wide), slow(a, c, wide))
})
