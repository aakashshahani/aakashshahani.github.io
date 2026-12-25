// The words on the site: drawable in its own fonts, short enough for their boards, and free of what must not be there
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { inflateSync } from 'node:zlib'
import { bytes, constant, files, font, read, sources, texts } from './kit.mts'

const sans = font('public/station/fonts/sans.woff2'), song = font('public/station/fonts/song.woff2')

test('every Chinese character in the station is in the font that is sent with it', () => {
  assert.ok(sans.size > 90 && song.size > 300, `${sans.size} and ${song.size} characters`)
  const lost = new Map<string, string>()
  let seen = 0
  for (const p of sources.filter((q) => q.startsWith('src/station/'))) for (const { text, line } of texts(p)) for (const c of text) if (/[\u2e80-\u9fff\uf900-\ufaff\uff00-\uffef\u{20000}-\u{3ffff}]/u.test(c)) { seen++; if (!song.has(c)) lost.set(c, `${p}:${line}`) }
  assert.ok(seen > 500, `only ${seen} Chinese characters found: this test has gone blind`)
  assert.deepEqual([...lost], [], 'run python station/fonts.py')
})

test('every other character in the station is in the Latin font', () => {
  const lost = new Map<string, string>()
  // arrows and suits of cards come from the visitor's own fonts
  for (const p of sources.filter((q) => q.startsWith('src/station/'))) for (const { text, line } of texts(p)) for (const c of text) if (c >= ' ' && c < '\u2e80' && !sans.has(c) && !'▲▼♠♥♦♣'.includes(c)) lost.set(c, `${p}:${line}`)
  assert.deepEqual([...lost], [])
})

const PHONE = /(?<![\d,.])(?:\+\d{1,3}[\s-]?\d{3,4}[\s-]?\d{3,4}|\(\d{3}\)\s?\d{3}[\s-]\d{4}|\d{3}[-.]\d{3}[-.]\d{4}|[2-9]\d{3}[\s-]\d{4})(?![\d,.])|\btel:/
const banned = (text: string) => (/[\u2014\u2015]|&mdash;/.test(text) ? 'an em dash' : /premium\s*toys/i.test(text) ? 'Premium Toys' : PHONE.test(text) ? 'a phone number' : '')

test('no em dash, phone number or name that must not be shown', () => {
  for (const s of ['+852 9123 4567', '9123 4567', '(813) 555-1234', '813-555-1234', 'tel:123']) assert.equal(banned(s), 'a phone number', s)
  const bad: string[] = []
  for (const p of sources) for (const { text, line } of texts(p)) if (banned(text)) bad.push(`${p}:${line} has ${banned(text)}: ${text.trim().slice(0, 80)}`)
  for (const p of ['index.html', 'public/site.webmanifest', ...[...files.keys()].filter((f) => f.endsWith('.svg')).map((f) => `public${f}`)]) {
    const text = read(p).replace(/<!--[\s\S]*?-->/g, '')
    if (banned(text)) bad.push(`${p} has ${banned(text)}`)
  }
  assert.deepEqual(bad, [])
})

test('the resume that is offered has no phone number', () => {
  for (const f of files.keys()) if (f.endsWith('.pdf')) {
    const b = bytes(`public${f}`), raw = b.toString('latin1')
    let text = ''
    for (const m of raw.matchAll(/stream\r?\n/g)) {
      let page = ''
      try { page = inflateSync(b.subarray(m.index + m[0].length)).toString('latin1') } catch { continue }
      if (!/^BT\b/m.test(page)) continue
      // letters in brackets, with the gaps between them as numbers: a wide gap is a space
      for (const [, row] of page.matchAll(/\[((?:\((?:\\.|[^\\)])*\)|[^\]])*)\]\s*TJ/g)) { for (const q of row.matchAll(/\(((?:\\.|[^\\)])*)\)|(-?[\d.]+)/g)) text += q[2] ? (Number(q[2]) < -200 ? ' ' : '') : q[1].replace(/\\([()\\])/g, '$1'); text += '\n' }
    }
    assert.match(text, /Shahani/, `${f} cannot be read by this test any more`)
    assert.match(text, /University of South Florida/)
    assert.ok(!PHONE.test(text), `${f} has ${text.match(PHONE)?.[0]}`)
    assert.doesNotMatch(raw, /tel:/)
    assert.doesNotMatch(text, /premium\s*toys/i)
  }
})

test('the names of any three horses fit side by side over the big screen, large enough to read', () => {
  const src = read('src/station/races.ts'), from = src.indexOf('private write('), board = src.slice(from, src.indexOf('\n  }\n', from))
  // the board measures its rows and shrinks all of them to its own width: how small does the longest trio get?
  assert.match(board, /measureText\(s\)\.width[\s\S]*Math\.min\([^\n]*\(w \* seen - 28\) \/ all\)[\s\S]*c\.scale\(k, k\)/, 'the board no longer shrinks its rows to fit: check that no name runs into the next, and tell this test how')
  const px = Number(board.match(/`600 (\d+)px \$\{SANS\}`/)?.[1]), wide = Number(src.match(/this\.strip = sign\((\d+), 128/)?.[1]), gap = Number(board.match(/gap = (\d+)/)?.[1])
  assert.ok(px && wide && gap)
  const names = (constant('src/station/runners.ts', 'RUNNERS') as { name: string }[]).map((r) => ({ name: r.name, long: 96 + sans.width(r.name, px, 600) })).sort((p, q) => q.long - p.long).slice(0, 3)
  const size = px * Math.min(1, (wide - 28) / (names.reduce((n, q) => n + q.long, 0) + 2 * gap))
  assert.ok(size >= 30, `${names.map((q) => q.name).join(', ')} together leave letters of ${size.toFixed(0)} px`)
})

test('the credit for the city data is written out where the real city is shown', () => {
  const src = read('src/station/StationHome.tsx'), real: string[] = constant('src/station/StationHome.tsx', 'REAL')
  for (const place of ['city', 'peak', 'ferry']) assert.ok(real.includes(place), `${place} shows the real city without the credit`)
  assert.equal(src.replace(/<a [^>]*>/g, '').split('3D city data: Lands Department, HKSAR Government, CSDI Portal').length - 1, 3, 'on the page, over the loading picture and on a photo')
})

test('no canvas filters: Safari ignores them, and what they were for comes out wrong there', () => {
  const bad = sources.filter((p) => /\.filter\s*=\s*['"`]/.test(read(p)))
  assert.deepEqual(bad, [])
})
