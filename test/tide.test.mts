import assert from 'node:assert/strict'
import { test } from 'node:test'
import { moon, sun, tide, turns } from '../src/station/tide.ts'

const hk = (y: number, m: number, d: number, h: number, min = 0) => Date.UTC(y, m - 1, d, h - 8, min)
test('the tide is the one the Observatory predicts for Quarry Bay', () => {
  // its hourly table for 1 January 2026, 01 to 24 h, and the first hours of 1 January 2027, in metres above chart datum
  const a = [0.68, 0.64, 0.71, 0.84, 0.97, 1.12, 1.30, 1.42, 1.46, 1.42, 1.35, 1.33, 1.40, 1.62, 1.91, 2.19, 2.39, 2.48, 2.52, 2.49, 2.32, 2.00, 1.56, 1.09], b = [1.47, 1.48, 1.52, 1.56, 1.55, 1.46, 1.33, 1.19, 1.12, 1.14, 1.26, 1.43]
  a.forEach((v, i) => assert.ok(Math.abs(tide(hk(2026, 1, 1, i + 1)) - v) < 0.14, `${i + 1} h: ${tide(hk(2026, 1, 1, i + 1))} for ${v}`)); b.forEach((v, i) => assert.ok(Math.abs(tide(hk(2027, 1, 1, i + 1)) - v) < 0.14))
  const t = turns(hk(2026, 1, 1, 13)); assert.ok(t.high && Math.abs(t.at - hk(2026, 1, 1, 19)) < 4.5e6)
})
test('the sun and the moon keep time', () => {
  const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 0.06, `${a} for ${b}`)
  const [up, down] = sun(hk(2026, 6, 21, 12)); near(up, 5 + 40 / 60); near(down, 19 + 10 / 60) // about 05:40 and 19:10 at midsummer
  const [u2, d2] = sun(hk(2026, 12, 21, 12)); near(u2, 6 + 58 / 60); near(d2, 17 + 44 / 60)
  assert.ok(Math.abs(moon(Date.UTC(2026, 2, 3, 11, 38)) - 0.5) < 0.025) // the eclipse of 3 March 2026: a full moon
})
