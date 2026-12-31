// Opens the built site in Chrome and fails if a page does not come up, writes an error in the console, asks for a file
// that is not there or has a shader that does not build. In the city it also goes from one address to another and runs "Check the water".
// It needs no graphics card (Chrome draws in software) and no browser of its own: it uses the Chrome that is installed,
// which GitHub's Ubuntu machines have. In software one picture of the city takes many seconds, so the harbour and the
// two places in the city are opened without their pictures: all their code runs, their files are fetched and their shaders are
// built, but only the small grids of the water are drawn.
//   npm run build && node scripts/spa-routes.mjs && node scripts/open-pages.mjs [part of a name]
import { createReadStream, existsSync, mkdirSync, statSync } from 'node:fs'
import http from 'node:http'
import { extname } from 'node:path'
import { chromium } from 'playwright'

const DIST = process.env.DIST ?? 'dist', SHOTS = process.env.SHOTS // a folder for a picture of each page, if wanted
/** the wave's shader against the exact answers: mean error in metres for 100, 200, 400 and 800 cells */
async function water(tab) {
  await tab.locator('.st-line [aria-current=location]').click(); await tab.getByRole('button', { name: 'Check the water' }).click()
  for (const [dam, name] of [['wet', 'Into shallow water'], ['dry', 'On to a dry street']]) {
    await tab.locator('.st-water').getByRole('button', { name }).click()
    await tab.waitForSelector('.st-water:not([data-off])', { timeout: 10000 }).catch(() => {})
    const off = (await (await tab.waitForSelector('.st-water[data-off]', { timeout: 120000 })).getAttribute('data-off')).split(' ').map(Number)
    console.log(`      water, ${dam}: ${off.map((v) => `${(v * 1000).toFixed(2)} mm`).join(', ')}`)
    if (!(off.length === 4 && off[0] < 0.012 && off[3] < 0.0016 && off.every((v, i) => !i || v < off[i - 1] * 0.65))) throw new Error(`the water is too far from the exact answer: ${off}`)
  }
}
/** from one thing in the city to the next by address, before he has been anywhere else */
async function about(tab) {
  await water(tab)
  for (const to of ['chess', 'city']) { await tab.evaluate((h) => { location.hash = h }, to); await tab.waitForTimeout(1500) }
}
const stage = (name) => `main.st[data-stage='${name}']`
// every page: its address, what shows that it has come up, and the most seconds it may take in software
const PAGES = [
  { name: 'front page', at: '/', up: 'main h1', canvas: true, most: 60 },
  { name: 'work', at: '/work', up: 'main h1:text("Work")', most: 30 },
  { name: 'about', at: '/about', up: 'main h1:text("About")', most: 30 },
  { name: 'contact', at: '/contact', up: 'main h1:text("Contact")', most: 30 },
  { name: 'old link to work', at: '/#work', up: 'main h1:text("Work")', most: 30 },
  { name: 'harbour', undrawn: true, at: '/hk', up: stage('harbour'), most: 120 },
  { name: 'city', undrawn: true, at: '/hk#city', up: stage('city'), most: 180, then: about },
  { name: 'ferry, old link', undrawn: true, at: '/#ferry', up: stage('ferry'), most: 180 },
  { name: 'project page', at: '/work/tickforge', up: 'main h1:text("tickforge")', canvas: true, most: 60 },
  { name: 'wrong address', at: '/no-such-page', up: 'main h1:text("Nothing here.")', status: 404, most: 20 },
  { name: 'no WebGL', at: '/', up: 'main h1', blind: true, most: 30 },
  { name: 'city, no WebGL', at: '/hk', up: 'main.st-flat h1', blind: true, most: 30 },
]
const KIND = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.wasm': 'application/wasm', '.mp3': 'audio/mpeg', '.mp4': 'video/mp4', '.webm': 'video/webm', '.pdf': 'application/pdf' }

// as GitHub Pages answers: /hk is hk.html, and anything unknown is 404.html with the status 404
const isFile = (p) => existsSync(p) && statSync(p).isFile()
const server = http.createServer((ask, answer) => {
  const path = decodeURIComponent(new URL(ask.url, 'http://x').pathname)
  const file = path.includes('..') ? undefined : [path, `${path}.html`, `${path}index.html`].map((p) => DIST + p).find(isFile)
  const send = file ?? `${DIST}/404.html`, size = statSync(send).size, part = /^bytes=(\d+)-(\d*)$/.exec(ask.headers.range ?? '')
  const head = { 'content-type': KIND[extname(send)] ?? 'application/octet-stream', 'accept-ranges': 'bytes' }
  if (file && part) {
    const from = Number(part[1]), to = part[2] ? Math.min(Number(part[2]), size - 1) : size - 1
    answer.writeHead(206, { ...head, 'content-range': `bytes ${from}-${to}/${size}`, 'content-length': to - from + 1 }); createReadStream(send, { start: from, end: to }).pipe(answer)
  } else { answer.writeHead(file ? 200 : 404, { ...head, 'content-length': size }); createReadStream(send).pipe(answer) }
})
await new Promise((ok) => server.listen(0, '127.0.0.1', ok))
const HOME = `http://127.0.0.1:${server.address().port}`
if (SHOTS) mkdirSync(SHOTS, { recursive: true })

/** a page that is busy or has crashed must not hold the whole run up */
const soon = (what, secs = 20) => { let clock; return Promise.race([what, new Promise((_, no) => { clock = setTimeout(() => no(new Error('no answer from the page')), secs * 1000) })]).finally(() => clearTimeout(clock)) }
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio'] })
let bad = 0
for (const page of PAGES.filter((q) => q.name.includes(process.argv[2] ?? ''))) {
  const wrong = [], began = performance.now(), context = await browser.newContext({ viewport: { width: 1000, height: 600 } })
  const tab = await context.newPage()
  // other people's servers are not what is tested here
  await tab.route((u) => u.origin !== HOME && u.protocol.startsWith('http'), (r) => r.abort())
  tab.on('pageerror', (e) => wrong.push(`error: ${e.message}`))
  tab.on('console', (m) => { const from = m.location().url; if (m.type() === 'error' && !(page.blind && m.text().includes('Error creating WebGL context')) && !(m.text().startsWith('Failed to load resource') && (!from.startsWith(HOME) || page.status))) wrong.push(`console: ${m.text().slice(0, 300)}`) })
  tab.on('response', (r) => { if (r.url().startsWith(HOME) && r.status() >= 400 && !(page.status && r.request().isNavigationRequest())) wrong.push(`missing: ${r.url().slice(HOME.length)}`) })
  if (page.undrawn) await tab.addInitScript(() => {
    const { prototype: gl } = WebGL2RenderingContext, link = gl.linkProgram, all = [], rows = new WeakMap(), view = gl.viewport
    gl.linkProgram = function (p) { all.push([this, p]); link.call(this, p) }
    // the site itself does not ask whether a program was built, since that holds the picture up
    window.unbuilt = () => all.filter(([c, p]) => c.isProgram(p) && !c.isContextLost() && !c.getProgramParameter(p, c.LINK_STATUS)).map(([c, p]) => (c.getProgramInfoLog(p) || 'no reason given').slice(0, 300))
    gl.viewport = function (x, y, w, h) { rows.set(this, h); view.call(this, x, y, w, h) }
    for (const name of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced', 'drawRangeElements']) { const was = gl[name]; gl[name] = function (...what) { if (rows.get(this) <= 2) was.apply(this, what) } }
  })
  if (page.blind) await tab.addInitScript(() => { const was = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (kind, ...more) { return /webgl/.test(kind) ? null : was.call(this, kind, ...more) } })
  try {
    const first = await tab.goto(HOME + page.at, { waitUntil: 'commit' })
    if (first.status() !== (page.status ?? 200)) wrong.push(`answered ${first.status()}`)
    await tab.waitForSelector(page.up, { state: 'attached', timeout: page.most * 1000 })
    if (page.canvas) await tab.waitForSelector('canvas', { state: 'attached', timeout: 20000 })
    page.took = (performance.now() - began) / 1000
    if (page.then) await page.then(tab)
    await tab.waitForTimeout(2000) // what goes wrong just after
  } catch (why) { wrong.push(`${page.took ? '' : 'did not come up: '}${why.message.split('\n')[0]}, at ${await soon(tab.evaluate(() => document.querySelector('main')?.dataset.stage ?? document.title)).catch(() => '?')}`) }
  if (page.undrawn) try { for (const why of await soon(tab.evaluate(() => window.unbuilt()), 60)) wrong.push(`shader: ${why}`) } catch (why) { wrong.push(`shaders: ${why.message.split('\n')[0]}`) }
  if (SHOTS) await tab.screenshot({ path: `${SHOTS}/${page.name.replaceAll(' ', '-')}.png`, timeout: 60000 }).catch((why) => console.log(why.message.split('\n')[0]))
  await soon(context.close()).catch(() => {})
  console.log(`${wrong.length ? 'WRONG' : 'ok   '} ${page.name.padEnd(14)} ${page.took ? `up after ${page.took.toFixed(1)} s` : ''} (${((performance.now() - began) / 1000).toFixed(0)} s in all)`)
  for (const w of new Set(wrong)) console.log(`      ${w}`)
  if (wrong.length) bad++
}
await soon(browser.close()).catch(() => {}); server.closeAllConnections(); server.close()
if (bad) console.log(`${bad} of them not right`)
process.exit(bad ? 1 : 0)
