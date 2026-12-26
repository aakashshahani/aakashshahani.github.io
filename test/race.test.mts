import assert from 'node:assert/strict'
import test from 'node:test'
import { Car, none, TICK, type Keys } from '../src/station/race/car.ts'
import { dice } from '../src/station/race/dice.ts'
import { clockText, Game, LAPS, OTHERS } from '../src/station/race/game.ts'
import { best, keep, pack, shade, unpack } from '../src/station/race/ghost.ts'
import { Pilot } from '../src/station/race/pilot.ts'
import { A, find, K, LINE, LONG, N, put, spot, TUNNEL, UP, W, wrap, X, Z } from '../src/station/race/track.ts'

const turn = (d: number) => Math.atan2(Math.sin(d), Math.cos(d))
/** Somebody at the keys: looks every so often, misjudges it by so much, and only knows left, right and straight on. */
function somebody(g: Game, look: number, err: number, brakes: boolean) {
  const r = dice(3); let k: Keys = none(), next = 0
  return () => {
    const c = g.me; if (g.time < next && g.phase === 'run') return k
    next = g.time + look
    const j = wrap(c.at.i + Math.round(6 + c.v * 0.5)), off = turn(A[j] - c.a + (r() - 0.5) * 2 * err) - c.at.d * 0.022, sharp = Math.abs(K[wrap(c.at.i + Math.round(c.v * 0.7))]), slow = brakes && sharp > 0.018 && c.v > 36
    return (k = { gas: slow ? 0 : 1, brake: slow ? 1 : 0, steer: Math.abs(off) < 0.08 ? 0 : Math.sign(off), hand: false })
  }
}
const drive = (g: Game, keys: () => Keys, most = 300) => { g.start(); while (g.phase !== 'done' && g.clock < most) { g.tick(keys()); for (const c of g.cars) assert.ok(Number.isFinite(c.x + c.z + c.v + c.a) && Math.abs(c.at.d) <= c.at.w + 0.01) } }

test('the circuit is a closed loop of two to three kilometres that a car can follow', () => {
  assert.ok(LONG > 2000 && LONG < 3000, String(LONG))
  let round = 0
  for (let i = 0; i < N; i++) {
    const q = wrap(i + 1); round += turn(A[q] - A[i])
    assert.ok(Math.hypot(X[q] - X[i], Z[q] - Z[i]) < 1.1)
    assert.ok(Math.abs(K[i]) < 1 / 30 && Math.abs(UP[i]) < 0.05 && W[i] >= 7.5)
    assert.ok(Math.abs(K[i]) * (W[i] + 1.2) < 0.6, 'the inside of a bend does not fold over')
  }
  assert.ok(Math.abs(round - Math.PI * 2) < 0.01)
  assert.ok(TUNNEL[0] < TUNNEL[1] && TUNNEL[1] - TUNNEL[0] > 120)
})
test('no part of the road runs into another', () => {
  for (let i = 0; i < N; i += 5) for (let j = i + 60; j < Math.min(N, i + N - 60); j += 5) assert.ok(Math.hypot(X[i] - X[j], Z[i] - Z[j]) > W[i] + W[j] + 3)
})
test('a place on the road is found again', () => {
  const o = spot()
  for (const [s, d] of [[0.2, 0], [310.7, 6], [480.4, -7.5], [1250, 3], [N - 0.4, -2]]) { const p = put(s, d); find(p.x, p.z, wrap(Math.round(s)), o); assert.ok(Math.abs(o.d - d) < 0.06, `${s} ${o.d} ${d}`); assert.ok(Math.min(Math.abs(o.s - s), N - Math.abs(o.s - s)) < 0.4) }
})
test('the handbrake turns the back out, the other lock brings it back, and nobody spins', () => {
  const c = new Car(), s = wrap(LINE + 40), p = put(s, 0); c.place(s, p.x, p.z, p.y, p.a); c.v = 36; let most = 0
  for (let i = 0; i < 90; i++) { c.step({ gas: 1, brake: 0, steer: 1, hand: true }, N); most = Math.max(most, Math.abs(c.drift)) }
  assert.ok(most > 0.35, String(most))
  for (let i = 0; i < 150; i++) c.step({ gas: 1, brake: 0, steer: -1, hand: false }, N)
  assert.ok(Math.abs(c.drift) < 0.3, String(c.drift))
  // held at full lock with the handbrake on, all round the lap
  const w = new Car(); w.place(s, p.x, p.z, p.y, p.a); for (let i = 0; i < 6000; i++) { w.step({ gas: 1, brake: 0, steer: 1, hand: i % 240 < 120 }, N); assert.ok(Math.abs(w.drift) < 1.25, String(w.drift)) }
})
test('a wall costs speed and stops nobody', () => {
  const c = new Car(), s = wrap(LINE + 60), p = put(s, 0); c.place(s, p.x, p.z, p.y, p.a + 0.35); c.v = 45; let hits = 0; c.onHit = () => hits++
  for (let i = 0; i < 240; i++) c.step({ gas: 1, brake: 0, steer: 0, hand: false }, N)
  assert.ok(hits >= 1 && c.v > 12 && c.v < 45, `${hits} ${c.v}`)
})
test('hands off the wheel it still comes round, slowly', () => {
  const c = new Car(), p = put(LINE, 0); c.place(LINE, p.x, p.z, p.y, p.a); let t = 0
  while (c.run < N && t < 200) { c.step({ gas: 1, brake: 0, steer: 0, hand: false }, N); t += TICK }
  assert.ok(t > 66 && t < 120, String(t))
})
test('somebody new to it finishes; somebody good is much faster and slides', () => {
  const a = new Game(7); a.movers.length = 0; drive(a, somebody(a, 0.33, 0.22, false)); assert.equal(a.phase, 'done')
  const b = new Game(7); b.movers.length = 0; drive(b, somebody(b, 0.12, 0.04, true)); assert.equal(b.phase, 'done')
  assert.ok(b.time < a.time - 3 && b.best > 40, `${a.time} ${b.time} ${b.best}`)
  assert.equal(b.laps.length, LAPS); assert.ok(Math.abs(b.laps.reduce((x, y) => x + y, 0) - b.time) < 0.02)
  assert.ok(b.place <= a.place && b.place >= 1 && a.place <= OTHERS + 1)
})
test('the others get round without the visitor, each in their own time, and none is stuck', () => {
  const g = new Game(3); g.start(); for (let i = 0; i < 130 * 120; i++) g.tick(none())
  for (let i = 1; i <= OTHERS; i++) assert.ok(g.gone(i) > LONG * 1.6, `${i} ${g.gone(i)}`)
})
test('the same keys give the same race', () => {
  const run = () => { const g = new Game(5); g.start(); const r = dice(9); let k = none(); for (let i = 0; i < 6000; i++) { if (i % 30 === 0) k = { gas: 1, brake: 0, steer: Math.round(r() * 2 - 1), hand: r() < 0.1 }; g.tick(k) } return [g.score, ...g.cars.flatMap((c) => [c.x, c.z, c.a, c.v]), ...g.movers.flatMap((m) => [m.x, m.z])] }
  assert.deepEqual(run(), run())
})
test('traffic keeps its distance and stays on the road', () => {
  const g = new Game(11); g.start(); for (let i = 0; i < 9000; i++) g.tick(none())
  for (const m of g.movers) assert.ok(Math.abs(m.d) < W[wrap(Math.floor(m.s))] && m.v > 3, `${m.kind} ${m.d} ${m.v}`)
})
test('one of the others keeps to the road without help from the walls', () => {
  const c = new Car(), p = put(LINE, 0), d = new Pilot({ nerve: 0.9, slip: 0, show: 0, side: 0 }, () => 1); c.place(LINE, p.x, p.z, p.y, p.a); let hits = 0; c.onHit = () => hits++
  for (let i = 0; i < 75 * 120 && c.run < N; i++) c.step(d.step(c, TICK, []), N)
  assert.ok(c.run >= N && hits < 3, `${c.run} ${hits}`)
})
test('the best run is kept, and only a faster one takes its place', () => {
  const m = new Map<string, string>(), shelf = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) }
  const at: number[] = []; for (let i = 0; i < 700; i++) at.push(X[wrap(i * 4)], Z[wrap(i * 4)], A[wrap(i * 4)])
  const back = unpack(pack(at)); for (let i = 0; i < at.length; i++) assert.ok(Math.abs(back[i] - at[i]) < 0.03)
  assert.equal(best(1, shelf), null); assert.ok(keep(70, at, 1, shelf)); assert.ok(!keep(71, at, 1, shelf)); assert.ok(keep(69, at, 1, shelf)); assert.equal(best(1, shelf)!.time, 69); assert.equal(best(2, shelf), null)
  const o = { x: 0, z: 0, a: 0 }; shade(best(1, shelf)!, 10.05, o); assert.ok(Math.hypot(o.x - (X[wrap(400)] + X[wrap(404)]) / 2, o.z - (Z[wrap(400)] + Z[wrap(404)]) / 2) < 0.1); assert.equal(shade(best(1, shelf)!, 99, o), null)
  m.set([...m.keys()][0], 'nonsense'); assert.equal(best(1, shelf), null)
})
test('times read as people write them', () => { assert.equal(clockText(65.049), '1:05.05'); assert.equal(clockText(9.5), '0:09.50') })
