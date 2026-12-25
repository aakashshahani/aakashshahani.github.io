import test from 'node:test'
import assert from 'node:assert/strict'
import { read } from './kit.mts'
import { CAFE_ORDERS, EXITS, SEATS, STOPS, beenAway, benchBack, hands, hkTime } from '../src/station/stands.ts'

const abroad = read('src/station/abroad.ts')
/** The text of one of abroad.ts's places, from its method to the next. */
const place = (name: string) => { const from = abroad.indexOf(`private async ${name}()`); assert.ok(from > 0, name); return abroad.slice(from, abroad.indexOf('private async ', from + 10) >>> 0) }
const guests = (name: string) => [...place(name).matchAll(/(?:sit|alone)\(\d+, (\d+),/g)].map((m) => Number(m[1]))
const clear = (mine: { x: number; z: number }[], theirs: [number, number][], by: number) => {
  for (const q of mine) for (const [x, z] of theirs) assert.ok(Math.hypot(q.x - x, q.z - z) >= by, `a guest at ${x}, ${z} is on the seat at ${q.x}, ${q.z}`)
}

test('the booth, the stools and the ferry seats left for him are given to no guest', () => {
  // the café lays its seats out side by side, booth by booth, two to a booth
  const cafe = [-1, 1].flatMap((s) => [-3.9, -1.95, 0, 1.95].flatMap((x) => [-1, 1].map((d) => [x + d * 0.66, s * 1.48] as [number, number])))
  const taken = guests('tables'); assert.ok(taken.length >= 7)
  clear(SEATS.cafe, taken.map((i) => cafe[i]), 0.6)
  for (const q of SEATS.cafe) assert.ok(cafe.some(([x, z]) => Math.hypot(q.x - x, q.z - z) < 0.01), 'a seat that is not a bench of a booth')
  // the market's stools: four round each of three folding tables, then four round the mahjong table
  const stools = [[1.35, -3.85], [8.1, -4.0], [7.6, -6.9]].flatMap(([a, b], i) => [0.15, 1.75, 3.3, 4.9].map((q) => [a + Math.cos(q + i) * 0.78, b + Math.sin(q + i) * 0.78] as [number, number]))
  const sat = guests('street').filter((i) => i < 12)
  clear(SEATS.market, sat.map((i) => stools[i]), 0.4)
  for (const q of SEATS.market) assert.ok(stools.some(([x, z]) => Math.hypot(q.x - x, q.z - z) < 0.02), 'a seat that is not a stool')
  // on the ferry: five to a bench, port then starboard, row by row from the bow
  const boat = [0, 1].flatMap((i) => [-1, 1].flatMap((s) => [-1.08, -0.54, 0, 0.54, 1.08].map((x) => [s * 2.15 + x, -6.5 + i * 1.3] as [number, number])))
  clear(SEATS.ferry, guests('boat').filter((i) => i < 20).map((i) => boat[i]), 0.5)
})

test('every seat is reached from where he can walk', () => {
  for (const q of SEATS.cafe) assert.ok(Math.abs(q.in[1]) <= 0.55, 'the aisle of the café')
  for (const q of SEATS.market) assert.ok(Math.abs(q.in[1]) <= 2.35, 'the lane of the market')
  for (const q of SEATS.ferry) assert.ok(Math.abs(q.in[0]) < 0.86, 'the middle way of the ferry')
  for (const list of Object.values(SEATS)) for (const q of list) {
    assert.ok(q.height > 0.4 && q.height < 0.55)
    assert.ok(Math.hypot(q.in[0] - q.x, q.in[1] - q.z) < 1.5, `too far to step from ${q.in} to ${q.x}, ${q.z}`)
  }
})

test('the doors are past where he comes in', () => {
  assert.ok(EXITS.cafe.x < -5.3 && EXITS.cafe.x > -6.0)
  assert.ok(EXITS.floor.z > 9.6 && EXITS.floor.z < 11.3)
})

test('the clock shows Hong Kong time, wherever the visitor is', () => {
  assert.deepEqual(hkTime(new Date(Date.UTC(2026, 11, 25, 4, 30))), [12, 30])
  assert.deepEqual(hkTime(new Date(Date.UTC(2026, 6, 1, 16, 5))), [0, 5]) // no summer time, and midnight is 0
  const at = hands(new Date(Date.UTC(2026, 11, 25, 7, 0)))
  assert.ok(Math.abs(at.hour - Math.PI / 2) < 1e-9 && at.minute === 0, JSON.stringify(at))
})

test('a ferry bench back goes over the seat and ends as the mirror of how it began', () => {
  const a = benchBack(0), m = benchBack(0.5), b = benchBack(1)
  assert.ok(Math.abs(a.y - b.y) < 1e-9 && Math.abs(a.z + b.z) < 1e-9 && a.lean === -b.lean)
  assert.ok(Math.abs(a.y - 0.7) < 0.01 && Math.abs(a.z - 0.258) < 0.01, 'at rest it is where it was built')
  assert.ok(m.y > a.y && Math.abs(m.z) < 1e-9, 'half way it is up over the middle of the seat')
})

test('a place is put back only when he has been away, and every order has its words', () => {
  assert.ok(!beenAway(1000, 1016))
  assert.ok(beenAway(1000, 9000))
  for (const q of CAFE_ORDERS) assert.ok(q.zh && q.en && q.act.startsWith('Order '))
  assert.match(STOPS.find((q) => q.id === 'tea')!.note, /over ice/)
})
