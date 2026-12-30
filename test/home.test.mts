// The written pages: that their links lead somewhere, that what they say agrees, and that old links still arrive
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { profile, projects } from '../src/data/content.ts'
import { KINDS, PAGES } from '../src/data/pages.ts'
import { FILM } from '../src/home/stops.ts'
import { placeFor } from '../src/lib/addresses.ts'
import { files, read } from './kit.mts'

const views = ['Home', 'Work', 'About', 'Contact', 'CaseStudy'].map((f) => `src/views/${f}.tsx`)
const pages = [...views, 'src/home/Page.tsx', 'src/home/Film.tsx', 'src/components/CommandPalette.tsx'].map(read).join('\n')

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
  const same: Record<string, string[]> = { tickforge: ['12', '1.8'], highwater: ['9'], proteinbind: ['2'], urbanflow: ['3'], fraudguard: ['15'], newsrec: ['99', '100'], splatforge: ['2', '3'], jobhunt: [] }
  const numbers = (t: string) => t.replace(/(?<=\d),(?=\d{3})/g, '').match(/\d+(?:\.\d+)?/g) ?? []
  for (const p of projects) {
    const detail = [p.tagline, p.blurb, ...p.highlights, ...p.metrics.flatMap((m) => [m.value, m.label])].join(' ')
    const known = new Set([...numbers(detail), ...detail.toLowerCase().split(/\W+/).map((w) => words[w]).filter(Boolean), ...(same[p.id] ?? [])])
    const page = PAGES[p.id]
    for (const n of numbers([page.headline, page.data, ...page.parts.map((q) => q[1])].join(' '))) assert.ok(known.has(n), `${p.id}: ${n} is not in the detailed text`)
  }
})

test('how many can be tried, and that all the code is public', () => {
  assert.match(read('src/views/Work.tsx'), /Ten have a live site/); assert.equal(projects.filter((p) => p.demo).length, 10)
  assert.ok(projects.every((p) => p.repo))
})

test('the film is about real projects, and every place in it is where it says', () => {
  assert.equal(FILM.length, 4)
  for (const s of FILM) {
    if (s.id !== 'hongkong') { assert.ok(projects.some((p) => p.id === s.id && p.name === s.name), s.id); assert.ok(files.has(`/station/live/${s.id}.mp4`), s.id) }
    const near = { 'Tampa Bay': [27.7, -82.6], 'Nasdaq, New York': [40.76, -73.99], 'New York': [40.71, -74.0], 'Hong Kong': [22.3, 114.17] }[s.place]!
    assert.ok(Math.hypot(s.lat - near[0], s.lng - near[1]) < 0.12, s.place)
  }
})

test('the first screen in index.html says what the page says, in the same place', () => {
  const html = read('index.html'), home = read('src/views/Home.tsx'), ui = read('src/home/ui.ts')
  assert.ok(html.includes(`>${profile.headline}</h1>`) && html.includes(`>${profile.intro}</p>`))
  const at = (tag: string) => html.match(new RegExp(`<${tag} class="([^"]+)">`))![1]
  assert.ok(ui.includes(`h1 = '${at('h1')}'`)); assert.ok(home.includes(`<p className="${at('p')}">{profile.intro}`))
})

test('the credit for the city data is under every picture of it', () => {
  assert.match(read('src/home/ui.ts'), /Lands Department, HKSAR Government, CSDI Portal/)
  const film = read('src/home/Film.tsx'); assert.ok(film.includes('/world/hongkong.mp4') && /\bCREDIT\}/.test(film))
})
