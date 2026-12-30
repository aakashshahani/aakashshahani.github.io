// News that travels from one to the next (src/station/city/stir.ts), and what the crowd makes of it on a town of its own
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { test } from 'node:test'
import * as THREE from 'three'
import { BODIES, shares } from '../src/station/city/cast.ts'
import { arms, parts, RISE, sudden, whole, type Sudden } from '../src/station/city/acts.ts'
import { ACROSS, answers, OVER, Regard, RULES, SPEED, Stir, stir, type Ear, type Role, type Stirs } from '../src/station/city/stir.ts'

// the crowd is written for the page, where a file is found without its ending
registerHooks({ resolve: (what, from, next) => { try { return next(what, from) } catch (e) { if (what.startsWith('.')) return next(`${what}.ts`, from); throw e } } })
const { Strollers } = await import('../src/station/city/strollers.ts')

let seed = 7; const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647
const crowd = (n: number, wide: number): Ear[] => Array.from({ length: n }, () => { const body = {}; return { body, x: (r() - 0.5) * wide, z: (r() - 0.5) * wide, bold: r(), open: 2 as const } })
const told = (s: Stir, kind: Stirs, ears: Ear[], id = 1) => s.spread({ kind, id, x: 0, z: 0, t: 0 }, ears)

test('at most a third do anything, whatever it is, and it is over within a quarter of a minute', () => {
  for (const kind of Object.keys(RULES) as Stirs[]) for (let i = 0; i < 60; i++) {
    const ears = crowd(3 + Math.floor(r() * 50), 50), rule = RULES[kind], near = ears.filter((e) => rule.far || Math.hypot(e.x, e.z) <= rule.reach), out = told(new Stir(), kind, ears)
    assert.ok(out.length <= Math.max(1, near.length / 3), `${kind}: ${out.length} of ${near.length}`)
    assert.equal(new Set(out.map((o) => o.body)).size, out.length, 'once each')
    for (const { news } of out) assert.ok(news.at >= 0 && news.end <= OVER && news.end > news.at + 0.8, `${kind} ${news.at} ${news.end}`)
    const roles = out.map((o) => o.news.role); for (const [role, most] of [['point', 2], ['near', 2], ['photo', 3]] as [Role, number][]) assert.ok(roles.filter((q) => q === role).length <= most)
  }
})

test('from one to the next at six metres a second: twenty metres in about three seconds', () => {
  let far = 0, sum = 0
  for (let i = 0; i < 400; i++) {
    const s = new Stir(); for (let k = 0; k < i % 90; k++) (s as unknown as { r(): number }).r()
    const out = told(s, 'crash', crowd(70, 56)); assert.ok(out.length)
    for (const { ear, news } of out) {
      const d = Math.hypot(ear.x, ear.z)
      if (news.from && news.role !== 'stop') { const l = Math.hypot(news.from.x - ear.x, news.from.z - ear.z); assert.ok(l <= ACROSS + 1e-6 && news.at >= l / SPEED, 'nobody knows before they can') }
      if (!news.from) assert.ok(d < RULES.crash.near || out[0].ear === ear, 'whoever is further off is told by somebody')
      if (d > 18 && d < 22) { far++; sum += news.at }
    }
  }
  assert.ok(far > 100); assert.ok(sum / far > 2 && sum / far < 4.2, `${sum / far} s`)
})

test('nobody twice to the same thing, and the same thing again is not news', () => {
  const s = new Stir(), ears = crowd(60, 40), seen = new Map<object, number>()
  const run = (secs: number) => { for (let t = 0; t < secs; t += 1 / 30) { s.step(1 / 30); if (s.asking) ears.forEach((e) => s.hear(e)); for (const e of ears) { const n = s.of(e.body); if (n) seen.set(e.body, Math.max(seen.get(e.body) ?? 0, n.id)) } } }
  assert.equal(s.tell('crash', 0, 0), true); run(0.2); const first = [...seen.keys()]; assert.ok(first.length > 3)
  assert.equal(s.tell('crash', 3, 2), false, 'a second knock in the same crash'); run(8)
  assert.equal(s.tell('crash', 3, 2), true); run(1); for (const b of first) assert.equal(seen.get(b), 1, 'has seen enough for now')
  run(OVER); assert.equal(s.live, false)
})

test('two who are out together stop together, whoever is busy does not', () => {
  for (let i = 0; i < 80; i++) {
    const ears = crowd(40, 40); for (let k = 0; k < 20; k += 2) { ears[k + 1] = { ...ears[k + 1], x: ears[k].x + 0.7, z: ears[k].z, pal: ears[k].body }; ears[k].pal = ears[k + 1].body }
    for (let k = 20; k < 30; k++) ears[k].open = k < 25 ? 0 : 1
    const out = told(new Stir(), 'fireworks', ears), of = new Map(out.map((o) => [o.body, o.news.role]))
    for (const e of ears) { const role = of.get(e.body); if (!role) continue; assert.ok(e.open); if (e.open === 1) assert.equal(role, 'look'); if (e.pal && role !== 'look') assert.ok(of.has(e.pal), 'left standing') }
  }
})

test('a wave of his hand is for those before him, and is answered as they are', () => {
  for (let i = 0; i < 40; i++) for (const { ear } of new Stir().spread({ kind: 'hello', id: 1, x: 0, z: 0, way: 0, t: 0 }, crowd(30, 18))) assert.ok(ear.z > 0)
  assert.equal(answers(0.1, false), 'nod'); assert.equal(answers(0.1), 'wave'); assert.equal(answers(0.9), 'hail')
})

test('whom he has greeted has met him already', () => {
  const s = new Stir(), one = {}, him = { x: 0, z: 0 }; s.step(1)
  assert.equal(s.meet(one, him, 'wave', 2), true); for (let t = 0; t < 10; t += 0.1) s.step(0.1)
  assert.equal(s.of(one), undefined); assert.equal(s.meet(one, him, 'nod', 2, 'met'), false); assert.equal(s.meet(one, him, 'wave', 2), true)
})

test('whoever he stands before notices after a second, once', () => {
  const g = new Regard(), one = { x: 0.2, z: 1.4, u: 0, v: 0 }, by = { x: 1.6, z: 0.1, u: 0, v: 0 }, him = { pos: { x: 0, z: 0 }, heading: 0, speed: 0 }; let at = -1, n = 0
  for (let t = 0; t < 30; t += 1 / 60) if (g.step(1 / 60, him, [by], [one])) { n++; if (at < 0) at = t }
  assert.equal(n, 1); assert.ok(at > 0.95 && at < 1.2)
  him.speed = 1.3; for (let t = 0; t < 50; t += 1 / 60) assert.equal(g.step(1 / 60, him, [by], [one]), null, 'walking past')
  him.speed = 0; n = 0; for (let t = 0; t < 3; t += 1 / 60) if (g.step(1 / 60, him, [one])) n++; assert.equal(n, 1, 'and again another time')
})

test('what is done all of a sudden comes up and goes down without a jump', () => {
  const p = parts(0), at = { a: 0, b: 0, k: 0 }
  for (const name of Object.keys(RISE) as Sudden[]) for (const times of [1, 2, 3]) {
    const q = p[name], len = whole(name, times); let was = 0
    for (let t = 0; t <= len; t += 1 / 240) {
      sudden(q, RISE[name], t, len - t, at); assert.ok(at.a >= q.at && at.b < q.at + q.n && at.k >= 0 && at.k <= 1)
      const now = at.a - q.at + (at.b - at.a) * at.k; assert.ok(Math.abs(now - was) < 0.12, `${name} jumps from ${was} to ${now} at ${t}`); was = now
    }
    assert.ok(was < 0.05)
    for (const a of arms(name, 0.5)) assert.ok(a.at.y > 1 && a.at.y < 2 && a.to.length() > 0.5)
  }
})

// a town: streets every 60 metres with pavements beside them, an open square, and water along one side
const m60 = (v: number) => Math.abs((((v % 60) + 60) % 60) - 30), road = (x: number, z: number) => z < 100 && (m60(x) < 5 || m60(z) < 5)
const house = (x: number, z: number) => m60(x) > 13 && m60(z) > 13 && !(x > -30 && x < 30 && z > 30 && z < 90)
const free = (x: number, z: number) => z < 112 && z > -112 && Math.abs(x) < 112 && !road(x, z) && !house(x, z)
const people = async (count: number) => {
  const s = new (Strollers as any)({ free, road, level: () => 3 }, count), a = (n: number) => new THREE.InstancedBufferAttribute(new Float32Array((count + 8) * n), n)
  s.kinds = BODIES.map(() => ({ rows: [0, 1, 2, 3].map(() => ({ meshes: [], step: a(4), dye: a(4), legs: a(4), face: a(4), live: a(4), n: 0 })), held: Array.from({ length: 64 }, () => new THREE.Matrix4()), stride: 1.4, slow: 1.1, run: 2.4 }))
  s.home = s.net = await s.map([-110, 110, -110, 110], [[[74, -27.5], [74, -6.4], [83.2, -6.4], [83.2, 8.2]], [[134.4, -31.6], [134.4, -12], [124.6, -12], [124.6, 8]]], true, async () => {}); s.fill([...BODIES.keys()], shares(BODIES, count), 0)
  for (const w of s.all) if (w.post) { w.post = undefined; w.off = false } // those stand where the real square is
  return s
}
const cam = new THREE.PerspectiveCamera(60, 1.6, 0.1, 500)

test('ten minutes in the street: nobody in the road or the water for it, nobody stuck, every one of them back on their way', async () => {
  const s = await people(120), him = new THREE.Vector3(2, 3, 62), kinds: Stirs[] = ['crash', 'horn', 'surge', 'crash', 'fireworks', 'thunder', 'hello', 'bump']; let told = 0, stood = 0, busy = 0
  cam.position.set(-2, 5, 58); cam.lookAt(him); cam.updateMatrixWorld()
  const since = new Map<any, { x: number; z: number; t: number }>(), asked = new Set<object>(), marked = new Set<any>(), dt = 1 / 30
  for (let i = 0, t = 0; t < 600; i++, t += dt) {
    stir.step(dt); if (i % 360 === 20) told += +stir.tell(kinds[(i / 360 | 0) % kinds.length], him.x + 9 * Math.sin(i), him.z + 6 * Math.cos(i), undefined)
    s.step(dt, cam, him, 0.6)
    let now = 0; if (s.ask) { if (s.ask.n === 4) asked.add(s.ask); assert.ok(s.ask.t < 8); for (const w of [s.ask.a, s.ask.b]) if (s.ask.n) assert.ok(free(w.x, w.z)) }
    for (const w of s.all) {
      const n = stir.of(w); if (n?.step) { now++; marked.add(w) }
      if (n?.step && n.role !== 'look' && w.scare <= 0) assert.ok(free(w.x, w.z), `${n.role} at ${w.x.toFixed(1)}, ${w.z.toFixed(1)}`)
      const q = since.get(w); if (!q || w.gone || Math.hypot(w.x - q.x, w.z - q.z) > 1) since.set(w, { x: w.x, z: w.z, t }); else stood = Math.max(stood, t - q.t)
    }
    busy = Math.max(busy, now)
  }
  assert.ok(told > 40, `${told} things happened`); assert.ok(marked.size > 40); assert.ok(busy > 4 && busy <= 40, `${busy} at once`)
  assert.ok(asked.size > 1, 'somebody asked the way, and thanked for it')
  assert.ok(stood < 40, `somebody stood for ${stood} s`)
  for (const w of s.all) { assert.ok(!w.trip || w.trip.stay, 'on a trip for good'); assert.ok(Number.isFinite(w.x + w.z + w.heading + w.look)) }
})

test('at a red light they wait at the kerb, off the road, and cross when it is their turn', async () => {
  const s = await people(160), him = new THREE.Vector3(74, 3, -40), dt = 1 / 30; cam.position.set(74, 5, -44); cam.lookAt(him); cam.updateMatrixWorld(); let most = 0, over = 0
  for (let i = 0, t = 0; t < 176; i++, t += dt) {
    const clock = t % 44, was = s.green; s.green = clock > 28 && clock < 41; if (s.green && !was) { over += s.all.filter((w: any) => w.wait).length; s.cross() }
    stir.step(dt); s.step(dt, cam, him, 0.6)
    const wait = s.all.filter((w: any) => w.wait && !w.trip); most = Math.max(most, wait.length); for (const w of wait) assert.ok(free(w.x, w.z), `waits in the road at ${w.x}, ${w.z}`)
  }
  assert.ok(most > 3, `${most} waited`); assert.ok(over > 5, `${over} set out`)
})
