// The city is about Hong Kong and about nothing else: no project of its maker is named anywhere in it, and he himself once
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { test } from 'node:test'
import { profile, projects } from '../src/data/content.ts'
import { SHOPS, STATIONS } from '../src/station/data.ts'
import { STICKS, SETS, FERRY, card } from '../src/station/guide.ts'
import { fare } from '../src/station/city/meter.ts'
import { today } from '../src/station/old.ts'
import { PLACES } from '../src/station/places.ts'
import { files, read, sources, texts } from './kit.mts'

registerHooks({ resolve: (name, from, next) => { try { return next(name, from) } catch (e) { if (name.startsWith('.')) return next(`${name}.ts`, from); throw e } } })
const S = 'src/station/', OLD = `${S}old.ts` // keeps the old addresses alive, and so has to know them
const code = [...sources.filter((p) => p.startsWith(S)), ...['station', 'shops', 'chess', 'fold', 'hands', 'places'].map((f) => `${S}${f}.css`)]
// the city is one of the projects now, and may say its own name
const own = [...new Set(projects.filter((p) => p.id !== 'hongkong').flatMap((p) => [p.id, p.name.toLowerCase()]))]

test('no project is named in the city, in no file, not even in a comment', () => {
  assert.ok(code.length > 60 && own.length >= projects.length - 1)
  for (const p of code) if (p !== OLD) { const s = read(p).toLowerCase(); for (const n of own) assert.ok(!new RegExp(`(?<![\\w-])${n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\w-])`).test(s), `${p} names ${n}`) }
})

test('nothing said or written is about a resume, a job or a portfolio, but for the two ways back', () => {
  const said = code.filter((p) => /\.tsx?$/.test(p) && p !== OLD).flatMap((p) => texts(p).map((t) => ({ ...t, p })))
  for (const { text, line, p } of said) assert.doesNotMatch(text, /\bresumes?\b|\bcurriculum\b|linkedin|github|mailto:|case stud|\bmy projects?\b|\bprojects?\b(?! *\()/i, `${p}:${line}: ${text}`)
  assert.equal(said.filter((t) => /portfolio/i.test(t.text)).length, 1, 'one small link back')
  const [first, last] = profile.name.split(' '), him = said.filter((t) => new RegExp(`${first}|${last}`, 'i').test(t.text))
  assert.deepEqual([...new Set(him.map((t) => t.text.trim()))], [`Made by ${profile.name}`], 'his name stands in one line')
  assert.deepEqual(him.map((t) => t.p).sort(), [`${S}Panels.tsx`, `${S}StationHome.tsx`], 'in the menu, and on the list for browsers without the city, which has no menu')
  for (const p of code) if (p !== OLD) assert.doesNotMatch(read(p).replace(`Made by ${profile.name}`, ''), new RegExp(last, 'i'), p)
})

test('landmarks are named, districts and the makers of things are not', () => {
  const names = /tsim sha tsui|mong kok|wan chai|causeway bay|kowloon|sham shui po|hung hom|happy valley|north point|panasonic|coca.cola|尖沙咀|尖東|旺角|中環|灣仔|銅鑼灣|佐敦|北角|筲箕灣|堅尼地城|九龍|深水埗|跑馬地|紅磡/i
  for (const p of code) if (/\.tsx?$/.test(p)) for (const { text, line } of texts(p)) assert.doesNotMatch(text, names, `${p}:${line}`)
})

test('nothing in the city is taken from the portfolio page', () => {
  for (const p of code) if (/\.tsx?$/.test(p)) assert.doesNotMatch(read(p), /from '\.\.\/(\.\.\/)?(data|live|views|home|world)\//, p)
})

test('the credit for the city data is still there', () => {
  assert.match(read(`${S}StationHome.tsx`), /<p className="st-credit">3D city data: Lands Department, HKSAR Government, <a href="https:\/\/portal\.csdi\.gov\.hk"/)
})

test('every old address leads somewhere that exists', () => {
  const home = read(`${S}StationHome.tsx`), hashes = [...home.match(/const FAR: .*/)![0].matchAll(/hash: '(\w+)'/g)].map((m) => m[1]), errands = [...home.match(/const ERRANDS = \[(.*)\]/)![1].matchAll(/'(\w+)'/g)].map((m) => m[1])
  const there = new Set([...hashes, ...errands, ...SHOPS, ...STATIONS.map((s) => s.id), 'harbour', 'places'])
  for (const id of [...projects.filter((p) => read(OLD).includes(`${p.id}:`)).map((p) => p.id), 'trade', 'work', 'projects', 'contact', 'experience', 'journey', 'resume', 'skills']) assert.ok(there.has(today(id)), `#${id} leads to ${today(id)}`)
  for (const id of ['tickforge', 'pokersim', 'urbanflow', 'splatforge', 'scholarlens', 'highwater', 'tradepulse', 'fraudguard', 'newsrec', 'jobhunt']) assert.notEqual(today(id), id, `#${id} was an address`)
  for (const id of [...there, 'trade=abc', '']) assert.equal(today(id), id)
  // where the cards' buttons go, and the places
  for (const s of STATIONS) assert.ok(there.has(card(s.id).go![0]), s.id)
  for (const p of PLACES) assert.ok(p.id === 'map' || there.has(p.id), p.id)
})

test('the taxi charges what a red taxi charges', () => {
  // from the Transport Department's table: 29 for the first two kilometres, 2.1 a step up to 102.5, then 1.4
  for (const [m, wait, pay] of [[0, 0, 29], [2000, 0, 29], [2001, 0, 31.1], [2000, 60, 31.1], [3000, 0, 39.5], [9000, 0, 102.5], [9200, 0, 103.9]]) assert.equal(fare(m, wait), pay, `${m} m and ${wait} s`)
})

test('what the guide says is short, and in plain signs', () => {
  const all = [...STICKS.map((s) => s.say), ...FERRY.map(([, s]) => s), ...SHOPS.map((id) => card(id).text), ...STATIONS.map((s) => card(s.id).text)]
  for (const s of all) assert.ok(s.length < 190 && !/[—–]/.test(s), s)
  assert.equal(SETS.length, 5)
  assert.ok([...files.keys()].every((f) => !/\/station\/poker\//.test(f)), 'the card table is gone')
})
