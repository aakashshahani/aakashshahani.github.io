import assert from 'node:assert/strict'
import test from 'node:test'
import { Car, none, TICK, TOP, type Keys } from '../src/station/race/car.ts'
import { dice } from '../src/station/race/dice.ts'
import { isDare, read, send } from '../src/station/race/dare.ts'
import { letter, revive, shade } from '../src/station/race/ghost.ts'
import { Game, LAPS, OTHERS } from '../src/station/race/game.ts'
import { Pilot } from '../src/station/race/pilot.ts'
import { Again, Takes } from '../src/station/race/take.ts'
import { A, inTunnel, K, LINE, LONG, N, put, RAMPS, rise, W, wrap } from '../src/station/race/track.ts'
import { thin } from '../src/station/race/thin.ts'
import { water, WEAR } from '../src/station/race/wear.ts'

const BENDS = (() => { const o: { from: number; n: number }[] = [], on = (i: number) => Math.abs(K[wrap(i)]) > 0.011; for (let i = 0; i < N; i++) if (on(i) && !on(i - 1)) { let n = 1; while (on(i + n)) n++; if (n > 25) o.push({ from: i, n }) } return o })()
const DOT = LONG / N, turn = (d: number) => Math.atan2(Math.sin(d), Math.cos(d)), flat: Keys = { gas: 1, brake: 0, steer: 0, hand: false }
const at = (c: Car, s: number, d: number, v: number) => { const p = put(s, d); c.place(s, p.x, p.z, p.y, p.a); c.v = v }
/** Somebody at the keys (see race.test.mts), who can also brake, go round what is in the way, and open the bottle on a straight. */
function somebody(g: Game, look: number, err: number, knows: boolean, seed: number) {
  const r = dice(seed); let k = none(), next = 0
  return () => {
    const c = g.me; if (g.time < next && g.phase === 'run') return k; next = g.time + look
    let d = c.at.d; if (knows) for (const m of [...g.movers, ...g.cars.slice(1).map((q) => ({ s: q.at.s, d: q.at.d, v: q.v }))]) { let q = m.s - c.at.s; if (q < 0) q += N; if (q > 1 && q < 8 + (c.v - m.v) * 1.6 && Math.abs(m.d - c.at.d) < 2.6) d += (m.d >= c.at.d ? 1 : -1) * 5 }
    const off = turn(A[wrap(c.at.i + Math.round(6 + c.v * 0.5))] - c.a + (r() - 0.5) * 2 * err) - d * 0.022, sharp = Math.abs(K[wrap(c.at.i + Math.round(c.v * 0.7))]), slow = knows && sharp > 0.018 && c.v > 36; let far = 0; for (let q = 0; q < 90; q += 6) far = Math.max(far, Math.abs(K[wrap(c.at.i + q)]))
    return (k = { gas: slow ? 0 : 1, brake: slow ? 1 : 0, steer: Math.abs(off) < 0.08 ? 0 : Math.sign(off), hand: knows && sharp > 0.02 && Math.abs(off) > 0.2 && c.v > 22 && Math.abs(c.drift) < 0.25, nitro: knows && far < 0.012 && (k.nitro ? c.bottle > 0.02 : c.bottle > 0.5) })
  }
}
const race = (seed: number, look: number, err: number, knows: boolean, each?: (g: Game) => void) => { const g = new Game(seed), k = somebody(g, look, err, knows, seed); g.start(); while (g.phase !== 'done' && g.clock < 300) { g.tick(k()); each?.(g) } return g }

test('the bottle makes the car faster, runs empty, and does not open again on a drop', () => {
  const a = new Car(), b = new Car(); at(a, LINE + 30, 0, 50); at(b, LINE + 30, 0, 50); b.bottle = 1; let open = 0
  for (let i = 0; i < 600; i++) { a.step(flat, N); b.step({ ...flat, nitro: true }, N); if (b.boost > 0.5) open += TICK; if (i === 240) assert.ok(b.v > a.v + 4, `${a.v} ${b.v}`) }
  assert.ok(open > 2 && open < 4 && b.bottle === 0, `${open} ${b.bottle}`)
  b.bottle = 0.05; b.step({ ...flat, nitro: true }, N); assert.equal(b.bottle, 0.05); assert.ok(b.v < TOP + 14)
})
test('the bottle fills with drifting, and nothing else in an empty street does it', () => {
  const g = new Game(7); g.movers.length = 0; g.start(); while (g.phase !== 'run') g.tick(flat)
  g.me.bottle = 0; for (let i = 1; i <= OTHERS; i++) at(g.cars[i], wrap(LINE + 1200 + i * 20), 0, 0)
  at(g.me, LINE + 40, 0, 36); g.place = 1; const before = g.me.bottle; for (let i = 0; i < 100; i++) g.tick(flat); assert.ok(g.me.bottle - before < 0.09, String(g.me.bottle))
  g.me.bottle = 0; for (let i = 0; i < 150; i++) g.tick({ gas: 1, brake: 0, steer: 1, hand: true }); assert.ok(g.best > 10 && g.me.bottle > 0.03, `${g.best} ${g.me.bottle}`)
})
test('a ramp throws the car, and it comes down on the road, going the way the road goes', () => {
  for (const r of RAMPS) for (const v of [24, 40, 58, 70]) {
    const c = new Car(); at(c, r.s - 40, r.d, v); c.boost = v > 64 ? 1 : 0; let secs = 0, top = 0; c.onLand = (t) => { secs = t }
    for (let i = 0; i < 480 && !secs; i++) { c.step(flat, N); top = Math.max(top, c.high); assert.ok(Math.abs(c.at.d) <= c.at.w && Number.isFinite(c.y + c.high)) }
    assert.ok(secs > 0.2 && secs < 2.2 && top > r.high * 0.9 && c.high < 0.3, `${v} ${secs} ${top} ${c.high}`)
    assert.ok(Math.abs(turn(c.way - c.at.a)) < 0.35 && c.v > v * 0.7, `${turn(c.way - c.at.a)} ${c.v}`)
  }
  assert.equal(rise(RAMPS[0].s - 5, RAMPS[0].d), 0); assert.equal(rise(RAMPS[0].s + 5, -RAMPS[0].d), 0)
})
test('a ramp leaves room to pass beside it, and is a wall from its side', () => {
  for (const r of RAMPS) { for (let j = 0; j < r.long; j++) { const w = W[wrap(r.s + j)]; assert.ok(Math.abs(r.d) + r.wide < w + 0.3 && w + Math.abs(r.d) - r.wide > 7) } assert.ok(!inTunnel(r.s, 30)) }
  const r = RAMPS[0], c = new Car(); at(c, r.s + 8, r.d - Math.sign(r.d) * (r.wide + 1.5), 30); c.way = c.a = c.at.a + Math.sign(r.d) * 0.3; for (let i = 0; i < 60; i++) c.step(flat, N); assert.ok(c.high < 0.5 && c.v > 10)
})
test('over a taxi there is room, over a bus there is not', () => {
  for (const [kind, hits] of [['taxi', false], ['bus', true]] as const) {
    const g = new Game(7); g.start(); while (g.phase !== 'run') g.tick(none()); const m = g.movers.find((q) => q.kind === kind)!; g.movers = [m]; g.cars.length = 1; g.pilots.length = 0
    at(g.me, 400, 0, 40); g.me.high = 1.9; g.me.vy = 3; g.me.aloft = 0.1; m.s = 408; m.d = m.lane = 0; m.v = 15; g.news.length = 0; for (let i = 0; i < 40; i++) g.tick(flat)
    assert.equal(g.news.some((n) => n.what === 'hit' && n.who === 'mover'), hits, kind)
  }
})
test('traffic shows where it is going before it goes, and goes round the ramps', () => {
  const g = new Game(23); g.start(); let turns = 0, sure = 0; const since = g.movers.map(() => 0), lane = g.movers.map((m) => m.lane)
  for (let i = 0; i < 140 * 120; i++) { g.tick(none()); g.movers.forEach((m, j) => { if (m.lane !== lane[j]) { turns++; if (since[j] > 1) sure++; lane[j] = m.lane } since[j] = m.blink ? since[j] + TICK : 0
    for (const r of RAMPS) { const u = (m.s - r.s) * DOT; if (u > 0 && u < r.long) assert.ok(Math.abs(m.d - r.d) > r.wide || m.hurt > 0 , `${m.kind} on a ramp at ${m.d}`) } }) }
  assert.ok(turns > 20 && sure === turns, `${turns} ${sure}`)
})
test('whoever defends moves over once, and does not stay in the way', () => {
  const p = new Pilot({ nerve: 1, slip: 0, show: 0, side: 1, guard: 1 }, () => 1), c = new Car(); let s = LINE; for (; Math.abs(K[wrap(s)]) > 0.002 || Math.abs(K[wrap(s + 60)]) > 0.004; s = wrap(s + 1)); at(c, s, 0, 45)
  let over = 0; for (let i = 0; i < 900; i++) { const d = 3; p.step(c, TICK, [{ gap: -8, d, v: 46, wide: 1.75, car: true }]); if (p.shift > 1) over += TICK }
  assert.ok(over > 0.5 && over < 5.4, String(over))
})
const SEEDS = [20, 33, 46, 59, 72, 85]
test('a first visitor gets round in about a minute, with somebody in sight nearly all the way; the second try can be won', () => {
  for (const s of [7, 20, 33, 46]) { let see = 0, all = 0; const g = race(s, 0.33, 0.22, false, (q) => { if (q.phase !== 'run') return; all++; if (q.cars.some((_, i) => i && Math.abs(q.gone(i) - q.gone(0)) < 130)) see++ }); assert.equal(g.phase, 'done'); assert.ok(g.time > 50 && g.time < 85, String(g.time)); assert.ok(see / all > 0.6, `${s} ${see / all}`) }
  const later = SEEDS.map((s) => race(s, 0.22, 0.12, true)); assert.ok(later.filter((g) => g.place === 1).length >= 3, later.map((g) => g.place).join(' ')); assert.ok(later.every((g) => g.place <= 3))
})
test('two laps can be asked for, and everybody who is home has a time', () => {
  const g = new Game(33, 2), k = somebody(g, 0.12, 0.04, true, 33); g.start(); while (g.phase !== 'done' && g.clock < 300) g.tick(k()); assert.equal(g.laps.length, 2); assert.ok(Math.abs(g.home[0] - g.time) < 0.02); for (let i = 1; i <= OTHERS; i++) assert.equal(g.home[i] > 0, g.gone(i) >= 2 * LONG)
})
test('a slide can be held through every bend with the wheel simply held over', () => {
  for (const [i, n] of BENDS.map((b) => [b.from, b.n])) for (const v of [30, 40]) { const side = Math.sign(K[wrap(i + (n >> 1))]), c = new Car(); at(c, wrap(i - 6), 0, v); let hit = 0, t = 0; c.onHit = () => { hit ||= t }; for (; t < 5 && !hit; t += TICK) { c.step({ gas: 1, brake: 0, steer: side, hand: t < 0.3 }, N); if (Math.abs(t - 0.3) < 0.005) assert.ok(Math.abs(c.drift) < 0.45, `opens too far: ${c.drift}`) } assert.ok(t > 1.4 && c.slid + (hit ? 60 : 0) > 50, `${i} ${v} ${t} ${c.slid}`) }
})
test('a knock takes half of the points that are not yet safe', () => {
  const g = new Game(7); g.start(); while (g.phase !== 'run') g.tick(none()); g.movers.length = 0; g.cars.length = 1; g.pilots.length = 0; for (let i = 0; i < 200; i++) g.tick(flat); at(g.me, LINE + 60, 0, 45); g.pot = 1000; (g as unknown as { rest: number }).rest = 9; g.me.a = g.me.way = g.me.at.a + 0.5; g.news.length = 0
  for (let i = 0; i < 120 && !g.news.some((q) => q.what === 'lost'); i++) g.tick(flat); assert.ok(g.pot > 480 && g.pot < 560, String(g.pot))
})
test('a run fits into an address and comes back as a ghost that drives the same way', () => {
  const g = race(46, 0.12, 0.04, true), l = letter(g.time, 1, g.path); assert.ok(l.length < 500, String(l.length)); assert.ok(isDare(l) && !isDare('#drive')); const q = read(l)!, s = revive(q), o = { x: 0, z: 0, a: 0 }; assert.equal(q.laps, 1); assert.ok(Math.abs(s.time - g.time) < 0.006)
  let worst = 0; for (let i = 5; i < g.path.length / 3 - 8; i++) { assert.ok(shade(s, i / 10, o)); worst = Math.max(worst, Math.hypot(o.x - g.path[i * 3], o.z - g.path[i * 3 + 1])) } assert.ok(worst < 2.6, String(worst))
  for (const bad of ['#drive', '#drive=', '#drive=abc', l.slice(0, -6), `${l.slice(0, 40)}A${l.slice(41)}`, `#drive=${'A'.repeat(3000)}`, '#trade=x']) assert.ok(read(bad) === null || bad === l, bad)
  assert.equal(read(send({ time: 100, laps: 1, s: [1, 2], d: [0, 0] })), null)
})
test('the best slide is kept and can be driven again, in the same places', () => {
  let t: Takes | null = null; const seen: number[][] = [], g = race(33, 0.12, 0.04, true, (q) => { t ??= new Takes(q); t.step(q, TICK); if (seen.length < 60000) seen.push([q.me.x, q.me.z]) }); t!.end()
  const c = t!.clip!; assert.ok(c.what === 'drift' && Math.abs(c.much - g.best) < 6, `${c.what} ${c.much} ${g.best}`); assert.ok(c.n > 40 && c.n <= 360 && c.frames.length * 4 < 2e6)
  const a = new Again(c, g.movers.map((m) => m.kind)), o = { x: 0, z: 0, y: 0, a: 0 }; let slid = 0, last: { x: number; z: number } | null = null
  for (let q = 0; q < a.secs; q += 1 / 60) { a.seek(q); a.shown(0, o); assert.ok(seen.some(([x, z]) => Math.hypot(x - o.x, z - o.z) < 0.6)); if (last) assert.ok(Math.hypot(o.x - last.x, o.z - last.z) < 2); last = { x: o.x, z: o.z }; slid = Math.max(slid, Math.abs(a.cars[0].drift)); assert.ok(a.cars[0].at.s >= 0 && a.cars[0].at.s < N) }
  assert.ok(slid > 0.2); assert.equal(a.cars.length, OTHERS + 1); assert.equal(g.laps.length, LAPS)
})
test('a race with no slide still has an end to show', () => { const g = new Game(7), t = new Takes(g); g.start(); for (let i = 0; i < 1500; i++) { g.tick(flat); t.step(g, TICK) } t.clip = null; t.end(); assert.ok(t.clip!.n > 30) })
test('water lies in places, never in the tunnel, and leaves most of the road free', () => {
  let wet = 0, all = 0; for (let s = 0; s < N; s += 3) for (let d = -0.9; d < 1; d += 0.2) { const w = water(s, d * W[s]); assert.ok(w >= 0 && w <= 1); if (inTunnel(s)) assert.equal(w, 0); wet += w > 0.35 ? 1 : 0; all++ }
  assert.ok(wet / all > 0.03 && wet / all < 0.35, String(wet / all)); assert.equal(water(100, 40), 0); assert.ok(WEAR.length > N)
})
test('the plain version of a building keeps its outline and loses its small parts', () => {
  const v: number[] = [], ix: number[] = [], n = 20; for (let i = 0; i <= n; i++) for (let j = 0; j <= n; j++) v.push(i * 100, j * 100, 0, 512, 0, 0); for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const a = i * (n + 1) + j; ix.push(a, a + 1, a + n + 1, a + 1, a + n + 2, a + n + 1) }
  const p = new Uint16Array(v), o = thin(p, 6, new Uint32Array(ix), 0.01, 0.01, 4); assert.ok(o.length > 0 && o.length < ix.length / 4, String(o.length)); let lo = 1e9, hi = 0; for (const i of o) { lo = Math.min(lo, p[i * 6]); hi = Math.max(hi, p[i * 6]) } assert.ok(lo <= 200 && hi >= 1800, `${lo} ${hi}`)
})
