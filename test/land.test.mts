// The ground of the whole map, out of its squares: no step between them, nobody shut in, and a bridge is over the street under it
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { gunzipSync } from 'node:zlib'
registerHooks({ resolve: (what, from, next) => { try { return next(what, from) } catch (e) { if (what.startsWith('.')) return next(`${what}.ts`, from); throw e } } })
const { Land, ACROSS } = await import('../src/station/city/land.ts'), { read, SIDE } = await import('../src/station/city/land-tile.ts')
const at = new URL('../public/city/land/', import.meta.url), names: string[] = JSON.parse(readFileSync(new URL('index.json', at), 'utf8')), kept = new Map<string, ReturnType<typeof read>>()
const tile = (n: string) => { let t = kept.get(n); if (!t) kept.set(n, t = read(gunzipSync(readFileSync(new URL(`${n}.gz`, at))))); return t }
const land = new Land(names), go = (x: number, z: number) => { land.follow(x, z); for (const q of land.missing(x, z)) if (land.names.has(q.name)) land.put(q.name, tile(q.name)) }
/** the road north from the hotel, as a taxi drives it on the left */
const UP: [number, number][] = [[93.5, -104], [90.5, -140], [88.6, -195], [86, -240], [82.5, -300], [80, -330], [77, -372], [74.5, -410], [73, -440], [71.5, -470], [69.5, -520], [67.5, -545], [63, -600], [60, -640], [55, -690], [51, -740], [48, -790], [45.5, -840], [43.5, -890], [40.5, -930], [37, -975], [33, -1030], [30, -1090], [27, -1130]]
function* along(p: [number, number][], step: number) { for (let i = 1; i < p.length; i++) { const [a, b] = p[i - 1], [c, d] = p[i], l = Math.hypot(c - a, d - b); for (let s = 0; s < l; s += step) yield [a + ((c - a) * s) / l, b + ((d - b) * s) / l] as const } }

test('no square is too large to come in time', () => {
  for (const n of names) { const b = readFileSync(new URL(`${n}.gz`, at)).length; assert.ok(b < 160_000, `${n} has ${b} bytes`) }
})

test('two squares know the same of the border between them', () => {
  for (const n of names) {
    const [x, z] = n.split('_').map(Number), a = tile(n), H = SIDE * 2
    for (const [m, near] of [[`${x + 1}_${z}`, (i: number) => [i * SIDE + SIDE - 1, i * SIDE]], [`${x}_${z + 1}`, (i: number) => [(SIDE - 1) * SIDE + i, i]]] as const) {
      if (!names.includes(m)) continue; const b = tile(m); let far = 0, own = 0; const e = m.startsWith(`${x}_`), row = e ? SIDE : 1; for (let i = 0; i < SIDE; i++) { const [p, q] = near(i); far += Math.abs(a.low[p] - b.low[q]) / 100 / SIDE; own += (Math.abs(a.low[p] - a.low[p - row]) + Math.abs(b.low[q] - b.low[q + row])) / 200 / SIDE }
      assert.ok(far < own * 1.6 + 0.08, `the ground jumps ${far.toFixed(2)} m on the whole from ${n} to ${m}, and ${own.toFixed(2)} beside it`)
      // the way to the kerb is worked out for each square by itself: it has to come out the same, half a metre on
      let most = 0; for (let i = 0; i < H; i++) { const p = e ? (H - 1) * H + i : i * H + H - 1, q = e ? i : i * H; most = Math.max(most, Math.abs(a.kerb[p * 2] - b.kerb[q * 2])) } assert.ok(most <= 14, `the kerb jumps ${most} from ${n} to ${m}`)
    }
  }
})

test('from the harbour up the long road and on: open, paved and without a step', () => {
  let was: number | null = null
  for (const [x, z] of along(UP, 0.5)) {
    go(x, z); assert.ok(land.has(x, z), `nothing at ${x}, ${z}`); const y = land.level(x, z, was ?? undefined)
    assert.ok(!land.closed(x, z, y), `shut at ${x.toFixed(0)}, ${z.toFixed(0)}`); assert.ok(land.kerb(x, z, y) > 0.4, `no road at ${x.toFixed(0)}, ${z.toFixed(0)}`); if (was !== null) assert.ok(Math.abs(y - was) < 0.16, `a step of ${(y - was).toFixed(2)} at ${x.toFixed(0)}, ${z.toFixed(0)}`); was = y
  }
})

test('on foot he comes from the harbour front to every street of it', () => {
  go(80, -350); const S = SIDE * ACROSS, seen = new Uint8Array(S * S), q = [[93, -104]], x0 = land.ox * SIDE, z0 = land.oz * SIDE; let n = 0
  for (let k = 0; k < q.length; k++) { const [x, z] = q[k]; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const u = x + a, v = z + b, i = u - x0, j = v - z0; if (i < 1 || j < 1 || i >= S - 1 || j >= S - 1 || v > -100 || seen[j * S + i] || land.closed(u + 0.25, v + 0.25)) continue; seen[j * S + i] = 1; n++; q.push([u, v]) } }
  const got = (x: number, z: number) => { for (let j = -4; j <= 4; j++) for (let i = -4; i <= 4; i++) if (seen[(z + j - z0) * S + x + i - x0]) return true; return false }
  for (const [x, z] of [[-115, -200], [-215, -385], [-170, -380], [30, -204], [125, -341], [-245, -300], [63, -600], [10, -480], [180, -500], [-90, -560]]) assert.ok(got(x, z), `cannot walk to ${x}, ${z}`); assert.ok(n > 150_000, `only ${n} square metres`)
})

test('a bridge carries whoever is on it, and leaves the street under it free', () => {
  go(-170, -350); const up = land.bridge(-170, -350), down = land.ground(-170, -350); assert.ok(up - down > 4, `${up} over ${down}`)
  // and where the map itself lays the ground over the bridge, the street still runs through under it
  for (let x = -205; x < -140; x++) { const z = -374 - (x + 190) * 0.1; assert.ok(land.ground(x, z) < 6.2, `the street climbs to ${land.ground(x, z).toFixed(1)} at ${x}`) } assert.ok(land.bridge(-176, -376) > 9)
  assert.equal(land.level(-170, -350, up), up); assert.equal(land.level(-170, -350, down), down); assert.ok(!land.closed(-170, -350, up)); assert.ok(land.kerb(-170, -350, up) > 0)
})

test('the taxi drives up on to the bridge, along it and down again', () => {
  // the lane north over the side street, from the street to the street
  const over: [number, number][] = [[-105.4, -128.3], [-110.9, -139.0], [-116.5, -162.6], [-119.8, -176.4], [-122.4, -188.2], [-124.6, -198.1], [-136.5, -236.7], [-141.7, -252.0], [-145.4, -269.8], [-149.7, -280.9], [-152.5, -290.4], [-180.0, -375.4], [-182.8, -387.0], [-185.0, -398.9], [-191.1, -415.7], [-201.4, -448.1], [-205.3, -459.4]]; let y = 5, high = 0
  go(-160, -300); for (const [x, z] of along(over, 0.5)) { const n = land.level(x, z, y); assert.ok(Math.abs(n - y) < (z > -130 ? 2 : 0.2), `a step of ${(n - y).toFixed(2)} at ${x.toFixed(0)}, ${z.toFixed(0)}`); y = n; assert.ok(!land.closed(x, z, y) && land.kerb(x, z, y) > 0, `no road at ${x.toFixed(0)}, ${z.toFixed(0)}`); high = Math.max(high, y - land.ground(x, z)) }
  assert.ok(high > 5, `never higher than ${high.toFixed(1)} over the street`)
})

test('what has not come is shut, and a square that comes too late goes nowhere', () => {
  const l = new Land(names); l.follow(90, -300); assert.ok(l.closed(90, -300) && !l.has(90, -300)); const first = l.missing(90, -300)[0]; assert.equal(first.name, Land.name(90, -300)); assert.ok(l.put(first.name, tile(first.name)) && l.has(90, -300)); assert.deepEqual(l.box(90, -300, 288, 32).map((v) => v % 32 === 0), [true, true, true, true])
  assert.equal(l.follow(90, -340), false, 'it does not follow every step'); l.follow(3000, 3000); assert.ok(!l.put(first.name, tile(first.name)) && !l.has(90, -300))
})

test('water is cleared a square at a time while he goes, and all of it at once if asked', () => {
  const l = new Land(['0_0']); assert.ok(l.follow(128, 128, true)); assert.equal(l.short, 16); assert.ok(!l.has(300, 10)); for (let k = 0; k < 15; k++) l.tidy()
  assert.equal(l.short, 1); assert.ok(l.has(300, 10) && l.closed(300, 10) && !l.has(10, 10)); assert.deepEqual(l.missing(128, 128).map((q) => q.name), ['0_0'])
  const all = new Land(['0_0']); all.follow(128, 128); assert.equal(all.short, 1)
})
