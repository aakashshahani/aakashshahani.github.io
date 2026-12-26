import assert from 'node:assert/strict'
import test from 'node:test'
import { pace } from '../src/station/breath.ts'

test('the hurry lasts until the last one who asked for it is done', () => {
  const station = pace.hurry(), city = pace.hurry()
  station(); assert.equal(pace.haste, true, 'the city is still being built')
  station(); assert.equal(pace.haste, true, 'the same one cannot end it twice')
  city(); assert.equal(pace.haste, false)
})
