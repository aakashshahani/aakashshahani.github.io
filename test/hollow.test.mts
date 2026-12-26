import assert from 'node:assert/strict'
import test from 'node:test'
import { hollow } from '../src/station/city/hollow.ts'
import { read } from './kit.mts'

test('an emptied function hands back nothing, and light that was passed in goes on', () => {
  const s = hollow('float a( float x ) { if ( x > 0.0 ) { return 1.0; } return 2.0; } vec3 b( vec2 p, vec3 glow ) { return glow * 2.0; } vec2 c( vec2 p, out float wake ) { wake = 1.0; return p; } void main() { a( 1.0 ); }', ['a', 'b', 'c'])
  assert.match(s, /float a\( float x \) \{ return float\( 0\.0 \); \}/); assert.match(s, /vec3 glow \) \{ return glow; \}/); assert.match(s, /wake = float\( 0\.0 \); return vec2\( 0\.0 \); \}/)
  assert.match(s, /void main\(\) \{ a\( 1\.0 \); \}/)
  assert.throws(() => hollow(s, ['gone']), /not in the shader/)
})

test('everything the short wall shader leaves out is a function of the whole one', () => {
  const glsl = ['shops', 'shows', 'famous', 'touch', 'ground', 'light', 'blocks'].map((f) => read(`src/station/city/${f}.ts`)).join('\n'), names = /const CLOSE = \[([^\]]+)\]/.exec(glsl)![1].match(/\w+/g)!
  assert.ok(names.length > 5); for (const n of names) assert.match(glsl, new RegExp(`(vec[234]|float|void) ${n}\\(`), n)
})
