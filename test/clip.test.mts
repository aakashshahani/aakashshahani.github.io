// "Save a clip": the parts that need no browser
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { CREDIT, credited, ending, facts, kind, kinds, letters, pacer, size, within } from '../src/station/record.ts'
import { constant, font } from './kit.mts'

test('the video has even sides, the shape of the window, and is never over 1280 by 720 pixels', () => {
  assert.deepEqual(size(1280, 800), [1152, 720])
  assert.deepEqual(size(3840, 2160), [1280, 720])
  assert.deepEqual(size(390, 844), [592, 1280])
  for (let w = 300; w < 4000; w += 37) for (let h = 300; h < 2400; h += 41) {
    const [a, b] = size(w, h)
    assert.ok(a % 2 === 0 && b % 2 === 0 && a > 0 && b > 0 && Math.max(a, b) <= 1280 && Math.min(a, b) <= 720, `${w} by ${h} gives ${a} by ${b}`)
    assert.ok(Math.abs(a / b / (w / h) - 1) < 0.02, `${w} by ${h} gives ${a} by ${b}`)
    assert.deepEqual(within(w, h, a, b), [0, 0, a, b])
  }
})

test('a window turned on its side meanwhile shows whole, in the middle', () => {
  const [x, y, w, h] = within(844, 390, 592, 1280)
  assert.equal(x, 0); assert.equal(w, 592); assert.ok(Math.abs(w / h - 844 / 390) < 0.001); assert.ok(Math.abs(y * 2 + h - 1280) < 0.001)
})

test('MP4 with H.264 where there is any, else WebM, else nothing', () => {
  assert.match(kind(true, () => true), /^video\/mp4;codecs=avc1\.\w+,mp4a/)
  assert.doesNotMatch(kind(false, () => true), /mp4a|opus/)
  assert.equal(kind(true, (k) => k.startsWith('video/webm')), 'video/webm;codecs=vp8,opus')
  // a browser without H.264 that says yes to a plain mp4: the WebM is what plays elsewhere
  assert.equal(kind(false, (k) => !k.includes('avc1')), 'video/webm;codecs=vp8')
  assert.equal(kind(true, () => false), '')
  for (const k of kinds(true)) assert.equal(ending(k), k.includes('mp4;') || k === 'video/mp4' ? 'mp4' : 'webm')
})

test('the licence line is there wherever the page itself shows it, and fits', () => {
  for (const r of constant('src/station/StationHome.tsx', 'REAL') as string[]) assert.ok(credited(r), r)
  assert.ok(!credited('hall'))
  const wide = font('public/station/fonts/sans.woff2').width(CREDIT, 100, 600)
  for (const [w, h] of [[1280, 800], [390, 844], [360, 800], [844, 390], [320, 780]]) {
    const [W] = size(w, h), px = letters(W, wide, 22)
    assert.ok((wide * px) / 100 <= W - 44 + 0.5, `${W}: too wide`)
    assert.ok(px >= 15, `${W}: ${px} px is too small to read`)
  }
})

test('about thirty pictures a second, whatever the screen does', () => {
  for (const hz of [30, 40, 60, 75, 120, 144]) {
    const next = pacer()
    let n = 0
    for (let i = 0; i < hz * 10; i++) if (next((i * 1000) / hz)) n++
    assert.ok(n >= 270 && n <= 315, `${hz} a second gives ${n / 10}`)
  }
})

test('what it says about the file', () => {
  assert.equal(facts(14.98, 9_840_000, true), '15 seconds, 9.8 MB, with sound')
  assert.equal(facts(1.02, 500_000, false), '1 second, 0.5 MB, no sound')
})
