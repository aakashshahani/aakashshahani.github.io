// The bars of the front page: every project has a shape made from its data, whole, in place, and small enough to send
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { gunzipSync } from 'node:zlib'
import { projects } from '../src/data/content.ts'
import { bytes, files, read } from './kit.mts'
import { LOOKS } from '../src/stage/shapes.ts'
import { ORDER } from '../src/stage/order.ts'
import { read as unpack } from '../src/stage/load.ts'

const MOST = Number(read('src/stage/engine.ts').match(/MOST = (\d+)/)![1])

test('every project is in the opening and in the list, once', () => {
  assert.deepEqual([...ORDER].sort(), projects.map((p) => p.id).sort())
  assert.deepEqual(Object.keys(LOOKS).sort(), ['globe', ...ORDER].sort())
  const wall = read('src/home/Wall.tsx')
  for (const id of ORDER) assert.match(wall, new RegExp(`^  '?${id}'?: \\{ span`, 'm'), id)
})

test('every shape unpacks, stands on the ground and has its still picture', () => {
  for (const [id, { look, says }] of Object.entries(LOOKS)) {
    const path = `/stage/${id}.bin.gz`
    assert.ok(files.has(path) && files.has(`/stage/${id}.webp`), id)
    const s = unpack(new Uint8Array(gunzipSync(bytes(`public${path}`))), look)
    assert.ok(s.count > 1000 && s.count <= MOST, `${id}: ${s.count}`)
    let low = 9, far = 0
    for (let i = 0; i < s.count; i++) {
      low = Math.min(low, s.pos[i * 3 + 1]); far = Math.max(far, Math.hypot(s.pos[i * 3], s.pos[i * 3 + 2]))
      assert.ok(Math.abs(Math.hypot(...s.turn.subarray(i * 4, i * 4 + 4)) - 127) < 3, `${id}: bar ${i} is not turned but bent`)
    }
    assert.ok(low > -0.02 && far < 2, `${id}: ${low}, ${far}`)
    assert.ok(says.length > 40 && says.length < 150, `${id}: ${says.length}`)
  }
})

test('the numbers beside the shapes are those of the data', () => {
  assert.ok(LOOKS.globe.says.includes('40,000') && MOST === 40000)
  const s = unpack(new Uint8Array(gunzipSync(bytes('public/stage/jobhunt.bin.gz'))), LOOKS.jobhunt.look), n = [0, 0, 0]
  for (let i = 0; i < s.count; i++) n[s.group[i]]++
  assert.deepEqual([n[0] / 6 + n[1] / 20 + n[2] / 30, n[2] / 30], [4770, 54])
})

test('the first ten seconds of the front page stay light', () => {
  const kb = (p: string) => files.get(p)! / 1024
  // fonts, the still, then the shapes that are fetched by then: the globe and the first two projects
  const sum = ['/fonts/serif.woff2', '/fonts/sans.woff2', '/fonts/display.woff2', '/stage/globe.webp', '/stage/globe.bin.gz', ...ORDER.slice(0, 2).map((id) => `/stage/${id}.bin.gz`)].reduce((n, p) => n + kb(p), 0)
  assert.ok(sum < 700, `${sum.toFixed(0)} KB`)
  for (const id of ORDER) assert.ok(kb(`/stage/${id}.bin.gz`) < 560 && kb(`/stage/${id}.webp`) < 140, id)
})
