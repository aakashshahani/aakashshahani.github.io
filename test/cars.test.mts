// Traffic: who signals, who follows whom, and how the kinds are mixed
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { test } from 'node:test'
import { read } from './kit.mts'
import { bend, blink, order } from '../src/station/city/rules.ts'

test('a car signals before it turns, goes on until it is round, and not on a straight road', () => {
  assert.equal(bend(0, 0.05, 0, 0), 0); assert.equal(bend(0, 0.9, 0, 0), 1); assert.equal(bend(0, -0.9, 0, 0), -1)
  assert.equal(bend(0.9, 1.0, 0.1, 1), 1, 'half way round it still blinks'); assert.equal(bend(1.0, 1.0, 1.0, 1), 0, 'round')
  assert.equal(bend(3.1, -3.1, 3.1, 0), 0, 'past the half turn it is the same way')
})

test('the lamp on that side blinks and the other does not', () => {
  let on = 0, turns = 0, was = false; for (let t = 0; t < 60; t += 0.02) { const b = blink(t, 3, 1); assert.ok(b.left < 1); if (b.right > 1) on++; if (b.right > 1 !== was) { was = !was; turns++ } }
  assert.ok(on / 3000 > 0.4 && on / 3000 < 0.6); assert.ok(turns / 2 > 70 && turns / 2 < 110, `${turns / 2} a minute`)
  assert.ok(blink(1, 0, 0).left < 1 && blink(1, 0, 0).right < 1)
})

test('the kinds are mixed, not in blocks', () => {
  const l = order({ taxi: 25, bus: 12, van: 10 }); assert.equal(l.length, 47); assert.equal(l.filter((k) => k === 'bus').length, 12)
  for (let i = 0; i + 8 <= l.length; i++) assert.ok(l.slice(i, i + 8).includes('bus'), `no bus from ${i}`)
})

// those are written for the page, where a file is found without its ending
registerHooks({ resolve: (what, from, next) => { try { return next(what, from) } catch (e) { if (what.startsWith('.')) return next(`${what}.ts`, from); throw e } } })
const { along, alloy, auto, SHAPES } = await import('../src/station/autos.ts')
const { GLYPHS } = await import('../src/station/traffic.ts')

test('each private car has the size it says, stands on its wheels and is whole', () => {
  for (const kind of ['car', 'suv', 'mpv', 'van'] as const) {
    const g = auto(kind), S = SHAPES[kind], p = g.getAttribute('position'), high = Math.max(...S.top.map(([, y]) => y)); g.computeBoundingBox(); const { min, max } = g.boundingBox!
    for (const name of Object.keys(g.attributes)) assert.ok((g.getAttribute(name).array as Float32Array).every(Number.isFinite), `${kind}: ${name}`)
    assert.ok(Math.abs(max.x - min.x - S.long) < 0.12, `${kind} is ${(max.x - min.x).toFixed(2)} m long`)
    assert.ok(max.z - min.z > S.wide && max.z - min.z < S.wide + 0.45, `${kind} with its mirrors is ${(max.z - min.z).toFixed(2)} m wide`); assert.ok(Math.abs(max.z + min.z) < 0.01, 'both sides alike')
    assert.ok(Math.abs(max.y - high) < 0.06, `${kind} is ${max.y.toFixed(2)} m high`); assert.ok(min.y > 0.1 && min.y < 0.35, `${kind} hangs ${min.y.toFixed(2)} m over the road`)
    assert.ok(p.count / 3 < 9000, `${kind} has ${p.count / 3} triangles`)
    // the arches leave the wheels room, and the roof runs without a step
    for (const a of S.axles) assert.ok(Math.abs(a) + S.r + 0.05 < S.long / 2, kind)
    const top = along(S.top); for (let x = S.back + 0.2; x < S.front - 0.1; x += 0.05) assert.ok(Math.abs(top(x + 0.05) - top(x)) < 0.06, `${kind} at ${x.toFixed(2)}`)
  }
  assert.ok(alloy(0.34, 0.22).getAttribute('position').count / 3 < 1500)
})

test('no two number plates are the same', () => {
  const code = read('src/station/city/cars.ts'), many = [...code.matchAll(/\bn: (\d+),/g)].map((m) => +m[1]), all = new Set<string>(); assert.equal(many.length, 8); assert.ok(code.includes('* 2654435761u') && code.includes('ALL.indexOf(c.kind) * 128 + c.i'))
  assert.equal(GLYPHS.length, 33); assert.ok(!/[IOQ]/.test(GLYPHS)); let cars = 0
  many.forEach((n, kind) => { assert.ok(n <= 32); for (let i = 0; i < 128; i++, cars++) { const q = Math.imul(kind * 128 + i + 1, 2654435761) >>> 0; all.add(`${GLYPHS[q % 23]}${GLYPHS[Math.floor(q / 23) % 23]} ${100 + (Math.floor(q / 529) % 9900)}`) } })
  assert.equal(all.size, cars); assert.equal(cars, 1024) // those on the other roads take the numbers after the first
})
