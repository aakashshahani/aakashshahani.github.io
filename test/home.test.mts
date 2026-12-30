// The front page: what it says, where its links go, and that old links to the 3D city still arrive there
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { profile, projects } from '../src/data/content.ts'
import { inCity } from '../src/lib/addresses.ts'
import { FILM } from '../src/world/film.ts'
import { files, read } from './kit.mts'

const home = [...['Nav', 'Hero', 'Work', 'Experience', 'NewYork', 'Globe', 'Contact'].map((f) => `src/home/${f}.tsx`), 'src/views/WorldHome.tsx'].map(read).join('\n')

test('every link inside the front page has a part to go to, and none of those is taken for a place in the city', () => {
  const links = new Set([...home.matchAll(/(?:href="|\[')#([a-z-]+)['"]/g)].map((m) => m[1]))
  assert.ok(links.size >= 5)
  for (const id of links) { assert.match(home, new RegExp(`id="${id}"`), `#${id} leads nowhere`); assert.ok(!inCity(`#${id}`), id) }
  assert.ok(!inCity(''))
})

test('links to places in the city from when it was the front page still go there', () => {
  for (const h of ['#city', '#ferry', '#water', '#inside', '#tickforge', '#drive', '#trade=abc', '#night']) assert.ok(inCity(h), h)
})

test('the film is about real projects, and every place in it is where it says', () => {
  assert.equal(FILM.length, 4)
  for (const s of FILM) {
    if (s.id !== 'hongkong') { assert.ok(projects.some((p) => p.id === s.id && p.name === s.name), s.id); assert.ok(files.has(`/station/live/${s.id}.mp4`), s.id) }
    const near = { 'Tampa Bay': [27.7, -82.6], 'Nasdaq, New York': [40.76, -73.99], 'New York': [40.71, -74.0], 'Hong Kong': [22.3, 114.17] }[s.place]!
    assert.ok(Math.hypot(s.lat - near[0], s.lng - near[1]) < 0.12, s.place)
  }
})

test('the first screen in index.html says what the page says', () => {
  const html = read('index.html')
  assert.ok(html.split(profile.intro).length === 4, 'in the description, in the link preview and on the screen')
  // the same classes, so that nothing moves when the page takes over
  for (const [tag, k] of [['h1', 'font-display text-[clamp(50px,min(8.2vw,15svh),118px)] font-extrabold leading-[0.88] tracking-[-0.045em]'], ['p', 'mt-5 max-w-[36ch] text-[clamp(18px,1.6vw,22px)] leading-snug text-white/90']]) {
    assert.ok(html.includes(`<${tag} class="${k}">`), `index.html: ${tag}`)
    assert.ok(home.includes(`<${tag} className="${k}">`), `Hero.tsx: ${tag}`)
  }
})

test('"Seven more" is how many are left after the large ones', () => {
  const work = read('src/home/Work.tsx'), large = work.match(/const LARGE = \[([^\]]*)\]/)![1].split(',').length
  assert.match(work, />Seven more</)
  assert.equal(projects.length - large, 7)
})

test('the credit for the city data is under every picture of it', () => {
  assert.match(read('src/home/ui.ts'), /Lands Department, HKSAR Government, CSDI Portal/)
  for (const f of ['Hero', 'Globe']) { const src = read(`src/home/${f}.tsx`); assert.ok(src.includes('/world/hongkong.mp4') && /\{?CREDIT\}/.test(src), f) }
})
