import test from 'node:test'
import assert from 'node:assert/strict'
import { Bits, blow, Dents, DENTS, FORMS, Jolt, Loose, Spring, touch, type Shove, type Touch } from '../src/station/city/impact.ts'
import { read } from './kit.mts'
import { Heli } from '../src/station/city/heli.ts'
import { Drive, type Blow, type Other, type Town } from '../src/station/city/drive.ts'

const near = (a: number, b: number, by: number, say = '') => assert.ok(Math.abs(a - b) <= by, `${say}: ${a}, not ${b}`)
const T = (): Touch => ({ deep: 0, nx: 0, nz: 0, x: 0, z: 0 }), S = (): Shove => ({ vx: 0, vz: 0, spin: 0, hard: 0 })
let seed = 7
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647

test('two cars touch where they overlap, and are pushed apart', () => {
  const a = { x: 0, z: 0, ax: 1, az: 0, h: 2.35, w: 0.85 }, t = T()
  assert.equal(touch(a, { x: 0, z: 1.75, ax: 1, az: 0, h: 2.35, w: 0.85 }, t), false, 'side by side with room between them')
  assert.ok(touch(a, { x: 4.5, z: 0.2, ax: 1, az: 0, h: 2.35, w: 0.85 }, t)); near(t.deep, 0.2, 1e-6, 'how deep'); near(t.nx, -1, 1e-6, 'pushed back'); near(t.x, 2.25, 0.01, 'at the bumper')
  assert.ok(touch(a, { x: 1, z: 1.6, ax: Math.SQRT1_2, az: Math.SQRT1_2, h: 6, w: 1.25 }, t)); assert.ok(t.deep > 0)
})

test('a blow takes the speed into the wall, gives back less than it took, and turns a car hit off its middle', () => {
  const o = S()
  blow(2.35, 0, -1, 0, 10, 0, 1, o); near(o.hard, 10, 1e-9); near(o.spin, 0, 1e-9, 'straight on'); assert.ok(10 + o.vx < 0 && 10 + o.vx > -3, 'it bounces a little')
  blow(2.35, 0, -1, 0, -3, 0, 1, o); assert.equal(o.vx, 0, 'already on its way out')
  // the right front corner against a wall on the right, which is +z: the nose must turn left, towards -z
  blow(2.35, 0.85, 0, -1, 9, 4, 1, o); assert.ok(o.spin > 0.3, 'it turns along the wall'); assert.ok(9 + o.vx > 7, 'and keeps most of its way')
  for (let i = 0; i < 4000; i++) {
    const a = rnd() * 6.283, b = rnd() * 6.283, v = rnd() * 19, vx = Math.cos(b) * v, vz = Math.sin(b) * v
    blow((rnd() - 0.5) * 4.7, (rnd() - 0.5) * 1.7, Math.cos(a), Math.sin(a), vx, vz, rnd(), o)
    assert.ok(Math.hypot(vx + o.vx, vz + o.vz) <= v + 1e-6, 'nothing leaves faster than it came')
  }
})

test('springs come to rest at any frame rate', () => {
  for (const h of [1 / 240, 1 / 60, 0.016]) { const s = new Spring(95, 7.5, 0.11); s.kick(-1.8); let most = 0; for (let t = 0; t < 3; t += h) { s.step(h); most = Math.max(most, Math.abs(s.x)) } assert.ok(most > 0.03 && most <= 0.11 && Math.abs(s.x) < 0.001) }
})

test('dents add up in one place, spread to a fixed number, and can be mended', () => {
  const d = new Dents(); d.add(2.3, 0.6, 0.5, -1, 0, 0, 0.1, 0.5); d.add(2.3, 0.6, 0.6, -1, 0, 0, 0.1, 0.5); near(d.at[3], 0.1414, 0.001, 'one, deeper')
  for (let i = 0; i < 40; i++) d.add(-2 + i * 0.1, 0.6, i % 2 ? 0.85 : -0.85, 0, 0, 1, 0.5, 3)
  for (let i = 0; i < DENTS; i++) { assert.ok(d.at[i * 4 + 3] < 0.361 && d.dir[i * 4 + 3] < 1.151) }
  d.mend(); assert.ok(!d.sum && d.at.every((v) => v === 0))
})

test('bits fly, bounce, lie still on the ground and are gone in the end; there are never more than the pool holds', () => {
  const b = new Bits(50, [{ fall: 9.8, drag: 0.2, back: 0.35, grip: 0.6 }, { fall: -0.3, drag: 1.5, back: 0, grip: 1 }])
  for (let i = 0; i < 500; i++) b.put(i % 2, 0, 1, 0, rnd() * 4, rnd() * 4, rnd() * 4, 5, 0.05, rnd)
  assert.equal(b.used, 50)
  for (let t = 0; t < 4; t += 1 / 60) b.step(1 / 60, () => 0)
  for (let i = 0; i < 50; i++) if (b.q[i * 4 + 3] === 0) { assert.ok(b.p[i * 3 + 1] >= 0 && b.p[i * 3 + 1] < 0.03); assert.equal(b.r[i * 5 + 4], 0) }
  for (let t = 0; t < 2; t += 1 / 60) b.step(1 / 60, () => 0)
  assert.equal(b.live, 0); assert.equal(b.used, 0)
})

test('loose things stand by themselves, fly when hit, come to rest on the ground and can be put back', () => {
  for (let f = 0; f < FORMS.length; f++) for (const fps of [20, 60, 144]) for (const v of [2, 7, 16]) {
    const q = new Loose(f, 0, 3, 0, 0.7), y = q.y; q.step(1 / fps, () => 3, () => false); assert.equal(q.y, y, 'untouched, it does not move')
    q.kick(v, v * 0.25, v * 0.2, -0.15); let t = 0, top = 0
    for (; t < 12 && q.awake; t += 1 / fps) { q.step(1 / fps, () => 3, () => false); top = Math.max(top, q.y); assert.ok(Number.isFinite(q.x + q.y + q.z + q.a + q.d), 'a number') }
    assert.ok(t < 9, `form ${f} at ${v} m/s, ${fps} pictures a second is still moving after ${t.toFixed(1)} s`)
    assert.ok(q.y > 3 && q.y < 3.7, `form ${f} rests at ${q.y}`); assert.ok(q.x > 0.2 && q.x < 40, `form ${f} went ${q.x}`); assert.ok(top < 3 + 6, `form ${f} flew ${top} high`)
    q.back(); assert.deepEqual([q.x, q.y, q.z, q.awake], [0, y, 0, false])
  }
})
test('loose things do not go through walls', () => {
  const q = new Loose(3, 0, 0, 0, 0); q.kick(14, 2, 0, 0); for (let t = 0; t < 6; t += 1 / 60) q.step(1 / 60, () => 0, (x) => x > 2); assert.ok(q.x <= 2)
})

test('a car that was hit is pushed, stands a while, and finds its lane again', () => {
  const j = new Jolt(), s = blow(2.3, 0.4, -1, 0, 12, 0, 0.5, S()); j.hit(s, 1, 0, 1.4); let far = 0, t = 0
  for (; t < 40; t += 1 / 30) { if (j.step(1 / 30, t > 4 ? 8 : 0)) break; far = Math.max(far, Math.hypot(j.x, j.z)); if (t < 2.5) assert.ok(j.hold > 0) }
  assert.ok(far > 0.4 && far <= 1.5, `pushed ${far}`); assert.ok(t < 15, `back in its lane after ${t}`)
})

// ---- the taxi itself, on a made-up road: 9 m wide along x, a wall on its right (+z), a kerb on its left, closed at x = 80
const town = (wall = true): Town => ({ road: (x, z) => z > -4.5 && z < 4.5 && x < 80 && x > -400, level: () => 0, fell: () => 0, lens: (a, b) => [a, b, 9], tall: (x, z) => (wall && (z > 4.5 || x > 80) ? 9 : 0) })
function drive(keys: string[], secs: number, set: (d: Drive) => void, o: { others?: Other[]; thin?: { x: number; z: number }[]; fps?: number; each?: (d: Drive, t: number) => void; keep?: string[] } = {}) {
  const d = new Drive(town()); Object.assign(d, { x: 0, z: 0, y: 0, a: 0 }); d.take(); set(d); const blows: Blow[] = [], dt = 1 / (o.fps ?? 60), k = new Set(keys)
  d.onBlow = (b) => blows.push({ ...b, shove: { ...b.shove } })
  for (let t = 0; t < secs; t += dt) { d.step(dt, k, o.others ?? [], o.thin ?? []); o.each?.(d, t); assert.ok(Number.isFinite(d.x + d.z + d.a + d.vx + d.vz + d.pitch + d.roll)) }
  return { d, blows }
}
test('straight into a wall: one hard blow, the nose dips, and it stands clear of the wall', () => {
  for (const fps of [20, 60, 144]) {
    let dip = 0; const { d, blows } = drive([], 6, (d) => { d.x = 70; d.vx = 16 }, { fps, each: (d) => { dip = Math.min(dip, d.pitch) } })
    assert.equal(blows[0].what, 'wall'); assert.ok(blows[0].hard > 10); near(blows[0].nx, -1, 0.2, 'pushed back'); assert.ok(blows.length <= 2, `${blows.length} blows`)
    assert.ok(dip < -0.04, `dives ${dip}`); assert.ok(d.x < 78 && Math.abs(d.speed) < 1); assert.ok(Math.abs(d.pitch) < 0.01, 'and settles')
  }
})
test('along a wall at an angle it is turned, not stopped, and scrapes', () => {
  let rub = 0; const { d, blows } = drive(['w'], 1.6, (d) => { d.a = -0.32; d.z = 1; d.vx = 13 * Math.cos(0.32); d.vz = 13 * Math.sin(0.32) }, { each: (d) => { if (d.rub.v) rub++ } })
  assert.ok(blows.length >= 1 && blows.every((b) => b.what === 'wall')); assert.ok(d.speed > 6, `still going ${d.speed}`); assert.ok(d.a > -0.2, `turned to ${d.a}`); assert.ok(rub > 0, 'sparks')
})
test('into a standing car: that one is pushed on, the taxi loses speed', () => {
  const him: Other = { x: 30, z: 0, long: 4.75, v: 0, ax: 1, az: 0, kind: 'taxi' }, { d, blows } = drive([], 3, (d) => { d.x = 15; d.vx = 11 }, { others: [him] })
  assert.equal(blows[0].what, 'car'); assert.ok(blows[0].shove.vx > 3, `pushed ${blows[0].shove.vx}`); assert.ok(d.x + 2.35 <= 30 - 2.375 + 0.05, 'not inside it')
  const bus: Other = { x: 30, z: 0, long: 12.1, v: 0, ax: 1, az: 0, kind: 'bus' }, big = drive([], 1.6, (d) => { d.x = 11; d.vx = 11 }, { others: [bus] }); assert.ok(big.blows[0].shove.vx < blows[0].shove.vx / 2, 'a bus hardly moves')
})
test('nobody on foot is ever touched, however he drives', () => {
  for (const v of [4, 9, 14, 19]) for (const z of [-1, -0.4, 0, 0.7, 1]) {
    const him = { x: 32, z }; const { blows } = drive(['w'], 5, (d) => { d.vx = v }, { thin: [him], each: (d) => { const c = Math.cos(d.a), s = Math.sin(d.a), u = him.x - d.x, w = him.z - d.z; assert.ok(Math.abs(c * u - s * w) > 2.3 || Math.abs(s * u + c * w) > 0.86, `${v} m/s: he is in the car`) } })
    assert.equal(blows.length, 0, 'and it is no crash')
  }
})
test('ordinary driving makes no blows, no shake and no rocking', () => {
  const { d, blows } = drive(['w'], 4, () => {}); assert.equal(blows.length, 0); assert.equal(d.knock, 0); assert.ok(d.speed > 12); assert.ok(Math.abs(d.pitch) < 0.014 && d.roll === 0)
})
test('it always gets free again', () => {
  const { d } = drive(['w'], 3, (d) => { d.x = 60; d.vx = 16 }), x = d.x; const k = new Set(['s']); for (let t = 0; t < 4; t += 1 / 60) d.step(1 / 60, k, [], []); assert.ok(d.x < x - 4, `backs off: ${x} to ${d.x}`)
})

test('no note in a shader hides the code that follows it on the same line', () => {
  for (const f of ['street', 'crash', 'heli', 'tyres', 'pads', 'drive']) for (const m of read(`src/station/city/${f}.ts`).matchAll(/`[^`]*`/g)) for (const line of m[0].split('\n')) { const i = line.indexOf('//'); if (i >= 0 && /gl_|void main/.test(m[0])) assert.ok(!/gl_|\bvec[234]\s*\(|}\s*`?$/.test(line.slice(i)), `${f}.ts: ${line.slice(i, i + 80)}`) }
})
test('at the open end of a square he brakes by himself; at a wall he does not', () => {
  const run = (wall: boolean) => { const d = new Drive({ ...town(), tall: (x) => (wall && x > 80 ? 9 : 0) }), hits: number[] = []; Object.assign(d, { x: 40, z: 0, y: 0, a: 0, vx: 15 }); d.take(); d.onBlow = (b) => hits.push(b.hard); for (let t = 0; t < 5; t += 1 / 60) d.step(1 / 60, new Set(['w']), [], []); return { d, hits } }
  const open = run(false); assert.ok(!open.hits.length, `stopped against nothing at ${open.hits}`); assert.ok(open.d.x < 78 && open.d.x > 70); assert.ok(run(true).hits[0] > 10)
})

const sky_ = (top: (x: number, z: number) => number) => { const h = new Heli({ top, level: () => 4 }), seen: { what: string; hard: number }[] = []; h.take(); h.onBlow = (what, _x, _y, _z, _a, _b, hard) => seen.push({ what, hard }); return { h, seen } }
test('the helicopter: a tower throws it back, a hard landing bounces once, the sea splashes', () => {
  const wall = sky_((x) => (x > 100 ? 90 : 4)); Object.assign(wall.h, { x: 40, z: 0, y: 50, a: 0, vx: 30 })
  let most = 0; for (let i = 0; i < 240; i++) { wall.h.step(1 / 60, new Set(['w'])); most = Math.max(most, wall.h.x) }
  assert.ok(wall.seen.length && wall.seen[0].what === 'blade' && wall.seen[0].hard > 15); assert.ok(most + 5 < 101.5, `blades in the wall at ${most}`)
  const down = sky_(() => 4); Object.assign(down.h, { x: 0, z: 0, y: 30, vy: -11 }); for (let i = 0; i < 400; i++) down.h.step(1 / 60, new Set(['shift']))
  assert.deepEqual(down.seen.map((s) => s.what), ['land']); assert.ok(Math.abs(down.h.y - 4) < 0.05)
  const sea = new Heli({ top: () => 0, level: () => 0 }), wet: string[] = []; sea.take(); sea.onBlow = (w) => wet.push(w); Object.assign(sea, { x: -150, z: 235, y: 20, vy: -10 }); for (let i = 0; i < 300; i++) sea.step(1 / 60, new Set(['shift'])); assert.deepEqual(wet, ['sea'])
})
test('the helicopter: standing beside a wall does not grind on, and down past a ledge it slides clear', () => {
  const { h, seen } = sky_((x) => (x > 10 ? 12 : 4)); Object.assign(h, { x: 6, z: 0, y: 30, vy: 0, a: 0 }); let top = 0
  for (let i = 0; i < 900; i++) { h.step(1 / 60, new Set(['shift'])); if (h.y < 9 && h.x + 5.0 > 10.6) top++ }
  assert.ok(seen.filter((s) => s.what === 'blade').length <= 2, `${seen.length} knocks`); assert.equal(top, 0); assert.ok(h.y < 4.1, `hangs at ${h.y}`)
  h.home(); assert.ok(h.driven); assert.equal(h.x, 55); h.leave(); assert.ok(!h.driven)
})
test('the helicopter: flying with care gives no blow at all', () => {
  const { h, seen } = sky_(() => 4); Object.assign(h, { x: 0, z: 0, y: 4 }); const go = (n: number, ...k: string[]) => { for (let i = 0; i < n; i++) h.step(1 / 60, new Set(k)) }
  go(200, 'hand'); go(200, 'w'); go(100, 'w', 'a'); go(200); for (let i = 0; i < 1500; i++) h.step(1 / 60, new Set(i % 60 < 22 ? ['shift'] : [])); assert.deepEqual(seen, []); assert.ok(h.y < 4.1, `still ${h.y} up`)
})
test('he brakes for passers-by, not for people on a bridge, and nobody ends up in the car', () => {
  const run = (y: number) => { const d = new Drive(town()), hits: number[] = []; Object.assign(d, { x: 0, z: 0, y: 0, a: 0, vx: 13 }); d.take(); d.onBlow = (b) => hits.push(b.hard); d.crowd = [{ x: 24, z: 0.2, y }]; for (let t = 0; t < 4; t += 1 / 60) d.step(1 / 60, new Set(['w']), [], []); return d }
  assert.ok(run(0).x < 21.6); assert.ok(run(7).x > 30)
  const d = new Drive(town()); d.x = d.z = 0; for (let i = 0; i < 300; i++) { d.a = i; const o = { x: Math.sin(i * 7) * 3, z: Math.cos(i * 11) * 3 }; d.beside(o, () => i % 3 > 0); const c = Math.cos(d.a), s = Math.sin(d.a); assert.ok(Math.abs(c * o.x - s * o.z) > 2.59 || Math.abs(s * o.x + c * o.z) > 1.1) }
})
