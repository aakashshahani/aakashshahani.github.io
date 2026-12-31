// The still pictures of the shapes (public/stage/*.webp), for the time before the bars are there and for browsers without
// WebGL 2, drawn in software: npm run dev, then node scripts/stills.mjs [address of the server] [names...]
import { writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import sharp from 'sharp'

const { chromium } = createRequire(process.env.PLAYWRIGHT ?? import.meta.url)('playwright-core')
const at = process.argv[2] ?? 'http://localhost:5173', some = process.argv.slice(3)
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const page = await browser.newPage({ viewport: { width: 1100, height: 1100 }, deviceScaleFactor: 1 })
page.on('pageerror', (e) => { console.error(e.message); process.exitCode = 1 })
await page.goto(`${at}/scripts/stills.html`); await page.waitForFunction(() => window.still)
for (const id of some.length ? some : await page.evaluate(() => window.ids)) {
  const png = Buffer.from((await page.evaluate((i) => window.still(i), id)).split(',')[1], 'base64')
  const out = await sharp(png).webp({ quality: 74, alphaQuality: 70, effort: 6 }).toBuffer()
  writeFileSync(`public/stage/${id}.webp`, out); console.log(id, Math.round(out.length / 1024), 'KB')
}
await browser.close()
