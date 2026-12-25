// The ground the wave runs over (src/station/city/bed.ts), made from the same files as the city itself
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { gunzipSync } from 'node:zlib'
import { bytes, read } from './kit.mts'
import { bed, DEEP, NX, NZ, TANK } from '../src/station/city/bed.ts'
import { FIELD } from '../src/station/city/light.ts'

const SEA = 1.25
const rows = (f: string, w: number, h: number) => {
  const raw = bytes(`public/city/${f}`), b = raw[0] === 0x1f ? gunzipSync(raw) : raw, n = w * h, o = new Uint16Array(n)
  for (let z = 0; z < h; z++) for (let x = 0, v = 0; x < w; x++) { const i = z * w + x; v = (v + (b[i] | (b[n + i] << 8))) & 0xffff; o[i] = v }
  return o
}

test('the wave runs over the real streets, and starts in deep water', () => {
  assert.match(read('src/station/city.ts'), new RegExp(`SEA = ${SEA}\\b`))
  assert.ok(TANK.x >= FIELD.x && TANK.z >= FIELD.z && TANK.x + TANK.w <= FIELD.x + FIELD.w && TANK.z + TANK.d <= FIELD.z + FIELD.d, 'it reaches beyond the measured heights')
  const { z, spot } = bed(rows('ground.gz', FIELD.w, FIELD.d), rows('tall.gz', FIELD.w, FIELD.d), rows('walk.gz', FIELD.w * 2, FIELD.d * 2), SEA)
  const at = (x: number, y: number) => z[Math.floor((y - TANK.z) / TANK.dx) * NX + Math.floor((x - TANK.x) / TANK.dx)]
  assert.ok(z.every(Number.isFinite))
  for (let i = 0; i < NX; i++) assert.equal(z[(NZ - 1) * NX + i], SEA - DEEP, 'open water along the southern edge')
  for (const [x, y, what] of [[-150, 178, 'the promenade'], [-170, 90, 'the square'], [-240, 60, 'the road along it']] as const) assert.ok(at(x, y) > 2 && at(x, y) < 7, `${what} is at ${at(x, y)} m`)
  assert.ok(z.some((v) => v > 40), 'the towers stand in it')
  // from the sea one can get to nearly every spot one can walk on, going round what stands there
  const got = new Uint8Array(z.length), go = [(NZ - 1) * NX]; got[go[0]] = 1
  for (let k = 0; k < go.length; k++) { const n = go[k], x = n % NX; for (const m of [x ? n - 1 : -1, x < NX - 1 ? n + 1 : -1, n - NX, n + NX]) if (m >= 0 && m < z.length && !got[m] && z[m] < SEA + 8) { got[m] = 1; go.push(m) } }
  let all = 0, wet = 0; spot.forEach((s, i) => { all += s; wet += s & got[i] })
  assert.ok(all > 30000 && wet / all > 0.97, `${wet} of ${all} spots can be reached`)
})
