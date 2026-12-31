import assert from 'node:assert/strict'
import test from 'node:test'
import { Line, strips } from '../src/station/pour.ts'

const turn = () => new Promise<void>((ok) => setTimeout(ok))
test('no more than so much goes over between two pictures, and what is wanted first goes first', async () => {
  let picture = 0; const l = new Line(async () => { await turn(); picture++ }), seen: [string, number, number][] = [], put = (n: string, b: number, first = false) => l.add(b, () => { seen.push([n, b, picture]) }, first)
  await Promise.all([put('a', 6e5), put('b', 6e5), put('c', 3e5), put('d', 3e6), put('x', 2e5, true), put('y', 2e5, true)])
  assert.deepEqual(seen.map((q) => q[0]), ['x', 'y', 'a', 'b', 'c', 'd'])
  const sum = new Map<number, number[]>(); for (const [, b, p] of seen) sum.set(p, [...(sum.get(p) ?? []), b])
  for (const all of sum.values()) assert.ok(all.length === 1 || all.reduce((a, b) => a + b, 0) <= 1e6)
  await assert.rejects(l.add(1, () => { throw new Error('no') })); await put('e', 1); assert.equal(seen.at(-1)![0], 'e')
})
test('the strips of a picture make up the whole of it', () => {
  const levels = [1024, 512, 256, 128, 64, 32, 16, 8, 4, 2, 1].map((n) => { const b = Math.ceil(n / 4) ** 2 * 16; return { width: n, height: n, data: new Uint8Array(b).map((_, i) => (i * 7 + n) & 255) } }), back = levels.map((l) => new Uint8Array(l.data.length))
  for (const s of strips(levels)) { assert.ok(s.data.length <= 5e5 && s.y % 4 === 0 && s.y + s.h <= levels[s.level].height); back[s.level].set(s.data, (s.y / 4) * Math.ceil(s.w / 4) * 16) }
  levels.forEach((l, i) => assert.deepEqual(back[i], l.data))
})
