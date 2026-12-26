// The way from the flat to the harbour front: the lift, and the maps of the footbridge by the water
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { gunzipSync } from 'node:zlib'
import { ajar, BUTTON, CAR, HALL, LIFTS, outside, TIMES } from '../src/station/lobbyplan.ts'
import { aloft, along, between, moved, unpack, within } from '../src/station/ways.ts'
import { bytes, files, read } from './kit.mts'

const m = unpack(new Uint8Array(gunzipSync(bytes('public/city/east/ways.gz'))))
const cell = (x: number, z: number) => m.walk[Math.floor((z - m.z) * 2) * m.w * 2 + Math.floor((x - m.x) * 2)]
const free = (x: number, z: number) => !(cell(x, z) & 0x8000), high = (x: number, z: number) => (cell(x, z) & 0x7fff) / 200 - 5

test('the lift is only entered through open doors, and not left while they are shut', () => {
  assert.equal(outside(BUTTON.from[0], BUTTON.from[1], false), 0)
  const steps = Array.from({ length: 60 }, (_, i) => -0.4 - (i / 59) * 1.5)
  assert.ok(steps.every((z) => outside(LIFTS[0], z, true) === 0), 'a clear way in')
  assert.ok(steps.some((z) => outside(LIFTS[0], z, false) > 0), 'shut doors stop him')
  assert.ok(outside(LIFTS[0], -0.5, false, true) > 0 && outside(LIFTS[0], (CAR.z0 + CAR.z1) / 2, false, true) === 0)
  assert.ok(steps.some((z) => outside(LIFTS[1], z, true) > 0), 'the second lift stays shut')
  assert.ok(outside(HALL.long + 1, 0, true) > 0)
})
test('the doors move from shut to open and stay there', () => {
  assert.equal(ajar(-1), 0); assert.equal(ajar(TIMES.door), 1); assert.equal(ajar(99), 1)
  for (let t = 0; t < TIMES.door; t += 0.05) assert.ok(ajar(t + 0.05) >= ajar(t))
})
test('the footbridge can be walked from end to end, downhill and without a step', () => {
  let was = high(m.way[1][0], m.way[1][1]), long = 0
  for (let i = 2; i < m.way.length; i++) {
    const [a, b] = m.way[i - 1], [c, d] = m.way[i], l = Math.hypot(c - a, d - b), n = Math.ceil(l / 0.5); long += l
    for (let k = 1; k <= n; k++) { const x = a + ((c - a) * k) / n, z = b + ((d - b) * k) / n; if (i === m.way.length - 1 && k === n) continue; assert.ok(free(x, z), `${x} ${z}`); const y = high(x, z); assert.ok(Math.abs(y - was) < 0.2, `a step at ${x} ${z}`); was = y }
  }
  assert.ok(m.way[0][2] - m.way.at(-1)![2] > 9)
  assert.ok(long / 1.52 > 60 && long / 1.52 < 105, `${(long / 1.52).toFixed(0)} seconds at a walk`)
})
test('from the foot of it he comes out on the promenade, and never into the water', () => {
  const W = m.w * 2, D = m.d * 2, seen = new Uint8Array(W * D), at = (x: number, z: number) => Math.floor((z - m.z) * 2) * W + Math.floor((x - m.x) * 2), todo = [at(m.way[2][0], m.way[2][1])]
  seen[todo[0]] = 1; let past = false
  while (todo.length) {
    const i = todo.pop()!, x = (i % W) / 2 + m.x, z = Math.floor(i / W) / 2 + m.z, y = (m.walk[i] & 0x7fff) / 200 - 5
    assert.ok(y > 2.5, `under water at ${x} ${z}`); const q = along(m.way, x, z); if (q.s > q.long + 13) past = true
    for (const j of [i - 1, i + 1, i - W, i + W]) if (j >= 0 && j < W * D && !seen[j] && !(m.walk[j] & 0x8000)) { seen[j] = 1; todo.push(j) }
  }
  assert.ok(past, 'the end is reached')
})
test('how far along he is, and on which side', () => {
  const [a, b] = m.way, [x, z] = m.way[10], q = along(m.way, x, z)
  assert.ok(Math.abs(q.side) < 0.01 && q.s > 25 && q.s < 35); assert.ok(along(m.way, x + 1, z + 1).side > 1)
  assert.ok(along(m.way, a[0] - (b[0] - a[0]), a[1] - (b[1] - a[1])).s < 0)
})
test('the cars beside him keep to the road, clear of the footbridge, and drive without a jump', () => {
  assert.equal(m.road.length, 2)
  for (const line of m.road) for (let i = 1; i < line.length; i++) {
    const [a, b, y] = line[i - 1], [c, d, v] = line[i], q = along(m.way, c, d); assert.ok(Math.hypot(c - a, d - b) < 4.5 && Math.abs(v - y) < 0.6, `${c} ${d}`)
    assert.ok(q.side < -4 || q.s > q.long, `${c} ${d} is ${q.side}`)
  }
  const [his, other] = m.road; assert.ok(his[0][0] > his.at(-1)![0] && other[0][0] < other.at(-1)![0])
})
test('the height of the footbridge does not jump for somebody who steps against its wall', () => {
  let was = NaN
  for (let i = 12; i < m.way.length - 2; i++) {
    const [a, b, y, w] = m.way[i], [c, d] = m.way[i + 1], l = Math.hypot(c - a, d - b), at = (o: number) => aloft(m.way, a + ((d - b) / l) * o, b - ((c - a) / l) * o)
    for (const o of [0, w, -w, w + 0.6, -w - 0.6]) { const h = at(o); assert.ok(h !== null && Math.abs(h - y) < 0.25, `${i} ${o} ${h}`) }
    assert.equal(at(w + 3), null); assert.ok(!(Math.abs(was - y) > 0.6)); was = y
  }
})
test('nobody is pushed through the walls of the footbridge, and nobody else is moved', () => {
  for (let i = 12; i < m.way.length - 2; i++) {
    const [a, b, , w] = m.way[i], [c, d] = m.way[i + 1], l = Math.hypot(c - a, d - b), at = (o: number) => [a + ((d - b) / l) * o, b - ((c - a) / l) * o] as const
    for (const o of [w + 0.3, -w - 0.3, 0.4]) { const [x, z] = between(m.way, ...at(o), 0.36); assert.ok(Math.abs(along(m.way, x, z).side) < w - 0.25, `${i} ${o}`) }
    const mid = at(0.2), q = between(m.way, ...mid, 0.36); assert.ok(Math.hypot(q[0] - mid[0], q[1] - mid[1]) < 1e-6)
    const quay = at(w + 4); assert.deepEqual(between(m.way, ...quay, 0.36), [...quay])
  }
})
test('inside an outline and outside it, drawn either way round', () => {
  const box: [number, number][] = [[0, 0], [4, 0], [4, 4], [0, 4]]
  for (const b of [box, [...box].reverse()]) { assert.ok(within(b, 2, 2)); assert.ok(!within(b, 5, 2)); assert.ok(!within(b, -1, -1)) }
  assert.ok(m.house.length > 3 && !m.way.some(([x, z]) => within(m.house, x, z)))
})
test('the ground of the city still reads its map the way it is moved', () => {
  const from = { x: -560, z: -160, w: 1152, d: 376 }, s = read('src/station/city/ground.ts').replaceAll('${MASK.x}', '-560').replaceAll('${MASK.z}', '-160').replaceAll('${MASK.w}', '1152').replaceAll('${MASK.d}', '376')
  assert.ok(moved(s, from, m).includes(`vec2( ${m.x}.0, ${m.z}.0 )`)); assert.throws(() => moved('nothing', from, m))
})
test('what is fetched for it stays small', () => {
  const all = [...files].filter(([p]) => p.startsWith('/city/east/')); assert.ok(all.reduce((s, [, n]) => s + n, 0) < 15e6); assert.ok(all.every(([, n]) => n < 25e6))
})
