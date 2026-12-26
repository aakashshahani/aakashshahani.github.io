// The equations behind the wave and the typhoon (src/station/city/swe.ts), held against exact answers. The class and its
// shader are the very ones the city uses; without a graphics card, glsl.mts works the shader's text out instead. What this
// cannot show is that a card and its driver do the same: the card "Check the water" makes the dam breaks on the visitor's
// own, and scripts/open-pages.mjs looks at its numbers in Chrome.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { renderer } from './glsl.mts'
import { CHANNEL, channel, exact, off, type Dam } from '../src/station/city/proof.ts'
import { Water, type Setting } from '../src/station/city/swe.ts'

// VIEW only makes the picture that the city draws from; nothing is worked out from it
const card = renderer((shader) => shader.includes('uFoam'))
async function run(s: Setting, fast: number, secs: number) {
  const w = new Water(card, s, fast); await w.ready; w.start()
  const before = w.read(); while (w.time < secs) w.step(w.dt * 1.001, undefined, 1)
  return { before, after: w.read(), time: w.time }
}
const water = (a: Float32Array) => { let s = 0; for (let i = 0; i < a.length; i += 4) s += a[i] - a[i + 3]; return s }
const round = (v: number) => Number(v.toPrecision(3))

test('still water over uneven ground does not move at all', async () => {
  const nx = 40, nz = 32, bed = new Float32Array(nx * nz); let r = 7
  // rough ground under water, an island, and a wall of 30 m as steep as a tower
  for (let z = 0; z < nz; z++) for (let x = 0; x < nx; x++) bed[z * nx + x] = x > 28 && x < 33 && z > 8 && z < 20 ? 30 : -3 + 5 * Math.exp(-((x - 13) ** 2 + (z - 15) ** 2) / 30) + ((r = (r * 16807) % 2147483647) / 2147483647) * 0.6
  const { before, after } = await run({ nx, nz, dx: 1.5, sea: 1.25, deep: 4, rough: 0.03, bed }, 14, 3)
  assert.ok([...bed].some((z) => z > 1.25 && z < 5) && bed.filter((z) => z < 1.25).length > 900, 'dry and wet ground are both there')
  assert.ok(after.every((v, i) => v === before[i]), 'a cell has changed')
})

test('no water is lost or made while it runs up a shore and back', async () => {
  const nx = 32, nz = 32, bed = new Float32Array(nx * nz * 4)
  for (let z = 0; z < nz; z++) for (let x = 0; x < nx; x++) { const b = Math.max(0, (x - 18) * 0.12), i = (z * nx + x) * 4; bed[i] = b; bed[i + 1] = Math.max(b, 0.8 + 1.2 * Math.exp(-((x - 9) ** 2 + (z - 12) ** 2) / 16)) }
  const { before, after } = await run({ nx, nz, dx: 1, sea: -99, rough: 0, given: true, bed }, 12, 6), k = Math.abs(water(after) / water(before) - 1)
  assert.ok(after.some((v, i) => i % 4 === 0 && v - after[i + 3] > 0.01 && before[i] === before[i + 3]), 'it never reached dry ground')
  assert.ok(k < 1e-5, `${k} of it`)
})

// the average distance from the exact depth, in metres, and how often it halves when the grid is made twice as fine
for (const [dam, name, most, order] of [['wet', 'on to shallower water (Stoker)', 0.0052, 0.9], ['dry', 'on to dry ground (Ritter)', 0.0055, 0.9]] as [Dam, string, number, number][]) test(`a dam breaks ${name}: near the exact answer, and nearer with a finer grid`, async (t) => {
  const e: number[] = [], sizes = [50, 100, 200], answer = exact(dam)
  for (const n of sizes) { const { before, after, time } = await run(channel(dam, n), CHANNEL.fast, CHANNEL.secs); e.push(off(after, n, answer, time)); assert.ok(Math.abs(water(after) / water(before) - 1) < 1e-5) }
  const found = Math.log2(e[0] / e[2]) / 2
  t.diagnostic(`${sizes.map((n, i) => `${n} cells: ${round(e[i] * 1000)} mm`).join(', ')}; order ${round(found)}`)
  assert.ok(e[2] < most, `${e[2]} m`); assert.ok(found > order, `order ${found}`)
})
