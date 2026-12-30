// Who is about: many looks out of a few bodies, muted clothes, all ages, and no body left out
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { alike, BODIES, bodyOf, dice, look, PATTERN, shares, THING } from '../src/station/city/cast.ts'

const grey = (c: readonly number[]) => Math.max(...c.map(Math.sqrt)) - Math.min(...c.map(Math.sqrt))

test('the same number is always the same person, and the next one somebody else', () => {
  for (const b of BODIES) for (let i = 0; i < 40; i++) { assert.deepEqual(look(b, i), look(b, i)); assert.notDeepEqual(look(b, i), look(b, i + 1)) }
})

test('nobody is out of proportion, and every colour is one the card can show', () => {
  for (const b of BODIES) for (let i = 0; i < 400; i++) {
    const q = look(b, i); assert.ok(q.tall > 0.82 && q.tall < 1.06, `${b.file} is ${q.tall}`); assert.ok(Math.abs(q.build) <= 1.05 && Math.abs(q.skin) <= 1 && q.hair >= 0 && q.hair <= 1)
    assert.ok(q.seed > 0 && q.seed < 1, 'nought is nobody in particular'); assert.ok(Object.values(PATTERN).includes(q.pattern as 0))
    for (const c of [...q.top, ...q.legs]) assert.ok(c >= 0 && c <= 0.9)
    if (b.hair !== 'dark') assert.equal(q.hair, 0, 'grey hair is not dyed over')
  }
})

test('cloth that is striped already gets no pattern on top', () => {
  for (const b of BODIES.filter((q) => q.striped)) for (let i = 0; i < 100; i++) assert.equal(look(b, i).pattern, PATTERN.plain)
  assert.ok(BODIES.some((b) => b.striped) && BODIES.some((b, k) => look(b, k).pattern !== PATTERN.plain))
})

test('most of the street wears quiet colours, a few something bright', () => {
  let loud = 0, all = 0; for (const [i, b] of BODIES.entries()) for (let k = 0; k < 300 * b.often; k++) { all++; if (grey(look(b, i * 1000 + k).top) > 0.28) loud++ }
  assert.ok(loud / all > 0.04 && loud / all < 0.25, `${loud} of ${all}`)
})

test('a crowd has every body and every age in it, by how often each is met', () => {
  for (const count of [24, 60, 120, 230]) { const n = shares(BODIES, count); assert.equal(n.reduce((a, b) => a + b, 0), count); if (count > 50) assert.ok(n.every((v) => v > 0), `${n}`) }
  const n = shares(BODIES, 120), of = (a: string) => BODIES.reduce((s, b, i) => s + (b.age === a ? n[i] : 0), 0); assert.ok(of('old') >= 12 && of('child') >= 4 && of('child') < 12)
  assert.equal(bodyOf('c9'), 9); assert.equal(bodyOf('man'), -1); assert.equal(bodyOf('f0'), -1)
})

test('somebody is most like themselves, and one row of numbers fills its range evenly', () => {
  for (let i = 0; i < 50; i++) { const a = look(BODIES[3], i), b = look(BODIES[3], i + 7); assert.ok(alike(a, a) > 0.99); assert.ok(alike(a, b) <= alike(a, a)) }
  const r = dice(5), bins = [0, 0, 0, 0]; for (let i = 0; i < 4000; i++) bins[Math.floor(r() * 4)]++; for (const b of bins) assert.ok(b > 880 && b < 1120, `${bins}`)
})

test('one bag at a time and one thing in the right hand, and enough of them with a telephone', () => {
  const bits = (n: number, l: (keyof typeof THING)[]) => l.filter((k) => n & THING[k]).length; let phones = 0, bags = 0, all = 0
  for (const [i, b] of BODIES.entries()) for (let k = 0; k < 400; k++) {
    const h = look(b, i * 1000 + k).things; all++; assert.ok(bits(h, ['pack', 'tote', 'sling']) < 2 && bits(h, ['paper', 'cup', 'case', 'phone']) < 2)
    if (b.age === 'child') assert.equal(h & ~THING.pack, 0); if (h & THING.phone) phones++; if (bits(h, ['pack', 'tote', 'sling', 'paper', 'case'])) bags++
  }
  assert.ok(phones / all > 0.08 && phones / all < 0.3, `${phones} telephones among ${all}`); assert.ok(bags / all > 0.35 && bags / all < 0.75, `${bags} bags among ${all}`)
})
