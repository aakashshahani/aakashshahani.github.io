import test from 'node:test'
import assert from 'node:assert/strict'
import { Follow } from '../src/station/follow.ts'

const off = (a: number, b: number) => Math.abs(Math.atan2(Math.sin(b - a), Math.cos(b - a)))
/** He turns to `way` and walks for `walk` seconds, then stands until `all` seconds have gone by. */
function run(way: number, walk: number, all: number, more: { fps?: number; posed?: boolean; staged?: boolean; drag?: number } = {}) {
  const f = new Follow(), dt = 1 / (more.fps ?? 60)
  let view = 0, heading = 0, speed = 0, settled = 9, most = 0, path = 0
  for (let t = 0; t < all; t += dt) {
    const on = t < walk
    heading += Math.atan2(Math.sin(way - heading), Math.cos(way - heading)) * (on ? 1 - Math.exp(-dt * 9) : 0)
    speed += ((on ? 1.5 : 0) - speed) * (1 - Math.exp(-dt * 8))
    settled += dt
    if (more.drag !== undefined && t >= more.drag && t < more.drag + dt) { view += 1; settled = 0 }
    const by = f.step(dt, { view, heading, speed, settled, led: on, posed: !!more.posed, staged: !!more.staged })
    view += by; path += Math.abs(by); most = Math.max(most, Math.abs(by) / dt)
  }
  return { left: off(view, heading), most, path }
}

test('the camera comes round behind him whichever way he walks', () => {
  for (const fps of [20, 30, 60, 144]) for (const way of [0, 0.4, -0.4, Math.PI / 2, -Math.PI / 2, 2.4, -2.4, Math.PI, -3.1]) {
    const q = run(way, 3, 3, { fps })
    assert.ok(q.left < 0.12, `way ${way} at ${fps}: ${q.left.toFixed(2)} left`)
    assert.ok(q.most < 3.3 && q.path < Math.PI + 0.3, `way ${way} at ${fps}: too fast or back and forth`)
  }
})
test('after a short step it still finishes the turn', () => {
  for (const way of [Math.PI / 2, -Math.PI / 2, Math.PI]) assert.ok(run(way, 0.5, 4).left < 0.08, `way ${way}`)
})
test('turned by hand while he stands, it stays there', () => {
  assert.ok(run(0, 0.5, 8, { drag: 4 }).left > 0.95)
})
test('it does not move for a picture, and stops with him when nobody has the keys', () => {
  assert.equal(run(Math.PI, 2, 4, { posed: true }).path, 0)
  assert.ok(run(Math.PI / 2, 0.3, 5, { staged: true }).left > 0.1)
})
