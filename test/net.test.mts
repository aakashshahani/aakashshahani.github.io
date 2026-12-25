import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Jobs, load } from '../src/station/net.ts'

const answer = (...codes: (number | 'down')[]) => { let n = 0; globalThis.fetch = (async () => { const c = codes[Math.min(n++, codes.length - 1)]; if (c === 'down') throw new TypeError('no network'); return new Response('x', { status: c }) }) as typeof fetch; return () => n }

test('a dropped download is asked for again', async () => { const n = answer('down', 503, 200); assert.equal((await load('/a', 3, 1)).status, 200); assert.equal(n(), 3) })
test('it gives up after three', async () => { const n = answer('down'); await assert.rejects(load('/a', 3, 1)); assert.equal(n(), 3) })
test('a file that is not there is asked for once', async () => { const n = answer(404); await assert.rejects(load('/a', 3, 1), /404/); assert.equal(n(), 1) })
test('failed work is tried again by whoever waits next, good work is not', async () => {
  let a = 0, b = 0; const jobs = new Jobs()
  jobs.add(async () => { if (++a < 3) throw new Error('lost') }); jobs.add(async () => { b++ })
  await assert.rejects(jobs.done()); await jobs.done()
  assert.deepEqual([a, b], [3, 1])
})
