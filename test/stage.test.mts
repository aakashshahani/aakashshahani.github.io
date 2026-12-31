// The bars of the front page: every project has a shape made from its data, whole, in place, and small enough to send
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { gunzipSync } from 'node:zlib'
import { projects } from '../src/data/content.ts'
import { bytes, files, read } from './kit.mts'
import { alter, PLAYS } from '../src/stage/play.ts'
import { LOOKS } from '../src/stage/shapes.ts'
import { seen, STEPS } from '../src/stage/steps.ts'
import { TINTS } from '../src/stage/tints.ts'
import { PAGES } from '../src/data/pages.ts'
import { ORDER } from '../src/stage/order.ts'
import { read as unpack } from '../src/stage/load.ts'
import { fit, FOV, SWAY } from '../src/stage/fit.ts'
import { felt, Turns } from '../src/stage/steady.ts'

const MOST = Number(read('src/stage/engine.ts').match(/MOST = (\d+)/)![1])

test('every project is in the opening and in the list, once', () => {
  assert.deepEqual([...ORDER].sort(), projects.map((p) => p.id).sort())
  assert.deepEqual(Object.keys(LOOKS).sort(), ['globe', ...ORDER].sort())
  const wall = read('src/home/Wall.tsx')
  for (const id of ORDER) assert.match(wall, new RegExp(`^  '?${id}'?: \\{ ground`, 'm'), id)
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

test('every project has a control that works at both ends and at every step says what is seen', () => {
  assert.deepEqual(Object.keys(PLAYS).sort(), [...ORDER].sort())
  for (const [id, p] of Object.entries(PLAYS)) {
    const s = unpack(new Uint8Array(gunzipSync(bytes(`public/stage/${id}.bin.gz`))), LOOKS[id].look), [from, to, step] = p.range ?? [0, p.picks!.length - 1, 1]
    assert.ok(p.start >= from && p.start <= to, id)
    for (let v = from; v <= to; v += step) { assert.ok(p.at(v) && p.says(v).length > 20, `${id} at ${v}`); assert.doesNotMatch(p.at(v) + p.says(v), /NaN|undefined|Infinity/, `${id} at ${v}`) }
    if (p.needs) continue // its numbers are fetched
    const before = s.half.slice(), ends = [from, to].map((v) => alter(p, v)(s))
    assert.deepEqual(s.half, before, `${id}: a control must not change the shape itself`)
    assert.ok(ends.some((e) => e.half.some((x, i) => x !== s.half[i]) || e.rgb.some((x, i) => x !== s.rgb[i])), `${id}: the control changes nothing`)
    for (const e of ends) { assert.ok(e.half.some((x) => x > 0), `${id}: nothing left`); assert.ok(e.pos.every(Number.isFinite), id) }
  }
})

test('what the controls say agrees with the projects\' own numbers', () => {
  assert.match(PLAYS.proteinbind.says(PLAYS.proteinbind.start), /marks 17 of the 261 .* finds 14 of the 24/) // site/data/proteins.json: found 14, false alarms 3
  assert.match(PLAYS.pokersim.says(80), /^\d of the 169/)
  assert.equal(PLAYS.tickforge.at(0), '9:30:10')
  const hours = JSON.parse(read('public/demos/urbanflow/zone_hours.json')), n = JSON.parse(read('src/stage/numbers.json'))
  assert.ok(n.urbanflow.zones.every((z: number) => !hours[z] || hours[z].wd.length === 24) && n.urbanflow.zones.length === n.urbanflow.area.length)
})

test('beside every paragraph of a project the shape shows something, within what its control can do', () => {
  assert.deepEqual(Object.keys(STEPS).sort(), [...ORDER].sort())
  for (const id of ORDER) {
    assert.equal(STEPS[id].length, PAGES[id].parts.length, id)
    const p = PLAYS[id], [from, to] = p.range ?? [0, p.picks!.length - 1]
    for (const s of STEPS[id]) { if (s.v !== undefined) assert.ok(s.v >= from && s.v <= to && Number.isInteger(s.v), `${id}: ${s.v}`); assert.ok(LOOKS[id].look.r / seen(id, s).r <= 1.15, `${id}: too near`) }
    assert.ok(new Set(STEPS[id].map((s) => JSON.stringify(s))).size === STEPS[id].length, `${id}: two paragraphs with the same picture`)
  }
  assert.deepEqual(Object.keys(TINTS).sort(), ['globe', ...ORDER].sort())
})

test('at every step the whole shape stays in its own part of the page, on a laptop and on a phone', () => {
  for (const id of ORDER) {
    const s = unpack(new Uint8Array(gunzipSync(bytes(`public/stage/${id}.bin.gz`))), LOOKS[id].look), f = 1 / Math.tan(FOV / 2)
    for (const [w, h] of [[730, 660], [1000, 846], [366, 298]]) for (const step of [{}, ...STEPS[id]]) {
      const look = seen(id, step), size = Math.min(w * 1.02, h * 1.1) * (LOOKS[id].open ?? 1), { k, x, y } = fit(s, look, size, w, h), dist = look.r / Math.sin(FOV / 2)
      assert.ok(k > 0.55 && k <= 1, `${id}: only ${k.toFixed(2)} of its size left`)
      for (const sway of [-SWAY, -SWAY / 2, 0, SWAY / 2, SWAY]) {
        const a = look.yaw + sway, [sa, ca, sp, cp] = [Math.sin(a), Math.cos(a), Math.sin(look.pitch), Math.cos(look.pitch)]
        for (let i = 0; i < s.count; i++) {
          const X = s.pos[i * 3], Y = s.pos[i * 3 + 1] - look.mid, Z = s.pos[i * 3 + 2], back = X * sa + Z * ca, near = dist - (Y * sp + back * cp)
          const px = (((X * ca - Z * sa) * f) / near) * (size / 2) * k + x, py = ((-(Y * cp - back * sp) * f) / near) * (size / 2) * k + y
          if (Math.abs(px) > w / 2 + 6 || Math.abs(py) > h / 2 + 6) assert.fail(`${id}, ${JSON.stringify(step)}, ${w} x ${h}: ${px.toFixed(0)}, ${py.toFixed(0)}`)
        }
      }
    }
  }
})

test('a fast screen is drawn on evenly, and late pictures count, not the average', () => {
  const run = (hz: number) => { const t = new Turns(); let n = 0; for (let i = 0; i < 1200; i++) if (t.next((i * 1000) / hz) && i >= 600) n++; return n / 600 }
  assert.deepEqual([run(60), run(120), run(240)], [1, 0.5, 0.25])
  assert.equal(felt([...Array(42).fill(16.7), ...Array(3).fill(34)]), 16.7) // a rare one
  assert.equal(felt([...Array(39).fill(16.7), ...Array(6).fill(34)]), 34)
})

test('the opening that goes through the projects has a part of the page for every stop', () => {
  const t = read('src/home/Through.tsx')
  const stops = t.match(/const PATH: Stop\[\] = \[(.*)\]\n/)![1]
  // the name, the first project once more from another side, the three after it, and the list
  assert.match(stops, /^\{ id: FIRST\[0\]\.id \}, \{ id: FIRST\[0\]\.id, look: .*\}, \.\.\.FIRST\.slice\(1\)\.map.*, \{ id: inOrder\[4\]\.id \}$/)
  assert.equal(t.match(/data-step/g)!.length, 3) // the name, one for each of FIRST, the list
})

test('the bars are drawn by one loop: two would draw every picture twice', () => {
  const t = read('src/stage/Stage.tsx')
  assert.equal(t.split('requestAnimationFrame(frame)').length - 1, 1)
  assert.match(t, /const wake = \(\) => \{ if \(!raf\) raf = requestAnimationFrame\(frame\) \}/)
})
