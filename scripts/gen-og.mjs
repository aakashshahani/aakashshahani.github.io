// The pictures that go with a shared link: public/og.jpg for the site and public/og/<project>.jpg for each project's page.
// npm run dev, then PLAYWRIGHT=<a package.json near playwright-core> CHROME=<chrome> node scripts/gen-og.mjs [address of the server]
import { mkdirSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import sharp from 'sharp'
import { profile, projects } from '../src/data/content.ts'
import { PAGES } from '../src/data/pages.ts'
import { CREDIT } from '../src/home/ui.ts'
import { ORDER } from '../src/stage/order.ts'
import { LOOKS } from '../src/stage/shapes.ts'
import { TINTS } from '../src/stage/tints.ts'

const { chromium } = createRequire(process.env.PLAYWRIGHT ?? import.meta.url)('playwright-core')
const at = process.argv[2] ?? 'http://localhost:5173', browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--disable-gpu'] })
// the still pictures do it, so no graphics card is needed; the server only gives the fonts and the stills
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } })
let html = ''; await page.route('**/picture', (r) => r.fulfill({ contentType: 'text/html; charset=utf-8', body: html })); mkdirSync('public/og', { recursive: true })
for (const id of ['', ...ORDER]) {
  const p = projects.find((x) => x.id === id), name = p?.name ?? profile.name.replace(' ', '<br>'), size = !p ? 138 : name.length > 12 ? 82 : name.length > 9 ? 98 : 112, wide = 780 * (LOOKS[id || 'globe'].open ?? 1)
  html = `<!doctype html><style>
    @font-face { font-family: title; src: url(/fonts/display.woff2) } @font-face { font-family: serif2; src: url(/fonts/serif.woff2) } @font-face { font-family: sans2; src: url(/fonts/sans.woff2) }
    body { margin: 0; height: 630px; overflow: hidden; position: relative; color: #f6ece8; background: radial-gradient(60% 90% at 72% 45%, #4a0c1c 0%, transparent 75%), ${TINTS[id || 'globe'][0]} }
    div { position: absolute; left: 56px; top: 0; height: 100%; width: 440px; display: flex; flex-direction: column; justify-content: center }
    h1 { font: ${size}px/0.95 title; letter-spacing: -0.03em; margin: 0 } p { font: 31px/1.28 serif2; margin: 26px 0 0 } small { font: 20px sans2; color: #cfa9a3; position: absolute; bottom: 34px; white-space: nowrap }
    img { position: absolute; width: ${wide}px; left: ${860 - wide / 2}px; top: ${315 - wide / 2}px }</style>
    <img src="/stage/${id || 'globe'}.webp"><div><h1>${name}</h1><p>${p ? PAGES[id].headline : profile.headline}</p>${id === 'hongkong' ? `<small>${CREDIT}</small>` : p ? `<small>${profile.name}</small>` : ''}</div>`
  await page.goto(`${at}/picture`)
  await page.evaluate(() => document.fonts.ready); await page.waitForFunction(() => { const i = document.querySelector('img'); return i.complete && i.naturalWidth })
  const out = await sharp(await page.screenshot()).jpeg({ quality: 84, mozjpeg: true }).toBuffer()
  writeFileSync(id ? `public/og/${id}.jpg` : 'public/og.jpg', out); console.log(id || 'og', Math.round(out.length / 1024), 'KB')
}
await browser.close()
