// The site's facts agree with each other and point at things that exist: npm test
import assert from 'node:assert/strict'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { test } from 'node:test'
import { projects } from '../src/data/content.ts'
import { word } from '../src/data/pages.ts'

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8')
const exists = (p: string) => existsSync(new URL(`../${p}`, import.meta.url))
const WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen']

test('project ids are unique and every image exists', () => {
  assert.equal(new Set(projects.map((p) => p.id)).size, projects.length)
  for (const p of projects) if (p.image) assert.ok(exists(`public${p.image}`), `${p.id}: ${p.image} is missing`)
})

test('every project has its own tile', () => {
  const tiles = read('src/live/LiveTile.tsx')
  for (const p of projects) {
    assert.ok(tiles.includes(`case '${p.id}':`), `${p.id} has no live tile`)
  }
})

test('files the tiles load exist', () => {
  const source = readdirSync(new URL('../src/live', import.meta.url)).map((f) => `src/live/${f}`).map(read).join('\n')
  for (const [, path] of source.matchAll(/['"](\/demos\/[\w./-]+\.\w+)['"]/g)) assert.ok(exists(`public${path}`), `${path} is missing`)
})

test('how many projects there are is counted, never written', () => {
  for (const f of ['src/components/CommandPalette.tsx', 'src/views/CaseStudy.tsx', 'src/views/Home.tsx', 'src/views/Work.tsx', 'scripts/spa-routes.mjs']) {
    assert.match(read(f), /[wW]ord\(projects\.length\)/, f)
    assert.doesNotMatch(read(f), new RegExp(`\\b(${WORDS.slice(8).join('|')}) projects`, 'i'), f)
  }
  assert.equal(word(projects.length), WORDS[projects.length])
})

test('a test count in the metrics matches the one in the text', () => {
  for (const p of projects) {
    const metric = p.metrics.find((m) => m.label.startsWith('tests'))
    if (metric) assert.ok(p.highlights.some((h) => h.includes(`${metric.value} tests`)), `${p.id}: ${metric.value} tests`)
  }
})

test('every stop is a landmark, in both languages, and is on the map', async () => {
  const { STATIONS } = await import('../src/station/data.ts'), map = read('src/station/map.ts')
  assert.equal(STATIONS.length, 6)
  for (const s of STATIONS) {
    assert.match(map, new RegExp(`^  ${s.id}: \\[`, 'm'), `${s.id} is not on the map`)
    assert.match(s.zh, /^[\u4e00-\u9fff]{2,5}$/, s.id)
    assert.ok(s.what.length >= 8 && s.what.length <= 34, `${s.id} does not say what it is`)
    assert.ok(s.far && s.act && s.reel && s.pic, `${s.id} leads nowhere`)
  }
  assert.equal(new Set(STATIONS.map((s) => s.reel)).size, 6, 'two stops show the same thing')
})

test('the tour goes to stops there are, and is short enough to sit through', async () => {
  const src = read('src/station/tour.ts'), { STATIONS } = await import('../src/station/data.ts')
  for (const [, id] of src.matchAll(/(?:\bstop\(|stop: )'([a-z]+)'/g)) assert.ok(STATIONS.some((s) => s.id === id), id)
  const secs = [...src.matchAll(/secs: ([\d.]+)/g)].reduce((n, m) => n + Number(m[1]), 0)
  assert.ok(secs > 25 && secs < 40, `${secs} s`)
})
