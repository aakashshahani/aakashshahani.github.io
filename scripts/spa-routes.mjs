// GitHub Pages has no rewrites, so every address gets a file of its own, made from the built index.html: Pages answers
// /hk with hk.html. Each says in its head what is on that page, for search engines and for links people share.
// 404.html is the app for anything else.
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { projects } from '../src/data/content.ts'
import { Word } from '../src/data/pages.ts'

const index = readFileSync('dist/index.html', 'utf8').replaceAll('\r\n', '\n'), HOST = 'https://aakashshahani.github.io'
const once = (text, find, put) => { if (text.split(find).length !== 2) throw new Error(`index.html should have this once: ${find}`); return text.replace(find, () => put) }
const FRONT = index.slice(index.indexOf("    <!-- the opening's words"), index.indexOf('    <script>\n      if (location.pathname'))
if (FRONT.length < 500 || FRONT.length > 5000) throw new Error('the opening in index.html was not found')
const safe = (s) => s.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;')

/** The same page for another address: its own title, description, picture and first screen. */
function page({ at, title, what, picture = '/og.jpg', front = '', head = '', fonts = true }) {
  let html = once(index, FRONT, front)
  html = html.replace(/(<title>)[^<]*/, (_, a) => a + safe(title)).replace(/(name="description"\s+content=")[^"]*/, (_, a) => a + safe(what))
    .replace(/(property="og:description"\s+content=")[^"]*/, (_, a) => a + safe(what)).replace(/((?:og|twitter):title" content=")[^"]*/g, (_, a) => a + safe(title))
    .replace(/((?:og|twitter):image" content=")[^"]*/g, (_, a) => a + HOST + picture).replace(/(og:url" content=")[^"]*/, (_, a) => a + HOST + at)
  if (!fonts) html = html.replace(/ *<link rel="preload" as="font"[^>]*>\n/g, '') // the city has its own
  if (front) html = once(html, "location.pathname !== '/'", `location.pathname !== '${at}' || location.hash`)
  return head ? once(html, '</title>', `</title>\n    ${head}`) : html
}

mkdirSync('dist/work', { recursive: true })
for (const p of projects) writeFileSync(`dist/work/${p.id}.html`, page({ at: `/work/${p.id}`, title: `${p.name}: ${p.tagline.replace(/\.$/, "")}`, what: p.blurb, picture: `/og/${p.id}.jpg` }))
for (const [at, title, what] of [
  ['/work', 'Work: Aakash Shahani', `${Word(projects.length)} projects in systems, machine learning, AI applications and data engineering, with what was measured in each.`],
  ['/about', 'About: Aakash Shahani', 'Experience, education, paper and tools of Aakash Shahani, software and ML engineer.'],
  ['/contact', 'Contact: Aakash Shahani', 'Email, LinkedIn, GitHub and resume of Aakash Shahani, software and ML engineer.'],
]) writeFileSync(`dist${at}.html`, page({ at, title, what }))
copyFileSync('dist/work.html', 'dist/work/index.html') // there is a folder of that name too, and a host may look in it first
writeFileSync('dist/hk.html', page({
  fonts: false,
  at: '/hk', title: 'Hong Kong in 3D: walk, fly or take a taxi', picture: '/og-hk.jpg', front: readFileSync('scripts/front-hk.html', 'utf8'),
  what: 'The harbour front of Hong Kong at night, in your browser. Walk along the water, fly a helicopter, drive a red taxi, or sit out a typhoon.',
  head: '<link rel="preload" as="image" href="/station/first.webp" fetchpriority="high" />',
}))
const other = once(index, FRONT, '')
writeFileSync('dist/globe.html', other) // where this page was until December 30 2026
writeFileSync('dist/404.html', other)
console.log(`pages: work, about, contact, hk, globe, ${projects.map((p) => p.id).join(', ')}`)
