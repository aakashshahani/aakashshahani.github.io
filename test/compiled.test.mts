import assert from 'node:assert/strict'
import { readdirSync } from 'node:fs'
import test from 'node:test'
import { compiled } from '../src/station/compiled.ts'
import { read } from './kit.mts'

type Args = Parameters<typeof compiled>
/** a renderer whose two materials take their time */
function slow() {
  const props = new Map<string, { currentProgram?: { isReady(): boolean } }>(), at = { a: false, b: false }
  props.set('a', { currentProgram: { isReady: () => at.a } }); props.set('b', { currentProgram: { isReady: () => at.b } })
  const r = { compile: () => new Set(['a', 'b']), extensions: { has: () => true }, properties: { get: (m: string) => props.get(m) ?? {} } }
  let done = false; const over = compiled(r as unknown as Args[0], {} as Args[1], {} as Args[2]).then(() => { done = true })
  return { props, at, over, done: () => done }
}
const wait = (ms: number) => new Promise((ok) => setTimeout(ok, ms))

test('shaders are waited for until the last one is ready', async () => {
  const q = slow(); q.at.a = true; await wait(40); assert.equal(q.done(), false); q.at.b = true; await q.over; assert.ok(q.done())
})

test('a material thrown away while its shader is built does not hold everything up for ever', async () => {
  const q = slow(); await wait(15); q.props.delete('a'); q.at.b = true; await Promise.race([q.over, wait(500)]); assert.ok(q.done())
})

test("nobody uses three's own wait, which breaks then", () => {
  for (const f of readdirSync('src', { recursive: true, encoding: 'utf8' })) if (/\.tsx?$/.test(f) && !f.endsWith('compiled.ts')) assert.ok(!read(`src/${f.replaceAll('\\', '/')}`).includes('.compileAsync('), f)
})
