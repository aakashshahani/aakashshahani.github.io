import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { test } from 'node:test'
import { apart, onward, PLACES, placeOf } from '../src/station/places.ts'

test('every place on the line has its own address and a picture', () => {
  assert.equal(new Set(PLACES.map((p) => p.id)).size, PLACES.length)
  for (const p of PLACES) assert.ok(existsSync(`public/station/cards/${p.pic}.webp`), p.pic)
})
test('every stage that can be stood in is on the line', () => {
  for (const s of ['harbour', 'hall', 'map', 'train', 'city', 'floor', 'night', 'market', 'cafe', 'court', 'ferry', 'peak', 'dawn', 'races', 'rooms', 'drive']) assert.ok(PLACES.some((p) => p.id === placeOf(s)), s)
})
test('the suggestion is the next place not seen, and none when all are', () => {
  assert.equal(onward('city', new Set(['city']))!.id, 'street')
  assert.equal(onward('drive', new Set(['drive', 'harbour']))!.id, 'map')
  assert.equal(onward('city', new Set(PLACES.map((p) => p.id))), null)
})
test('signs do not cover each other, and the nearest stays', () => {
  assert.deepEqual(apart([{ x: 100, y: 100 }, { x: 150, y: 110 }, { x: 400, y: 100 }]).map((q) => q.x), [100, 400])
})
