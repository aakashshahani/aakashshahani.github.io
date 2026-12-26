// The ground under everybody's feet (src/station/under.ts) and how it gets wet and dries (src/station/city/ground.ts)
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { test } from 'node:test'
registerHooks({ resolve: (what, from, next) => { try { return next(what, from) } catch (e) { if (what.startsWith('.')) return next(`${what}.ts`, from); throw e } } })
const { drawn, treads } = await import('../src/station/under.ts')
const { shine, soak } = await import('../src/station/city/ground.ts')
const { FIELD } = await import('../src/station/city/light.ts')

test('the height asked for is that of the sheet as it is drawn: right on a slope, and without a step from one triangle to the next', () => {
  const low = new Uint16Array(FIELD.w * FIELD.d), X = FIELD.x + 40, Z = FIELD.z + 40
  for (let j = 0; j < 80; j++) for (let i = 0; i < 80; i++) low[j * FIELD.w + i] = Math.round((4 + 0.05 * (i + 0.5) - 0.02 * (j + 0.5) + 5) * 200)
  for (const [u, v] of [[0.2, 0.3], [0.9, 0.8], [3.5, 7.25], [12, 9]]) assert.ok(Math.abs(drawn(low, X + u, Z + v) - (4 + 0.05 * (40 + u) - 0.02 * (40 + v))) < 0.008)
  for (let j = 0; j < 80; j++) for (let i = 0; i < 80; i++) low[j * FIELD.w + i] = 1800 + ((i * 7919 + j * 104729) % 60) // a rough one
  for (let k = 0; k < 400; k++) { const x = X + (k * 0.618) % 9, z = Z + (k * 0.414) % 9; assert.ok(Math.abs(drawn(low, x, z) - drawn(low, x + 0.002, z + 0.001)) < 0.004) }
})

test('stone is wet after some fifteen seconds of rain, dry a minute and a half after it, and at once when the hour is changed', () => {
  const s = shine.uSoak.value, run = (secs: number, r: number) => { for (let i = 0; i < secs * 30; i++) soak(1 / 30, r, r) }
  soak(1 / 30, 0.02, 1); run(1, 0.2); run(7, 0.45); assert.ok(s.x > 0.1 && s.x < 0.9, `${s.x}`); assert.ok(s.y > 0.9); run(4, 0.7); run(14, 0.98); assert.equal(s.x, 1)
  for (let r = 0.98; r > 0; r -= 0.02) soak(1 / 30, r, 0)
  run(45, 0); assert.ok(s.x > 0.3 && s.x < 0.7, `${s.x}`); assert.equal(s.y, 0); run(60, 0); assert.equal(s.x, 0)
  soak(1 / 30, 1, 1); assert.equal(s.x, 1) // put into the middle of the rain
  soak(1 / 30, 0, 1); assert.equal(s.x, 1) // away from the city and back, while it rains there
  run(1, 0.2); run(1, 0.45); run(1, 0.7); run(1, 0.98); soak(1 / 30, 0, 0); assert.equal(s.x, 0) // and out of it
})

test('the last six steps are remembered, and every one grows old', () => {
  for (let i = 0; i < 8; i++) { treads.put(i, 4, 0, 1); treads.step(0.1) }
  assert.deepEqual(treads.at.map((q) => q.x).sort(), [2, 3, 4, 5, 6, 7]); assert.ok(Math.abs(Math.min(...treads.at.map((q) => q.z)) - 0.1) < 1e-9)
})
