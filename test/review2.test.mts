// What review 2 asked for, where it can be checked without a browser: signs, boards, lanterns
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { test } from 'node:test'
import * as THREE from 'three'
import { projects } from '../src/data/content.ts'

registerHooks({ resolve: (name, from, next) => { try { return next(name, from) } catch (e) { if (name.startsWith('.')) return next(`${name}.ts`, from); throw e } } })
const { clearOf } = await import('../src/station/labels.ts')
const { arrival, POSTERS } = await import('../src/station/poster.ts')
const { LANTERNS } = await import('../src/station/lanterns.ts')
const { rise } = await import('../src/station/dawn.ts')

test('floating signs keep off the bars and off each other, the nearest first', () => {
  const sign = (id: string, x: number, y: number) => ({ id, x, y, w: 200, h: 36 })
  const sit = { left: 280, top: 300, right: 380, bottom: 342 } // the "Sit down" button
  assert.deepEqual(clearOf([sign('tv', 250, 336), sign('sofa', 100, 200), sign('lamp', 180, 210), sign('view', 100, 120)], [sit]).map((q) => q.id), ['sofa', 'view'])
})

test('a board on arrival is all in the picture, on a phone as on a wide screen, and large', () => {
  for (const where of Object.keys(POSTERS) as (keyof typeof POSTERS)[]) for (const aspect of [1440 / 810, 1280 / 720, 390 / 844]) {
    const { at, turn, wide, say, id } = POSTERS[where], v = arrival(where, aspect), tall = (wide * 672) / 768
    assert.ok(projects.some((p) => p.id === id) && say.split(' ').length <= 5, where)
    // the lens as engine.ts opens it
    const half = Math.tan((v.fov * Math.PI) / 360) * (aspect < 1.5 ? Math.min(1.5 / aspect, 1.75) : 1)
    const c = new THREE.PerspectiveCamera((Math.atan(half) * 360) / Math.PI, aspect, 0.1, 100); c.position.set(...v.p); c.lookAt(...v.t); c.updateMatrixWorld()
    const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => new THREE.Vector3(at[0] + Math.cos(turn) * a * wide / 2, at[1] + b * tall / 2, at[2] - Math.sin(turn) * a * wide / 2).project(c))
    for (const q of corners) assert.ok(Math.abs(q.x) < 1 && Math.abs(q.y) < 1, `${where} ${aspect.toFixed(2)}: ${q.x.toFixed(2)} ${q.y.toFixed(2)}`)
    assert.ok((corners[1].x - corners[0].x) / 2 > (aspect < 1 ? 0.5 : 0.18), `${where} is small at ${aspect.toFixed(2)}`)
    if (where === 'races' && aspect < 1) assert.ok(corners[0].y > 0.08 && corners[2].y < 0.84, `between the bar and the list of horses: ${corners[0].y.toFixed(2)} ${corners[2].y.toFixed(2)}`)
  }
})

test('the lanterns carry project names only, hang above any head at the foot of the steps, and keep off the statue', () => {
  for (const q of LANTERNS) {
    assert.equal(q.name, projects.find((p) => p.id === q.id)!.name)
    assert.ok(Math.abs(q.step - rise(q.z)) < 0.01, 'the step height there')
    assert.ok(q.y - 0.6 - rise(q.z) > 1.8 && q.z > 10, q.name)
  }
  assert.equal(new Set(LANTERNS.map((q) => q.id)).size, LANTERNS.length)
})
