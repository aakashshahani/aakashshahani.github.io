import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { gunzipSync } from 'node:zlib'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import { deep, FINE, HIGH, Plan, thin } from '../src/station/city/big/plan.ts'
import { read } from '../src/station/city/rows/cut.ts'
import { KIND, rent, signOf, TRADES, type Front } from '../src/station/city/rows/who.ts'
import { Yard } from '../src/station/city/rows/yard.ts'
import { MADE, MORE } from '../src/station/city/sheet.ts'

const F = 'public/city/big/', un = (f: string) => new Uint8Array(gunzipSync(readFileSync(F + f))); await MeshoptDecoder.ready
const plan = new Plan(deep(un('high.gz'), HIGH.w, HIGH.d), deep(un('roof.gz'), HIGH.w, HIGH.d), thin(un('road.gz'), FINE.w, FINE.d), thin(un('shore.gz'), FINE.w, FINE.d))
interface Q { id: string; nv: number; ni: number; stride: number; v: number; i: number; o: number[]; s: number; g: number[][] }
const squares = JSON.parse(readFileSync(`${F}near.json`, 'utf8')) as Q[]
/** what is found on a square of the map */
function look(id: string) {
  const q = squares.find((s) => s.id === id)!; let raw = new Uint8Array(readFileSync(`${F}${id}.hk`)); if (raw[0] === 0x1f) raw = new Uint8Array(gunzipSync(raw))
  const v = new Uint8Array(q.nv * q.stride), i = new Uint8Array(q.ni * 4), from = q.v + (-q.v & 3); MeshoptDecoder.decodeVertexBuffer(v, q.nv, q.stride, raw.subarray(0, q.v)); MeshoptDecoder.decodeIndexBuffer(i, q.ni, 4, raw.subarray(from, from + q.i))
  const raw_ = { v, stride: q.stride, index: new Uint32Array(i.buffer), groups: q.g.filter((g) => !g[1]).map((g) => ({ start: g[2], count: g[3] })), o: q.o as never, s: q.s as never, sy: 640 / 65535, oy: 20, fine: true }
  const found = read(raw_, plan); return { raw: raw_, found, fronts: rent(found, plan) }
}

const PARK = 'n0_-3', TEMPLE = 'n-1_-6', park = look(PARK), temple = look(TEMPLE)
const share = (l: Front[], ...of: number[]) => l.filter((f) => f.kind === KIND.shop && of.includes(f.trade)).length / l.filter((f) => f.kind === KIND.shop).length

test('all near squares are there, each once', () => { assert.equal(new Set(squares.map((s) => s.id)).size, squares.length); assert.ok(squares.length === 210); for (const s of squares) assert.ok(readFileSync(`${F}${s.id}.hk`).length > 0) })
test('the same spot has the same shops every time', () => { const again = look(TEMPLE); assert.deepEqual(again.fronts, temple.fronts); assert.deepEqual(again.found.bays, temple.found.bays) })
test('there are fronts on both proof streets, at the level of the pavement and before a road', () => {
  assert.ok(park.fronts.length > 150 && temple.fronts.length > 500)
  for (const f of [...park.fronts, ...temple.fronts]) { assert.ok([f.x, f.y, f.z, f.turn, f.wide].every(Number.isFinite)); assert.ok(Math.abs(f.y - plan.level(f.x + Math.sin(f.turn) * 1.5, f.z + Math.cos(f.turn) * 1.5)) < 1.6, `${f.x} ${f.z}`); assert.ok(f.wide > 1.4 && f.wide < 24) }
})
test('no two fronts stand in one another', () => {
  for (const { fronts } of [park, temple]) for (const [i, f] of fronts.entries()) for (const g of fronts.slice(i + 1)) { if (Math.abs(f.x - g.x) + Math.abs(f.z - g.z) > 12 || Math.cos(f.turn - g.turn) < 0.98) continue; const dx = g.x - f.x, dz = g.z - f.z, along = Math.abs(dx * Math.cos(f.turn) - dz * Math.sin(f.turn)), out = Math.abs(dx * Math.sin(f.turn) + dz * Math.cos(f.turn)); assert.ok(out > 0.3 || along > (f.wide + g.wide) / 2 - 0.7, `${f.x} ${f.z} and ${g.x} ${g.z}`) }
})
test('no shop on the long wall of the park, on the west of the road', () => { const wall = park.fronts.filter((f) => f.kind === KIND.shop && f.x > 20 && f.x < 62 && f.z < -520 && f.z > -745); assert.equal(wall.length, 0, JSON.stringify(wall.slice(0, 3))) })
test('a side street has other shops than a main road', () => { const main = temple.fronts.filter((f) => f.sort === 'wide').concat(park.fronts.filter((f) => f.sort === 'wide')), side = temple.fronts.filter((f) => f.sort === 'narrow'), old = [16, 17, 18, 19, 21, 29]; assert.ok(share(side, ...old) > share(main, ...old) + 0.1, `${share(side, ...old)} ${share(main, ...old)}`) })
test('the same big sign does not hang twice within forty metres', () => { const l = temple.fronts.filter((f) => signOf(f) === 'broad'); assert.ok(l.length > 40, `${l.length}`); for (const [i, f] of l.entries()) for (const g of l.slice(i + 1)) assert.ok(f.sign !== g.sign || Math.hypot(f.x - g.x, f.z - g.z) > 40, `${f.x} ${f.z}`) })
test('every trade has a room, names and a board', () => { for (const [i, t] of TRADES.entries()) { assert.ok(t.room >= 0 && t.room < 16); const names = i < 16 ? MADE[i] : MORE.MADE[i - 16]; assert.ok(names.length > 0); for (const f of [...park.fronts, ...temple.fronts]) if (f.trade === i) assert.ok(f.name < names.length) } })
test('the yard hands out every front once, in few lots, whole and the same every time', () => {
  const make = () => { const y = new Yard(plan), lots = y.read(TEMPLE, temple.raw); return { lots, y } }, a = make(), b = make(); assert.deepEqual(a.lots, b.lots)
  assert.equal(a.lots.filter((l) => l.k === 0).reduce((n, l) => n + l.fronts, 0), temple.fronts.length); assert.ok(a.lots.filter((l) => l.k === 0).length <= 4 && a.lots.length <= 20)
  let most = 0; for (const l of a.lots) {
    const s = a.y.dress(TEMPLE, l.key); assert.deepEqual(s, b.y.dress(TEMPLE, l.key)); assert.equal(!!s.glass, l.k === 0)
    for (const p of [s.glass, s.solid, s.thin]) if (p) { const n = p.position.length / 3; most = Math.max(most, p.index.length / 3); assert.ok(p.position.every(Number.isFinite)); assert.ok(p.index.every((i) => i < n)); for (const [, list, size] of p.more) assert.equal(list.length, n * size); for (let i = 0; i < n; i += 7) assert.ok(p.position[i * 3] > l.lo[0] - 14 && p.position[i * 3] < l.hi[0] + 14) }
  }
  assert.ok(most > 1000 && most < 60000, `${most}`); a.y.forget(TEMPLE); assert.deepEqual(a.y.dress(TEMPLE, a.lots[0].key), {})
})
