// The written pages: that their links lead somewhere, that what they say agrees, and that old links still arrive
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { profile, projects } from '../src/data/content.ts'
import { KINDS, PAGES } from '../src/data/pages.ts'
import { TINTS } from '../src/stage/tints.ts'
import { placeFor } from '../src/lib/addresses.ts'
import { read } from './kit.mts'

const views = ['Home', 'Work', 'About', 'Contact', 'CaseStudy'].map((f) => `src/views/${f}.tsx`)
const pages = [...views, 'src/home/Page.tsx', 'src/home/Opening.tsx', 'src/home/Wall.tsx', 'src/components/CommandPalette.tsx'].map(read).join('\n')

test('every address the pages link to is one the app answers and one with a file of its own', () => {
  const app = read('src/App.tsx'), routes = read('scripts/spa-routes.mjs')
  const to = new Set([...pages.matchAll(/(?:to="|\['|navigate\(')(\/[a-z]*)['"]/g)].map((m) => m[1]))
  for (const at of ['/', '/work', '/about', '/contact', '/hk']) assert.ok(to.has(at) || at === '/hk', `nothing links to ${at}`)
  for (const at of to) { assert.ok(app.includes(`path="${at}"`), at); if (at !== '/') assert.ok(routes.includes(`'${at}'`), `${at} has no file`) }
})

test('links from when everything was one page, or the city was the front page, still arrive', () => {
  for (const [hash, at] of [['', '/'], ['#top', '/'], ['#work', '/work'], ['#experience', '/about'], ['#journey', '/about'], ['#contact', '/contact'], ['#new-york', '/work/urbanflow'], ['#ferry', '/hk#ferry'], ['#trade=abc', '/hk#trade=abc'], ['#city', '/hk#city']]) assert.equal(placeFor(hash), at)
})

test('every project has its plain page, of a kind that the list knows', () => {
  assert.deepEqual(Object.keys(PAGES).sort(), projects.map((p) => p.id).sort())
  for (const [id, page] of Object.entries(PAGES)) {
    assert.ok(page.kind.length && page.kind.every((k) => KINDS.includes(k)), id)
    assert.ok(page.parts.length >= 3 && page.parts[0][0] === 'What it does', id)
  }
  for (const k of KINDS) assert.ok(projects.some((p) => PAGES[p.id].kind.includes(k)), `nothing under ${k}`)
})

test('every number in the plain text is also in the detailed text', () => {
  const words: Record<string, string> = { three: '3', four: '4', five: '5', eight: '8', ten: '10' }
  // said in another unit or form there
  const same: Record<string, string[]> = { tickforge: ['12', '1.8'], highwater: ['9'], 'agent-review-skills': [], hongkong: [], proteinbind: ['2'], urbanflow: ['3'], fraudguard: ['15'], newsrec: ['99', '100'], splatforge: ['2', '3'], jobhunt: [] }
  const numbers = (t: string) => t.replace(/(?<=\d),(?=\d{3})/g, '').match(/\d+(?:\.\d+)?/g) ?? []
  for (const p of projects) {
    const detail = [p.tagline, p.blurb, ...p.highlights, ...p.metrics.flatMap((m) => [m.value, m.label])].join(' ')
    const known = new Set([...numbers(detail), ...detail.toLowerCase().split(/\W+/).map((w) => words[w]).filter(Boolean), ...(same[p.id] ?? [])])
    const page = PAGES[p.id]
    for (const n of numbers([page.headline, page.data, ...page.parts.map((q) => q[1])].join(' '))) assert.ok(known.has(n), `${p.id}: ${n} is not in the detailed text`)
  }
})

test('how many can be tried is counted, and all the code is public', () => {
  assert.match(read('src/views/Work.tsx'), /Word\(projects\.filter\(\(p\) => p\.demo\)\.length\)/)
  assert.ok(projects.every((p) => p.repo))
})

test('the first screen in index.html says what the page says, in the same place', () => {
  const html = read('index.html'), page = read('src/home/Opening.tsx')
  assert.ok(html.includes(`>${profile.headline}</p>`) && html.includes('>Aakash<br />Shahani</h1>') && page.includes('>Aakash<br />Shahani</h1>'))
  const at = (tag: string) => html.match(new RegExp(`<${tag}(?: data-title)? class="([^"]+)">`))![1]
  assert.ok(page.includes(`<h1 data-title className="${at('h1')}"`), 'h1'); assert.ok(page.includes(`<p className="${at('p')}">{profile.headline}`), 'p')
})

test('the credit for the city data is under every picture of it', () => {
  assert.match(read('src/home/ui.ts'), /Lands Department, HKSAR Government, CSDI Portal/)
  for (const f of ['src/home/Opening.tsx', 'src/home/Wall.tsx', 'src/views/Work.tsx', 'src/views/CaseStudy.tsx']) assert.match(read(f), /hongkong' [&?][^]*CREDIT/, f)
})

/** the contrast of two colors, as WCAG counts it */
const light = (hex: string) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b }
const contrast = (a: string, b: string) => { const [x, y] = [light(a), light(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05) }

test('every color of text can be read on every page, dark and light', () => {
  const css = read('src/index.css'), sets = [css.slice(css.indexOf(':root {'), css.indexOf(":root[data-theme='light']")), css.slice(css.indexOf(":root[data-theme='light']"), css.indexOf('@theme'))]
  sets.forEach((set, i) => {
    const of = (n: string) => set.match(new RegExp(`--${n}: (#[0-9a-f]{6});`))![1]
    // where the glow is strongest the ground is this much lighter
    const glow = i ? [] : ['#480c19']
    for (const ground of [...Object.values(TINTS).map((t) => t[i]), of('surface'), ...glow]) {
      for (const n of ['text', 'dim', 'faint', 'title', 'accent']) assert.ok(contrast(of(n), ground) >= 4.5, `${n} on ${ground}: ${contrast(of(n), ground).toFixed(2)}`)
      assert.ok(contrast(of('line-strong'), ground) >= 3, `the edge of a button on ${ground}: ${contrast(of('line-strong'), ground).toFixed(2)}`)
    }
    assert.ok(contrast(of('solid-ink'), of('solid')) >= 4.5 && contrast(of('solid-ink'), of('solid-over')) >= 4.5 && contrast(of('accent-ink'), of('accent')) >= 4.5)
  })
  for (const [, dark, bright] of read('src/home/Wall.tsx').matchAll(/ground: \['(#\w+)', (?:'(#\w+)'|\w+)\]/g)) { assert.ok(contrast('#E6BDB7', dark) >= 4.5, dark); if (bright) assert.ok(contrast('#E6BDB7', bright) >= 4.5, bright) }
})
