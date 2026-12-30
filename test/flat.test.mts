// The flat: every room can be walked into, what there is to do can be reached, the camera stays out of the walls, and the
// light on file belongs to the furniture as it stands
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { BLOCKS, DEEDS, EDGES, EXIT, FLAT_SEATS, LIGHT, LOW, ROOMS, START, TALL, WALLS, follow, roof, roomAt, route } from '../src/station/flatplan.ts'
import { SHEET, furnish, lay, lit } from '../src/station/flatshape.ts'
import { bytes, files, read } from './kit.mts'

/** half his width, as people.ts keeps it from a block, and the step of the net the way is looked for on */
const HIM = 0.24, STEP = 0.05
const free = (x: number, z: number, m = HIM) => x >= EDGES[0] && x <= EDGES[1] && z >= EDGES[2] && z <= EDGES[3] && !BLOCKS.some(([a, b, c, d]) => x > a - m && x < b + m && z > c - m && z < d + m)
const cell = (x: number, z: number) => `${Math.round(x / STEP)},${Math.round(z / STEP)}`
const reached = (() => {
  const seen = new Set([cell(START.x, START.z)]), open: [number, number][] = [[Math.round(START.x / STEP), Math.round(START.z / STEP)]]
  while (open.length) {
    const [i, j] = open.pop()!
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = `${i + a},${j + b}`; if (!seen.has(k) && free((i + a) * STEP, (j + b) * STEP)) { seen.add(k); open.push([i + a, j + b]) } }
  }
  return seen
})()
const near = (x: number, z: number, far = 0.08) => [...reached].some((k) => { const [i, j] = k.split(',').map(Number); return Math.hypot(i * STEP - x, j * STEP - z) < far })

test('the flat is small, and low as a flat is', () => {
  const area = Object.values(ROOMS).reduce((n, [a, b, c, d]) => n + (b - a) * (d - c), 0)
  assert.ok(area > 45 && area < 60, `${area.toFixed(1)} m2`)
  assert.equal(TALL, 2.6); assert.ok(LOW > 2.2 && LOW < TALL)
})

test('he can walk into every room from where he starts', () => {
  assert.ok(free(START.x, START.z), 'the start is free')
  for (const id of Object.keys(ROOMS)) assert.ok([...reached].some((k) => { const [i, j] = k.split(',').map(Number); return roomAt(i * STEP, j * STEP) === id }), id)
})

test('everything there is to do can be walked to', () => {
  for (const [id, d] of Object.entries(DEEDS)) assert.ok(near(...d.at), id)
  assert.ok(near(EXIT.x, EXIT.z, 0.12), 'the front door')
  for (const s of FLAT_SEATS) assert.ok(near(s.in![0], s.in![1], 0.2), `the seat at ${s.x}`)
})

test('there is a way from everything to everything else, round the furniture', () => {
  const spots = [[START.x, START.z], ...Object.values(DEEDS).map((d) => d.at), ...FLAT_SEATS.map((s) => s.in!), [0.6, 2.5], [3.4, 2.95], [4.2, 5.4]] as [number, number][]
  for (const a of spots) for (const b of spots) {
    if (a === b) continue
    let [x, z] = a
    for (const [p, q] of route(x, z, b)) {
      const n = Math.ceil(Math.hypot(p - x, q - z) / 0.03)
      for (let i = 1; i <= n; i++) assert.ok(!BLOCKS.some(([c, d, e, f]) => { const u = x + ((p - x) * i) / n, v = z + ((q - z) * i) / n; return u > c - 0.2 && u < d + 0.2 && v > e - 0.2 && v < f + 0.2 }), `${a} to ${b}`)
      ;[x, z] = [p, q]
    }
    assert.ok(Math.hypot(x - b[0], z - b[1]) < 1e-6)
  }
})

test('the camera is never in a wall, nor behind one', () => {
  const bad: string[] = []
  for (const k of reached) {
    const [i, j] = k.split(',').map(Number), x = i * STEP, z = j * STEP
    if ((i + j) % 3) continue
    for (let a = 0; a < 16; a++) {
      const h = (a / 16) * Math.PI * 2, [cx, cz, top] = follow(x - Math.sin(h) * 2.05, z - Math.cos(h) * 2.05, x, z)
      if (WALLS.some(([p, q, r, s]) => cx > p - 0.05 && cx < q + 0.05 && cz > r - 0.05 && cz < s + 0.05)) bad.push(`in a wall at ${x.toFixed(2)},${z.toFixed(2)}`)
      for (let t = 0; t < 1; t += 0.02) { const px = x + (cx - x) * t, pz = z + (cz - z) * t; if (WALLS.some(([p, q, r, s]) => px > p && px < q && pz > r && pz < s)) { bad.push(`behind a wall at ${x.toFixed(2)},${z.toFixed(2)}`); break } }
      if (top !== roof(cx, cz) || top > TALL - 0.1) bad.push('through the ceiling')
    }
  }
  assert.deepEqual([...new Set(bad)].slice(0, 5), [])
})

test('the light on file is the light of this furniture', () => {
  const all = furnish(), parts = [all.still, all.floor, all.door, all.fridge], size = lay(parts), found = lit(parts, size.h)
  assert.deepEqual({ high: size.h, dots: found.dots, charts: parts.reduce((n, p) => n + p.charts.length, 0) }, LIGHT, 'run node scripts/flat-light.mjs again and copy what it says to LIGHT')
  const wide = (p: string) => {
    const b = bytes(p), v = b.readUInt32LE(21)
    return b.toString('latin1', 12, 16) === 'VP8L' ? [(v & 0x3fff) + 1, ((v >> 14) & 0x3fff) + 1] : [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff]
  }
  assert.deepEqual(wide('public/station/flat_light.webp'), [SHEET * 2, LIGHT.high * 2])
  assert.equal(bytes('public/station/flat_dots.webp').toString('latin1', 12, 16), 'VP8L', 'the light of single points is kept exactly')
  assert.deepEqual(wide('public/station/flat_dots.webp'), [512, Math.ceil(LIGHT.dots / 256) * 2])
})

test('the television has its pictures', () => {
  const list = /CHANNELS[^=]*= \[([^\]]+)\]/.exec(read('src/station/flat.ts'))![1].match(/\w+/g)!
  assert.ok(list.length > 3)
  for (const id of list) assert.match(read('src/station/data.ts'), new RegExp(`^  ${id}: \\{ name:`, 'm'), id)
})
