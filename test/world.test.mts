// The files behind the 3D world: all there, spelled right, whole, and the right way up
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { basename } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { gunzipSync } from 'node:zlib'
import sharp from 'sharp'
import { SHOPS, STATIONS, WALLS } from '../src/station/data.ts'
import { card } from '../src/station/guide.ts'
import { LESSONS } from '../src/station/lessons.ts'
import { PLACES } from '../src/station/places.ts'
import { ORDER } from '../src/stage/order.ts'
import { bytes, constant, files, glb, read, sources, texts } from './kit.mts'

const S = 'src/station/'
const stops = STATIONS.map((s) => s.id)
const screens: { id: string }[] = constant(`${S}city/shows.ts`, 'SCREENS')
const cast: { file: string }[] = constant(`${S}people.ts`, 'CAST'), bodies: { file: string }[] = constant(`${S}city/cast.ts`, 'BODIES'), folk = ['man', ...new Set([...cast, ...bodies].map((c) => c.file))]
const windows: { id: string }[] = constant(`${S}night.ts`, 'SHOPS')
const places = Object.keys(constant(`${S}StationHome.tsx`, 'FAR'))
/** The folders of the city, and which of them are only ever seen from afar and so have one look, not two. */
const towns = sources.flatMap((p) => [...read(p).matchAll(/new Blocks\([\w.]+, '([^']+)'(?:, (true|false))?/g)].map((m) => ({ dir: m[1], single: m[2] === 'true' })))
const index = (dir: string): { id: string }[] => JSON.parse(read(`public${dir}/index.json`))

// ---- what the voices say
interface Line { id: string; yue: string; en: string; by?: string; at?: string }
const C = `${S}chatter.ts`, lines: Line[] = [...constant(C, 'CHATTER'), ...Object.values(constant(C, 'TREAT')), ...Object.values(constant(C, 'SHOT')), ...constant(C, 'YELL'), ...constant(C, 'BUMP'), ...Object.values(constant(C, 'SOLD'))] as Line[]
const runners: { id: string; name: string }[] = constant(`${S}runners.ts`, 'RUNNERS')
const said = [...lines.map((l) => l.id), ...constant(`${S}sound.ts`, 'FAR'), 'race-off', 'race-home', ...runners.map((r) => `win-${r.id}`), ...[...WALLS, 'thanks'].flatMap((id) => ['w', 'm'].map((w) => `fare-${id}-${w}`))].map((n) => `say-${n}`)
const announced = ['doors', 'gap', 'to-central', 'to-tsuenwan', ...stops.map((id) => `next-${id}`)].flatMap((n) => ['yue', 'cmn', 'en'].map((l) => `${n}.${l}`))

// ---- file names that are put together while the page runs: each kind, and all it can come to
const cityLooks = () => towns.flatMap(({ dir, single }) => index(dir).flatMap(({ id }) => (single ? [''] : ['', 's']).flatMap((far) => {
  const name = `${dir}/${id}${far}.hk`
  if (!files.has(name)) return [name]
  const b = bytes(`public${name}`), n = b.readUInt32LE(0), { parts } = JSON.parse(b.toString('utf8', 4, 4 + n)) as { parts: { q: number; v: [number, number]; i: [number, number] }[] }
  for (const p of parts) for (const [at, len] of [p.v, p.i]) assert.ok(4 + n + at + len <= b.length, `${name} is cut short`)
  return [name, ...parts.map((p) => `${dir}/${id}_${p.q}${far}.ktx2`)]
})))
const tiles: [number, number][] = JSON.parse(read('public/city/tiles.json'))
const big = (f: string) => JSON.parse(read(`public/city/big/${f}.json`)), squares: string[] = [...big('far'), ...big('near')].map((q: { id: string }) => q.id)
const FILMED = ['tickforge', 'highwater', 'splatforge', 'scholarlens', 'pokersim', 'urbanflow', 'tradepulse', 'fraudguard', 'newsrec', 'jobhunt'] // for the front page
const SHAPES = ['globe', ...ORDER]
const MADE: Record<string, () => string[]> = {
  '/station/live/*.mp4': () => FILMED.map((id) => `/station/live/${id}.mp4`),
  '/station/live/*.webp': () => FILMED.map((id) => `/station/live/${id}.webp`),
  '/station/live/small/*.webp': () => [...FILMED, 'proteinbind'].map((id) => `/station/live/small/${id}.webp`),
  '/station/tex/*.webp': () => sources.flatMap((p) => [...read(p).matchAll(/\btex\('(\w+)'/g)].map((m) => `/station/tex/${m[1]}.webp`)),
  '/station/*_light.webp': () => sources.flatMap((p) => [...read(p).matchAll(/\blightmap\('(\w+)'/g)].map((m) => `/station/${m[1]}_light.webp`)),
  '/station/people/*.glb': () => folk.map((f) => `/station/people/${f}.glb`),
  '/station/fonts/*.woff2': () => ['/station/fonts/song.woff2', '/station/fonts/sans.woff2'],
  '/station/voice/*.mp3': () => [...said, ...announced].map((n) => `/station/voice/${n}.mp3`),
  '/station/wait/*.webp': () => places.map((p) => `/station/wait/${p}.webp`),
  '/og/*.jpg': () => ORDER.map((id) => `/og/${id}.jpg`),
  '/stage/*.webp': () => SHAPES.map((id) => `/stage/${id}.webp`),
  '/stage/*.bin.gz': () => SHAPES.map((id) => `/stage/${id}.bin.gz`),
  '/station/cards/*.webp': () => PLACES.map((p) => p.pic).map((p) => `/station/cards/${p}.webp`),
  '*/index.json': () => [...towns.map((t) => `${t.dir}/index.json`)],
  '*/**.hk': cityLooks,
  '*/*_**.ktx2': cityLooks,
  '*/*.hk': () => squares.map((q) => `/city/big/${q}.hk`),
  '*/*.ktx2': () => squares.map((q) => `/city/big/${q}.ktx2`),
  '*/*.json': () => ['/city/big/far.json', '/city/big/near.json'],
  '*/sheets.json': () => ['/city/big/sheets.json'],
  '*/*.gz': () => (JSON.parse(read('public/city/land/index.json')) as string[]).map((q) => `/city/land/${q}.gz`),
  '*/walk.gz': () => ['/city/isle/walk.gz'],
  '*/tall.gz': () => ['/city/isle/tall.gz'],
  '*/kerb.gz': () => ['/city/isle/kerb.gz'],
  '*/lamp.gz': () => ['/city/isle/lamp.gz'],
  '*/ground.ktx2': () => ['/city/big/ground.ktx2', '/city/isle/ground.ktx2'],
  '*/g*_*.ktx2': () => (big('sheets') as string[]).map((q) => `/city/big/g${q}.ktx2`),
  '*/g*_*_0s.ktx2': () => tiles.map(([x, z]) => `/city/g${x}_${z}_0s.ktx2`),
  '*/g*_*_0.ktx2': () => tiles.map(([x, z]) => `/city/g${x}_${z}_0.ktx2`),
}
/** Files whose folder is added by a helper in the same source file. */
const FOLDER: Record<string, string> = { [`${S}city.ts`]: '/city/', [`${S}city/splat.ts`]: '/city/', [`${S}city/big/big.ts`]: '/city/big/', [`${S}city/quarter.ts`]: '/city/isle/', 'src/live/nyc.tsx': '/demos/urbanflow/' }
const FILE = /^[^\s:]+\.(webp|png|jpe?g|gif|mp3|mp4|glb|ktx2|woff2|pdf|svg|json|gz|bin|hk|wasm|ico)$/

/** Every file the site asks for, and where it says so. */
function wanted() {
  const need = new Map<string, string>(), add = (f: string, by: string) => { if (!need.has(f)) need.set(f, by) }
  for (const p of sources) for (const { text, line } of texts(p)) {
    const by = `${p}:${line}`
    if (!FILE.test(text) || text === 'hong-kong.jpg' || text === './numbers.json') continue // the name a visitor's own photo is saved under; numbers that are built into the code
    if (text.includes('*')) { assert.ok(MADE[text], `${by} puts together names like ${text}: add that kind to MADE in this test`); for (const f of MADE[text]()) add(f, by) }
    else if (text.startsWith('/')) add(text, by)
    else { assert.ok(FOLDER[p], `${by} asks for ${text}: say in this test which folder it is in`); add(FOLDER[p] + text, by) }
  }
  for (const p of ['index.html', 'src/index.css', `${S}station.css`, 'public/site.webmanifest']) for (const m of read(p).matchAll(/(?:https:\/\/aakashshahani\.github\.io|["'(\s])(\/[\w./-]+\.\w+)(?=["')\s])/g)) if (!m[1].startsWith('/src/')) add(m[1], p)
  for (const f of ['basis_transcoder.js', 'basis_transcoder.wasm']) add(`/station/basis/${f}`, 'KTX2Loader')
  return need
}

test('every file the site asks for is there, with the same capitals', () => {
  const need = wanted(), lost: string[] = [], lower = new Map([...files.keys()].map((f) => [f.toLowerCase(), f]))
  assert.ok(need.size > 800, `only ${need.size} files found in the code: this test has gone blind`)
  for (const f of ['/og.jpg', '/station/first.webp', '/resumes/Aakash_Shahani_Resume.pdf', '/favicon.svg', '/station/voice/say-win-tarts.mp3']) assert.ok(need.has(f), `nothing asks for ${f}: this test has gone blind`)
  for (const [f, by] of need) if (!files.has(f)) lost.push(`${f} (${by})${lower.has(f.toLowerCase()) ? ` is there as ${lower.get(f.toLowerCase())}` : ''}`)
  assert.deepEqual(lost, [])
})

test('git has those files under the same names, and leaves none of them out', () => {
  const git = (...a: string[]) => execFileSync('git', ['-c', 'core.quotepath=off', ...a], { cwd: fileURLToPath(new URL('../', import.meta.url)), encoding: 'utf8' }).split('\n').filter(Boolean).map((f) => f.slice('public'.length))
  // Windows does not tell git when only the capitals of a name change, and the live site is made from git's names
  const kept = new Set(git('ls-files', 'public')), lower = new Map([...kept].map((f) => [f.toLowerCase(), f])), hidden = new Set(git('ls-files', '-o', '-i', '--exclude-standard', 'public'))
  const wrong = [...wanted().keys()].filter((f) => hidden.has(f) || (!kept.has(f) && lower.has(f.toLowerCase()))).map((f) => (hidden.has(f) ? `${f} is ignored by git, so it never reaches the live site` : `${f} is ${lower.get(f.toLowerCase())} in git`))
  assert.deepEqual(wrong, [])
})

test('no file is empty, cut short or something other than its name says', () => {
  const bad: string[] = []
  const boxes = (b: Buffer) => { const seen = []; let at = 0; while (at + 8 <= b.length) { let n = b.readUInt32BE(at); if (n === 1) n = Number(b.readBigUInt64BE(at + 8)); if (n < 8) return []; seen.push(b.toString('latin1', at + 4, at + 8)); at += n } return at === b.length ? seen : [] }
  const whole: Record<string, (b: Buffer) => boolean> = {
    webp: (b) => b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP' && b.readUInt32LE(4) + 8 === b.length,
    png: (b) => b.toString('latin1', 0, 8) === '\x89PNG\r\n\x1a\n' && b.toString('latin1', b.length - 8, b.length - 4) === 'IEND',
    jpg: (b) => b.readUInt32BE(0) >>> 8 === 0xffd8ff && b.readUInt16BE(b.length - 2) === 0xffd9,
    gif: (b) => /^GIF8[79]a/.test(b.toString('latin1', 0, 6)) && b.at(-1) === 0x3b,
    mp3: (b) => (b.toString('latin1', 0, 3) === 'ID3' || (b[0] === 0xff && b[1] >= 0xe0)) && b.length > 2000,
    mp4: (b) => { const k = boxes(b); return k[0] === 'ftyp' && k.includes('moov') && k.includes('mdat') },
    glb: (b) => b.toString('latin1', 0, 4) === 'glTF' && b.readUInt32LE(4) === 2 && b.readUInt32LE(8) === b.length,
    ktx2: (b) => { if (b.toString('latin1', 0, 12) !== '\xabKTX 20\xbb\r\n\x1a\n') return false; for (let i = 0; i < Math.max(1, b.readUInt32LE(40)); i++) if (Number(b.readBigUInt64LE(80 + i * 24) + b.readBigUInt64LE(88 + i * 24)) > b.length) return false; return true },
    woff2: (b) => b.toString('latin1', 0, 4) === 'wOF2' && b.readUInt32BE(8) === b.length,
    pdf: (b) => b.toString('latin1', 0, 5) === '%PDF-' && b.toString('latin1', b.length - 32).includes('%%EOF'),
    wasm: (b) => b.readUInt32BE(0) === 0x0061736d,
    json: (b) => JSON.parse(b.toString('utf8')) !== null,
    webmanifest: (b) => JSON.parse(b.toString('utf8')) !== null,
    gz: (b) => gunzipSync(b).length > 0,
    svg: (b) => /<svg[\s\S]*<\/svg>\s*$/.test(b.toString('utf8')),
    hk: (b) => { if (b[0] === 0x1f && b[1] === 0x8b) return gunzipSync(b).length > 0; const n = b.readUInt32LE(0); return n < b.length && Array.isArray(JSON.parse(b.toString('utf8', 4, 4 + n)).parts) },
  }
  for (const [f, size] of files) {
    if (!size) { bad.push(`${f} is empty`); continue }
    const check = whole[f.split('.').at(-1)!]
    if (!check) continue
    let good = false
    try { good = check(bytes(`public${f}`)) } catch { /* unreadable */ }
    if (!good) bad.push(`${f} is not a whole ${f.split('.').at(-1)} file`)
  }
  assert.deepEqual(bad, [])
})

test('no file is too large for GitHub, nor all of them together', () => {
  for (const [f, size] of files) assert.ok(size < 95e6, `${f} is ${(size / 1e6).toFixed(0)} MB`)
  const sum = [...files.values()].reduce((a, b) => a + b, 0) / 1e6
  assert.ok(sum < 900, `public/ is ${sum.toFixed(0)} MB`)
})

// ---- the right way up. A model's own picture coordinates count down from the top of the picture (glTF), so a
// picture made for a model must be handed over as it lies in the file, not flipped.
const body = (p: string, name: string) => { const s = read(p), a = s.indexOf(`function ${name}(`); assert.ok(a >= 0, `${p} has no ${name}`); return s.slice(a, s.indexOf('\n}', a)) }

test('Tia is the right way up', async () => {
  const { json, numbers } = await glb('public/station/hall.glb')
  const node = json.nodes.find((n: { name: string }) => n.name.startsWith('tia')), at = json.meshes[node.mesh].primitives[0].attributes
  const points = numbers(at.POSITION), uv = numbers(at.TEXCOORD_0), order = points.map((_, i) => i).sort((a, b) => points[a][1] - points[b][1]), n = Math.ceil(points.length / 20)
  const v = (of: number[]) => of.reduce((s, i) => s + uv[i][1], 0) / of.length, low = v(order.slice(0, n)), high = v(order.slice(-n))
  assert.ok(Math.abs(low - high) > 0.2, `her feet and head are at the same height in her picture: ${low}, ${high}`)
  const down = low > high // her feet are further down the picture than her head
  assert.match(body(`${S}materials.ts`, 'picture'), /imageOrientation: flip \? 'flipY' : 'none'/)
  assert.match(body(`${S}materials.ts`, 'picture'), /t\.flipY = false/)
  const call = read(`${S}dress.ts`).match(/const map = picture\('\/station\/tia\.webp'(, false)?\)([\s\S]*?)new THREE/)
  assert.ok(call, 'her picture is loaded another way now: check that she is not upside down, and tell this test')
  assert.equal(!call[1], !down, 'Tia is upside down: her picture is flipped while it loads, and her model does not expect that')
  assert.doesNotMatch(call[2], /flipY = true/)
})

test('the baked light lies on the rooms the right way up', async () => {
  const pour = body(`${S}materials.ts`, 'pour')
  const flipped = /flipY = true|imageOrientation: 'flipY'/.test(pour) || !/flipY = false/.test(pour)
  assert.match(read(`${S}engine.ts`), /UNPACK_FLIP_Y_WEBGL, false/)
  for (const room of ['hall', 'platform']) {
    const { data, info } = await sharp(bytes(`public/station/${room}_light.webp`)).removeAlpha().raw().toBuffer({ resolveWithObject: true })
    const { json, numbers } = await glb(`public/station/${room}.glb`)
    // between the pieces of wall and floor the picture is black: laid on right, few corners fall there
    let n = 0, black = 0, turned = 0
    const dark = (u: number, v: number) => { const i = (Math.min(info.height - 1, Math.floor(v * info.height)) * info.width + Math.min(info.width - 1, Math.floor(u * info.width))) * info.channels; return data[i] + data[i + 1] + data[i + 2] < 6 }
    for (const o of json.nodes) if (o.mesh !== undefined && /__(floor|tile|ceiling|steel)$/.test(o.name)) for (const p of json.meshes[o.mesh].primitives) for (const [u, v] of numbers(p.attributes.TEXCOORD_1)) { n++; if (dark(u, v)) black++; if (dark(u, 1 - v)) turned++ }
    assert.ok(n > 1000)
    const [is, other] = flipped ? [turned, black] : [black, turned]
    assert.ok(is < other * 0.7, `${room}: ${((100 * is) / n).toFixed(0)}% of its corners are unlit as it is laid on, ${((100 * other) / n).toFixed(0)}% the other way up`)
  }
})

test('the people carry their own pictures, and the height map is read as it lies', async () => {
  for (const f of folk) {
    const b = bytes(`public/station/people/${f}.glb`), json = JSON.parse(b.toString('utf8', 20, 20 + b.readUInt32LE(12)))
    assert.ok(json.images?.length, `${f} has no pictures`)
    for (const i of json.images) assert.ok(i.bufferView !== undefined && !i.uri, `${f}: a picture outside the model, which nothing turns the right way up`)
  }
  for (const p of sources) for (const m of read(p).matchAll(/loadAsync\('\/city\/peak\/under\.png'\)/g)) assert.match(read(p).slice(m.index, m.index + 420), /\.flipY = false/, `${p}: the land's heights are read upside down`)
})

// ---- the walls, the shops and the stops
test('everything shown in the city has its card and its voices', () => {
  assert.deepEqual(windows.map((w) => w.id).sort(), [...SHOPS].sort(), 'the shops on the street and in data.ts differ')
  assert.deepEqual(screens.map((s) => s.id).sort(), [...WALLS].sort(), 'the walls in the city and in data.ts differ')
  assert.equal(screens.length, constant(`${S}city/shows.ts`, 'SHOWS'))
  for (const id of [...WALLS, ...SHOPS, ...stops]) { const c = card(id); assert.ok(c?.name && c.zh && c.text, `${id} has no card`) }
  const ask = constant(`${S}city/fares.ts`, 'ASK')
  for (const id of WALLS) {
    assert.ok(ask[id], `no taxi passenger asks for ${id}`)
    for (const v of [`say-fare-${id}-w`, `say-fare-${id}-m`]) assert.ok(files.has(`/station/voice/${v}.mp3`), `${id} has no ${v}.mp3`)
  }
  for (const id of stops) for (const l of ['yue', 'cmn', 'en']) assert.ok(files.has(`/station/voice/next-${id}.${l}.mp3`), `${id} has no next-${id}.${l}.mp3`)
  for (const l of LESSONS) { assert.ok(files.has(`/station/voice/say-${l.id}.mp3`), l.id); assert.equal(l.yue, lines.find((q) => q.id === l.id)?.yue ?? l.yue, l.id) }
})

test('the speech bubbles say what the voices say', () => {
  const py = read('station/voices.py'), spoken = new Map([...py.matchAll(/"([\w-]+)": \("([^"]+)", (?:(?:WOMAN|MAN)2?|"[ab][mf]_\w+")\)/g)].map((m) => [m[1], m[2]]))
  assert.ok(spoken.size > 80)
  const plain = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '')
  for (const l of lines) assert.equal(plain(l.yue || l.en), plain(spoken.get(l.id) ?? ''), `${l.id}: the bubble and the recording differ`)
  for (const r of runners) assert.equal(plain(spoken.get(`win-${r.id}`) ?? ''), plain(`${r.name} wins it`), r.name)
  assert.equal(new Set(lines.map((l) => l.id)).size, lines.length, 'two lines share a recording')
  for (const l of lines) { if (l.by) assert.ok(cast.some((c) => c.file === l.by), `${l.id} is said by ${l.by}, who does not exist`); if (l.at) assert.ok(stops.includes(l.at), `${l.id} belongs to no stop`) }
})

test('files left in the voice and picture folders are used', () => {
  const used = new Set(wanted().keys())
  assert.deepEqual([...files.keys()].filter((f) => /^\/station\/(voice|wait|cards|tex)\//.test(f) && !used.has(f)).map((f) => basename(f)), [])
})
