// The site's facts agree with each other and point at things that exist: npm test
import assert from 'node:assert/strict'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { test } from 'node:test'
import { projects } from '../src/data/content.ts'

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8')
const exists = (p: string) => existsSync(new URL(`../${p}`, import.meta.url))
const WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen']

test('project ids are unique and every image exists', () => {
  assert.equal(new Set(projects.map((p) => p.id)).size, projects.length)
  for (const p of projects) if (p.image) assert.ok(exists(`public${p.image}`), `${p.id}: ${p.image} is missing`)
})

test('every project has its own shape in orbit and its own tile', () => {
  const glyphs = read('src/world/glyphs.tsx')
  const tiles = read('src/live/LiveTile.tsx')
  for (const p of projects) {
    assert.ok(glyphs.includes(`case '${p.id}':`), `${p.id} has no glyph`)
    assert.ok(tiles.includes(`case '${p.id}':`), `${p.id} has no live tile`)
  }
})

test('files the tiles and glyphs load exist', () => {
  const source = [...readdirSync(new URL('../src/live', import.meta.url)).map((f) => `src/live/${f}`), 'src/world/glyphs.tsx'].map(read).join('\n')
  for (const [, path] of source.matchAll(/['"](\/demos\/[\w./-]+\.\w+)['"]/g)) assert.ok(exists(`public${path}`), `${path} is missing`)
})

test('the written project count is right', () => {
  const word = WORDS[projects.length]
  for (const f of ['src/components/CommandPalette.tsx', 'src/views/CaseStudy.tsx', 'src/views/WorldHome.tsx']) {
    assert.match(read(f), new RegExp(`\\b${word} projects`, 'i'), `${f} should say "${word} projects"`)
  }
})

test('a test count in the metrics matches the one in the text', () => {
  for (const p of projects) {
    const metric = p.metrics.find((m) => m.label.startsWith('tests'))
    if (metric) assert.ok(p.highlights.some((h) => h.includes(`${metric.value} tests`)), `${p.id}: ${metric.value} tests`)
  }
})

test('every stop holds a real project and is on the map', () => {
  const data = read('src/station/data.ts')
  const map = read('src/station/map.ts')
  const stops = [...data.matchAll(/^  \{ id: '(\w+)', project: '(\w+)'/gm)].map((m) => [m[1], m[2]])
  assert.equal(stops.length, 6)
  for (const [id, name] of stops) {
    assert.equal(projects.find((p) => p.id === id)?.name, name, `${id} is not a project called ${name}`)
    assert.match(map, new RegExp(`^  ${id}: \\[`, 'm'), `${id} is not on the map`)
    assert.match(data, new RegExp(`project: '${name}', what: '[^']{8,34}'`), `${id} does not say what it is`)
  }
})

test('the tour shows real projects, and is short enough to sit through', () => {
  const src = read('src/station/tour.ts')
  const stops = [...src.matchAll(/stop: '([a-z]+)'/g)].map((m) => m[1])
  assert.ok(stops.length > 0)
  for (const id of stops) {
    assert.ok(projects.some((p) => p.id === id), id)
    assert.ok(exists(`public/station/live/${id}.mp4`), `${id} has no film`)
  }
  const secs = [...src.matchAll(/secs: ([\d.]+)/g)].reduce((n, m) => n + Number(m[1]), 0)
  assert.ok(secs > 40 && secs < 90, `${secs} s`)
})
