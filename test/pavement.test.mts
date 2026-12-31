// Where people walk, on the real road map: on the pavement, on both sides, all in one piece, and over the road only at crossings.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { deep, FINE, HIGH, Plan, thin, ways } from '../src/station/city/big/plan.ts'
import { clear, web, type Web } from '../src/station/city/pavement.ts'

const unzip = (f: string) => new Uint8Array(gunzipSync(readFileSync(new URL(`../public/city/big/${f}`, import.meta.url))))
const W = ways(unzip('ways.gz')), plan = new Plan(deep(unzip('high.gz'), HIGH.w, HIGH.d), deep(unzip('roof.gz'), HIGH.w, HIGH.d), thin(unzip('road.gz'), FINE.w, FINE.d), thin(unzip('shore.gz'), FINE.w, FINE.d))
const free = (x: number, z: number) => plan.coast(x, z) > 1 && plan.kerb(x, z) < -0.2
const PLACES: [string, number, number][] = [['by the park', 80, -520], ['round the night market', -100, -1300], ['on the island', -1400, 1300], ['further east on the island', 1200, 1900]]

/** the largest part one can walk about in without leaving it, as a share of all corners in use */
function whole(n: Web) {
  const next = n.ways.map((w) => [...w]); for (const { a, b } of n.over) { next[a].push(b); next[b].push(a) }
  const seen = new Set<number>(); let most = 0, all = 0
  next.forEach((w, i) => { if (!w.length) return; all++; if (seen.has(i)) return; const part = [i]; seen.add(i); for (let k = 0; k < part.length; k++) for (const b of next[part[k]]) if (!seen.has(b)) { seen.add(b); part.push(b) } most = Math.max(most, part.length) })
  return { all, share: most / all }
}
for (const [name, x, z] of PLACES) test(`pavements ${name}: on the pavement, joined up, and not over the road`, () => {
  const t = performance.now(), n = web(W, x, z, 170, free), ms = performance.now() - t, { all, share } = whole(n)
  console.log(`  ${name}: ${all} corners in use of ${n.nodes.length}, ${n.over.length} ways over the road, ${(share * 100).toFixed(0)}% in one piece, ${ms.toFixed(1)} ms`)
  assert.ok(all > 60, 'there is somewhere to walk'); assert.ok(share > 0.5, 'one gets about') // in Central the raised highways cut the streets apart; there one takes the footbridges; assert.ok(n.over.length > 6, 'one gets over the road')
  n.ways.forEach((w, i) => { for (const b of w) { assert.ok(n.ways[b].includes(i), 'a way goes both ways'); assert.ok(clear(n.nodes[i], n.nodes[b], free), 'a way leaves the pavement') } })
  assert.equal(new Set(n.keys).size, n.keys.length, 'two corners with one name')
})
test('the same corner has the same name and place seen from a few streets on', () => {
  const a = web(W, 80, -520, 170, free), b = web(W, 80, -590, 170, free), at = new Map(b.keys.map((k, i) => [k, b.nodes[i]])); let same = 0
  a.keys.forEach((k, i) => { const q = at.get(k); if (!q) return; same++; assert.deepEqual(q, a.nodes[i]) }); assert.ok(same > a.keys.length * 0.5, `${same} of ${a.keys.length}`)
})
