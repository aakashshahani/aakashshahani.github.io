// The light of the city by night: whose windows are lit, the lamps along the roads, and that sky, air and walls agree with each other
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { gunzipSync } from 'node:zlib'
import { ways } from '../src/station/city/big/plan.ts'
import { APART, strung } from '../src/station/city/big/strings.ts'
import { TOWERS } from '../src/station/city/famous.ts'
import { CHAMBER, HOUSE, WINDOWS } from '../src/station/city/windows.ts'
import { bytes, read } from './kit.mts'

const roads = ways(new Uint8Array(gunzipSync(bytes('public/city/big/ways.gz')))).roads

test('the lamps along a road stand beside it, over it, and evenly apart', () => {
  const p = Float32Array.from([0, 5, 0, 100, 7, 0, 100, 7, 100]), s = Float32Array.from([0, 100, 200]), road = (half: number) => ({ a: 0, b: 1, way: 0, bridge: false, half, p, s, long: 200 })
  const one = strung([road(3)]), two = strung([road(6)])
  assert.equal(one.length / 4, Math.ceil((200 - APART * 0.4) / APART)); assert.ok(two.length > one.length * 1.8)
  for (let i = 0; i < one.length; i += 4) { const [x, y, z] = [one[i], one[i + 1], one[i + 2]], off = Math.min(Math.abs(z), Math.abs(x - 100)); assert.ok(Math.abs(off - 3.4) < 0.01, `${x} ${z}`); assert.ok(y > 13 && y < 16) }
  const sides = new Set<number>(); for (let i = 0; i < two.length; i += 4) if (two[i] < 90) sides.add(Math.sign(two[i + 2])); assert.equal(sides.size, 2) // both sides of a wide one
  assert.equal(strung([road(1)]).length, 0) // a footpath has none
})
test('the whole map has enough lamps to draw its roads and few enough to cost nothing', () => {
  const at = strung(roads); assert.ok(at.length / 4 > 4000 && at.length / 4 < 40000, String(at.length / 4))
  for (let i = 0; i < at.length; i++) assert.ok(Number.isFinite(at[i])); for (let i = 3; i < at.length; i += 4) assert.ok(at[i] >= 0 && at[i] <= 1)
})
test('every wall of the city asks the same who is at home', () => {
  for (const f of ['src/station/city/blocks.ts', 'src/station/city/big/front.ts']) { const s = read(f); assert.match(s, /\$\{WINDOWS\}/); assert.match(s, /inside\( id, dice, H_?, (work_|H\.w) \)/); assert.match(s, /throng\( \w+, px_?, dice, H_?, (work_|H\.w) \)/) }
  // what they are made of is there, and NOISE comes first, which it is made from
  for (const f of ['house', 'offices', 'landing', 'inside', 'throng']) assert.match(HOUSE + WINDOWS, new RegExp(`(float|vec4) ${f}\\(`)); assert.match(CHAMBER, /float chamber\(/)
  for (const f of ['src/station/city/blocks.ts', 'src/station/city/big/front.ts']) for (const l of read(f).split('\n')) if (l.includes('${WINDOWS}')) assert.ok(l.indexOf('${NOISE}') >= 0 && l.indexOf('${NOISE}') < l.indexOf('${WINDOWS}'))
})
test('what is built into every shader many times over has one way out', () => { // each early return makes the browser take longer over all of them, and the first picture comes later
  const one = (s: string, name: string) => { const i = s.indexOf(name); assert.ok(i >= 0, name); let j = s.indexOf('{', i), d = 0; do { if (s[j] === '{') d++; if (s[j] === '}') d-- } while (d && ++j < s.length); return s.slice(i, j) }
  for (const [s, name] of [[read('src/station/city/light.ts'), 'vec3 heaven('], [WINDOWS, 'vec4 inside('], [WINDOWS, 'vec4 throng('], [CHAMBER, 'float chamber(']]) assert.equal(one(s, name).match(/\breturn\b/g)?.length, 1, name)
})
test('by night the sky is blue-black overhead and the glow low down is warmer than it, not mauve', () => {
  const s = read('src/station/city/light.ts').match(/vec3 night_\( float up \) \{ return mix\( vec3\(([^)]+)\), vec3\(([^)]+)\)[^+]+\+ vec3\(([^)]+)\) \* exp/)!, [low, top, glow] = [1, 2, 3].map((i) => s[i].split(',').map(Number)), rim = low.map((v, i) => v + glow[i])
  assert.ok(top[2] > top[1] && top[1] > top[0] && top[2] < 0.03); assert.ok(rim[0] > rim[2] && rim[1] >= rim[2] * 0.98, rim.join(' ')) // mauve is where green is the least
})
test('the towers that wear their own lights are looked for where they are drawn', () => {
  const s = read('src/station/city/famous.ts'), drawn = [...s.matchAll(/vec[23]\( (-?\d+)\.0, (-?\d+)\.0(?:, \d+\.0)? \)/g)].map((m) => `${m[1]},${m[2]}`)
  assert.equal(TOWERS.length, 6); for (const [x, z] of TOWERS) assert.ok(drawn.includes(`${x},${z}`), `${x}, ${z}`)
})
