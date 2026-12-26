import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

// The truck stood in the wrong spot for eight seconds because of this order, and nothing said so.
test('things are put in their place before the mirror leaves some of them out', () => {
  const s = readFileSync('src/station/engine.ts', 'utf8'), put = s.indexOf('place(this.scene)'), hide = s.indexOf('this.floor.filter((f) => f.visible)')
  assert.ok(put > 0 && hide > 0 && put < hide)
})
