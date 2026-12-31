// The pictures that go with a shared link: public/og.jpg for the site and public/og/<project>.jpg for each project's page.
// npm run dev, then PLAYWRIGHT=<a package.json near playwright-core> CHROME=<chrome> node scripts/gen-og.mjs [address of the server]
import { mkdirSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import sharp from 'sharp'
import { CREDIT } from '../src/home/ui.ts'
import { ORDER } from '../src/stage/order.ts'

const { chromium } = createRequire(process.env.PLAYWRIGHT ?? import.meta.url)('playwright-core')
const at = process.argv[2] ?? 'http://localhost:5173', browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--disable-gpu'] })
// the still pictures do it, so no graphics card is needed
const page = await (await browser.newContext({ viewport: { width: 1200, height: 630 }, reducedMotion: 'reduce' })).newPage()
await page.addInitScript(() => { HTMLCanvasElement.prototype.getContext = () => null })
mkdirSync('public/og', { recursive: true })
for (const id of ['', ...ORDER]) {
  await page.goto(at + (id ? `/work/${id}` : '/')); await page.waitForSelector('.stage h1'); await page.evaluate(() => document.fonts.ready)
  // no menu, no buttons: only what can be read in a small picture
  await page.addStyleTag({ content: `header, .stage a, .stage nav, .stage button { display: none !important } .stage { height: 630px; margin-top: 0 !important } .stage .border-t { visibility: hidden }
    .stage h1 { font-size: ${id ? (id.length > 12 ? 84 : 108) : 158}px !important; margin-top: ${id ? 40 : 28}px !important } .stage h1 + div { max-width: 45% !important } .stage h1 + div p { font-size: 29px !important; max-width: none !important }
    .come-in { visibility: hidden } .stage [class*="container-type"] { top: 20px !important; bottom: 10px !important; left: 47% !important }` })
  // the open licence of the city's data asks for its credit beside every picture of it
  if (id === 'hongkong') await page.evaluate((t) => { const p = document.createElement('p'); p.textContent = t; p.style.cssText = 'position:absolute;left:40px;bottom:28px;font-size:20px'; document.querySelector('.stage').append(p) }, CREDIT)
  await page.waitForFunction(() => [...document.querySelectorAll('.stage .still')].every((i) => i.complete && i.naturalWidth)); await page.waitForTimeout(150)
  const out = await sharp(await page.screenshot()).jpeg({ quality: 84, mozjpeg: true }).toBuffer()
  writeFileSync(id ? `public/og/${id}.jpg` : 'public/og.jpg', out); console.log(id || 'og', Math.round(out.length / 1024), 'KB')
}
await browser.close()
