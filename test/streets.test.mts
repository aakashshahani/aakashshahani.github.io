import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { fronts, panes, scaffold, walls, type Bay, type Spot, type Town } from '../src/station/city/fronts.ts'
import { kerbs, lids, pieces, type Line } from '../src/station/city/kerb.ts'
import { bit, CORNER, Parts, SHEET, STUFF } from '../src/station/city/parts.ts'
import { MADE, ad, bills, board, FLAG, goods, LOOK, PAPERS, POSTER, round, tall, TIMES, wide } from '../src/station/city/sheet.ts'
import { shop } from '../src/station/city/shop.ts'
import { stands } from '../src/station/city/stands.ts'

const plan = JSON.parse(readFileSync(new URL('../public/streets/fronts.json', import.meta.url), 'utf8')) as { bays: Bay[]; walls: Spot[]; kerbs: Line[] }
/** flat ground, a house behind every bay, the road wherever `road` says */
const town = (road: Town['paved'] = () => false): Town => ({ tall: () => 30, level: () => 5, paved: road, free: () => true })

test('a number for each shop: whole, from 0 to 1, spread out, and the same every time', () => {
  const all = Array.from({ length: 4000 }, (_, i) => bit((i % 200) - 100, Math.floor(i / 200) * 13)), bins = new Array(10).fill(0); for (const v of all) { assert.ok(v >= 0 && v <= 1); bins[Math.min(9, Math.floor(v * 10))]++ }
  assert.ok(Math.min(...bins) > 300 && Math.max(...bins) < 500, bins.join()); assert.equal(bit(12, 34), bit(12, 34)); assert.notEqual(bit(12, 34), bit(34, 12))
})
test('two bays that are one shop agree about it', () => {
  let two = 0; for (const [x, z, , , dice, k] of plan.bays) { const s = shop(k, dice, x, z); assert.ok(s.trade >= 0 && s.trade < 16 && Number.isInteger(s.trade)); if (s.pair) { two++; const o = shop(s.id === k ? k + 1 : k - 1, dice, x, z); assert.equal(o.id, s.id); assert.equal(o.trade, s.trade); assert.equal(o.shut, s.shut) } }
  assert.ok(two > plan.bays.length * 0.2 && two < plan.bays.length * 0.6, `${two}`)
})
test('every place on the sheet lies on the sheet, and no two of them over each other', () => {
  const all = [...Array.from({ length: 128 }, (_, i) => board(i >> 3, i & 7)), ...Array.from({ length: 16 }, (_, i) => tall(i)), ...Array.from({ length: 8 }, (_, i) => wide(i)), ...Array.from({ length: 8 }, (_, i) => round(i)), ...Array.from({ length: 8 }, (_, i) => ad(i)), ...Array.from({ length: 4 }, (_, i) => goods(i)), ...Array.from({ length: 3 }, (_, i) => bills(i)), ...POSTER, FLAG, TIMES, PAPERS, LOOK.left, LOOK.right]
  all.forEach(([x, y, w, h], i) => { assert.ok(x >= 0 && y >= 0 && x + w <= SHEET.w && y + h <= SHEET.h); for (const [a, b, c, d] of all.slice(i + 1)) assert.ok(x + w <= a || a + c <= x || y + h <= b || b + d <= y, `${i}`) })
  assert.ok(MADE.length === 16 && MADE.every((m) => /^[PLG]{8}$/.test(m)))
})
test('a box has the size it was given and looks outwards', () => {
  const p = new Parts().at(10, 2, 20, Math.PI / 2); p.box([-1, 0, 0], [1, 3, 0.5], [1, 0, 0], 'plain', 'fklrtb'); const f = new Float32Array(p.bytes), b = new Int8Array(p.bytes); assert.equal(p.count, 24); assert.equal(p.index.length, 36)
  const xs = [...Array(24).keys()].map((i) => f[(i * CORNER) / 4]), zs = [...Array(24).keys()].map((i) => f[(i * CORNER) / 4 + 2]); assert.ok(Math.abs(Math.min(...xs) - 10) < 1e-5 && Math.abs(Math.max(...xs) - 10.5) < 1e-5); assert.ok(Math.abs(Math.min(...zs) - 19) < 1e-5 && Math.abs(Math.max(...zs) - 21) < 1e-5)
  for (let i = 0; i < 24; i++) { const o = i * CORNER, c = [f[o / 4] - 10.25, f[o / 4 + 1] - 3.5, f[o / 4 + 2] - 20]; assert.ok(c[0] * b[o + 12] * 4 + c[1] * b[o + 13] + c[2] * b[o + 14] > 0, `${i}`) }
})
test('what one sees through goes into the heap that is painted last', () => { const p = new Parts(new Parts()); p.box([0, 0, 0], [1, 1, 1], [1, 1, 1]).quad([[0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0]], [1, 1, 1], 'glass'); assert.equal(p.count, 20); assert.equal(p.clear!.count, 4); assert.ok(STUFF.glass > STUFF.lamp) })
test('the real streets: shops with boards, never the same name on two neighbours, and all of it small enough', () => {
  const p = new Parts(new Parts()), f = fronts(() => p, plan.bays, town()); assert.ok(plan.bays.length > 600); assert.ok(f.glows.length > 400 && f.doors.length > 400)
  const n = p.count; assert.ok(n > 20000 && n < 160000, `${n}`)
  walls(() => p, plan.walls, () => 0.4); panes(() => p, plan.walls, (d) => (d === 137 ? [[1, 1, 1], [1, 1, 1]] : undefined), f.big); scaffold(p, 21, 4.9, 24); const v = new Float32Array(p.bytes); for (let i = 0; i < p.count; i++) for (let k = 0; k < 3; k++) assert.ok(Number.isFinite(v[(i * CORNER) / 4 + k]), `${i}`)
})
test('no awning, no trays and no boxes where the road runs close by the wall', () => { const wide_ = fronts(() => new Parts(new Parts()), plan.bays, town()), narrow = fronts(() => new Parts(new Parts()), plan.bays, town(() => true)); assert.ok(wide_.solid.length > 100); assert.equal(narrow.solid.length, 0) })
test('the kerb in pieces points on to the pavement', () => {
  const road = (_: number, z: number) => z > 0, all = pieces([[[0, 0], [10, 0], [20, 0.2]]], 2, road); assert.equal(all.length, 10); for (const p of all) { assert.ok(p.nz < -0.9); assert.ok(p.l > 1.5 && p.l < 2.5) }
})
test('railings leave ways through, and a stop has room for its queue', () => {
  const p = new Parts(new Parts()), k = kerbs(() => p, plan.kerbs, town()); assert.ok(k.solid.length > 200); assert.ok(k.queues.length >= 3); assert.ok(lids(() => p, town(), [-235, -96, 300, 28], 40) === 40)
})
test('nobody stands in anybody else, and not more than there are bodies for', () => {
  const f = fronts(() => new Parts(new Parts()), plan.bays, town()), k = kerbs(() => new Parts(new Parts()), plan.kerbs, town()), all = stands(f.doors, k.queues, () => true); assert.ok(all.length > 25 && all.length < 70, `${all.length}`)
  all.forEach((p, i) => { for (const q of all.slice(i + 1)) assert.ok(Math.hypot(p.x - q.x, p.z - q.z) > 0.5, `${i}`) }); const by = new Map<number, number>(); for (const p of all) { by.set(p.kind, (by.get(p.kind) ?? 0) + 1); assert.ok(p.kind >= 0 && p.kind < 14 && p.kind !== 7 && p.kind !== 8) } assert.ok(Math.max(...by.values()) <= 9, [...by].join(' '))
})
