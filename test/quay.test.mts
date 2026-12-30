// The walk along the water without a cut: its maps joined to those at both ends, its files, and how much of the city is held at once
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { gunzipSync } from 'node:zlib'
import { fits, LATELY, MB, ROOM, spare, type Held } from '../src/station/city/budget.ts'
import { BOARDS, START, joined, unpack, type Lane } from '../src/station/ways.ts'
import { bytes, files as every, font, read } from './kit.mts'

const unzip = (f: string) => new Uint8Array(gunzipSync(bytes(f)))
const FIELD = { x: -560, z: -760, w: 1536, d: 1152 }, N = FIELD.w * 2
const east = unpack(unzip('public/city/east/ways.gz')), quay = unpack(unzip('public/city/quay/quay.gz')), rail = quay.rail!
/** the city's walking map with both pieces written into it, as the page does */
const walk = (() => {
  const b = unzip('public/city/walk.gz'), n = N * FIELD.d * 2, o = new Uint16Array(n)
  for (let z = 0; z < FIELD.d * 2; z++) for (let x = 0, v = 0; x < N; x++) { const i = z * N + x; v = (v + (b[i] | (b[n + i] << 8))) & 0xffff; o[i] = v }
  for (let j = 0; j < east.d * 2; j++) o.set(east.walk.subarray(j * east.w * 2, (j + 1) * east.w * 2), ((east.z - FIELD.z) * 2 + j) * N + (east.x - FIELD.x) * 2)
  for (let j = 0; j < quay.d; j++) for (let i = 0; i < quay.w; i++) for (let k = 0; k < 4; k++) if (quay.gone[j * quay.w + i] & (4 << k)) o[((quay.z - FIELD.z + j) * 2 + (k >> 1)) * N + (quay.x - FIELD.x + i) * 2 + (k & 1)] = quay.walk[(j * 2 + (k >> 1)) * quay.w * 2 + i * 2 + (k & 1)]
  return o
})()
const cell = (x: number, z: number) => Math.floor((z - FIELD.z) * 2) * N + Math.floor((x - FIELD.x) * 2)
const free = (i: number) => !(walk[i] & 0x8000), high = (i: number) => (walk[i] & 0x7fff) / 200 - 5
/** steps of half a metre from one spot to another, a metre of room all round and never more than a step up or down; null where there is no way */
function way(from: [number, number], to: [number, number]) {
  const a = cell(...from), b = cell(...to), back = new Int32Array(walk.length).fill(-1), queue = [a]; back[a] = a
  for (let k = 0; k < queue.length; k++) {
    const i = queue[k]; if (i === b) { const out = [b]; while (out.at(-1) !== a) out.push(back[out.at(-1)!]); return out.reverse() }
    for (const d of [1, -1, N, -N]) { const j = i + d; if (back[j] < 0 && free(j) && free(j + 1) && free(j - 1) && free(j + N) && free(j - N) && Math.abs(high(j) - high(i)) < 0.45) { back[j] = i; queue.push(j) } }
  }
  return null
}

test('one can walk from the footbridge to the harbour front and back', () => {
  const top = east.way[12], start: [number, number] = [top[0], top[1]], there = way(start, [-165, 148])
  assert.ok(there, 'no way from the footbridge to the clock tower side'); assert.ok(way([-165, 148], start), 'no way back')
  assert.ok(there.every((i, k) => !k || Math.abs(high(i) - high(there[k - 1])) < 0.45))
})
test('along the railing there is room for two, and no wall across the walk', () => {
  for (let i = 2; i < rail.length - 4; i++) {
    const [x, z] = rail[i], [a, b] = rail[i - 2], [c, d] = rail[i + 2], l = Math.hypot(c - a, d - b), sx = (d - b) / l, sz = -(c - a) / l; let run = 0, best = 0
    for (let o = 0.5; o < 14; o += 0.5) { run = free(cell(x - sx * o, z - sz * o)) ? run + 0.5 : 0; best = Math.max(best, run) }
    assert.ok(best >= 2, `only ${best} m of room at post ${i}: ${x}, ${z}`)
    assert.ok(!free(cell(x + sx * 1.5, z + sz * 1.5)), `one could walk into the water at post ${i}`)
  }
})
test('the boards stand on the pavement, beside the walk and not across it', () => {
  for (const { post, back } of BOARDS) {
    const [x, z] = rail[post], [a, b] = rail[post - 4], [c, d] = rail[post + 4], l = Math.hypot(c - a, d - b), sx = (d - b) / l, sz = -(c - a) / l
    for (let o = back - 2; o <= back + 2; o += 0.5) { const u = x - sx * o, v = z - sz * o; assert.ok(free(cell(u, v)), `something stands at the board by post ${post}, ${o} m in`); assert.ok(quay.mask[(Math.floor((v - quay.z) * 4) * quay.w * 4 + Math.floor((u - quay.x) * 4)) * 4] < 128, `the board by post ${post} stands on the road`) }
    assert.ok([1, 2, 3, 4, 5].every((o) => free(cell(x - sx * o, z - sz * o))), 'a clear way between it and the water')
  }
})
test('the posters can be written with the fonts of the site', () => {
  const song = font('public/station/fonts/song.woff2'), sans = font('public/station/fonts/sans.woff2')
  for (const b of BOARDS) { for (const c of (b.zh + b.more).replaceAll(' ', '')) assert.ok(song.has(c), c); for (const c of (b.en + b.plain).replaceAll(' ', '')) assert.ok(sans.has(c), c) }
})
test('whoever starts at the end of the harbour front has forty clear metres before him', () => {
  const [x, z, a] = START; for (let d = 0; d < 40; d += 0.5) for (const s of [-1, 0, 1]) assert.ok(free(cell(x + Math.sin(a) * d + Math.cos(a) * s, z + Math.cos(a) * d - Math.sin(a) * s)), `something in the way after ${d} m`)
})
test('the lanes run on into those beside the footbridge without a jump', () => {
  for (const l of [joined(east.road[0], quay.road[0]), joined(quay.road[1], east.road[1]), quay.road[2], quay.road[3]] as Lane[]) {
    assert.ok(l.length > 60)
    for (let i = 2; i < l.length; i++) {
      const a = l[i - 1], b = l[i], d = Math.hypot(b[0] - a[0], b[1] - a[1]), e = l[i - 2]
      assert.ok(d > 1.5 && d < 4.2, `${d} m between two points`); assert.ok(Math.abs(b[2] - a[2]) < 0.9, `a step of ${b[2] - a[2]} m`)
      const turn = Math.abs(Math.atan2((a[0] - e[0]) * (b[1] - a[1]) - (a[1] - e[1]) * (b[0] - a[0]), (a[0] - e[0]) * (b[0] - a[0]) + (a[1] - e[1]) * (b[1] - a[1]))); assert.ok(turn < 0.35, `a turn of ${turn}`)
    }
  }
})
test('every file of it is there, none is too large, and all of it is small', () => {
  const all = [...every.keys()].filter((f) => f.startsWith('/city/quay/')).map((f) => `public${f}`), has = new Set(all.map((f) => f.split('/').pop())), list = JSON.parse(read('public/city/quay/index.json')) as { id: string; p: number }[]
  for (const { id } of list) {
    assert.ok(has.has(`${id}.hk`) && has.has(`${id}s.hk`), id)
    for (const far of ['', 's']) { const b = bytes(`public/city/quay/${id}${far}.hk`), n = b.readUInt32LE(0), head = JSON.parse(b.subarray(4, 4 + n).toString()) as { parts: { q: number }[] }; for (const { q } of head.parts) assert.ok(has.has(`${id}_${q}${far}.ktx2`), `${id}_${q}${far}`) }
  }
  const src = read('src/station/quay.ts'), tiles = /floor\.build\((\[\[.*?\]\]),/.exec(src)![1]
  for (const [, x, z, , from] of tiles.matchAll(/\[(-?\d+), (-?\d+)(, '([^']+)')?\]/g)) for (const s of ['', 's']) assert.ok(bytes(`public${from ?? '/city/quay'}/g${x}_${z}_0${s}.ktx2`).length > 1000)
  let sum = 0; for (const f of all) { const n = bytes(f).length; sum += n; assert.ok(n < 5e6, f) }
  assert.ok(sum < 60e6, `${sum / 1e6} MB`)
})

const held = (size: number, ago: number, far: number): Held => ({ size: size * MB, seen: 1e6 - ago, far })
test('what was in view longest ago makes room first', () => {
  const all = [held(100, 0, 20), held(100, 60000, 150), held(100, 9000, 90), held(100, 0, 180)]
  assert.deepEqual(spare(all, 400 * MB, 1e6), []); assert.deepEqual(spare(all, 399 * MB, 1e6), [1]); assert.deepEqual(spare(all, 250 * MB, 1e6), [1, 2])
  assert.deepEqual(spare(all, 150 * MB, 1e6), [1, 2, 3], 'then the furthest of those in view'); assert.deepEqual(spare(all, 0, 1e6), [1, 2, 3, 0])
})
test('a walk through all of it never holds more than it may, and never lets go of what it is about to ask for again', () => {
  const blocks = ['city', 'city/east', 'city/quay'].flatMap((d) => (JSON.parse(read(`public/${d}/index.json`)) as { lo: number[]; hi: number[]; p: number }[]).map((e) => ({ e, size: e.p * 2.9 * MB, seen: 0, in: false, far: 0, gone: -1e9 })))
  for (const room of [ROOM.small, ROOM.large]) {
    let now = 0, again = 0, most = 0; for (const b of blocks) { b.in = false; b.seen = 0; b.gone = -1e9 }
    const line = [...rail.map((p) => p), [345, 100], [200, 180], [0, 180], [-165, 148]] as [number, number][]; const path = [...line, ...[...line].reverse()]
    for (let k = 1; k < path.length; k++) for (let u = 0, n = Math.ceil(Math.hypot(path[k][0] - path[k - 1][0], path[k][1] - path[k - 1][1]) / 1.5); u < n; u++) {
      now += 1000; const x = path[k - 1][0] + ((path[k][0] - path[k - 1][0]) * u) / n, z = path[k - 1][1] + ((path[k][1] - path[k - 1][1]) * u) / n, dx = path[k][0] - path[k - 1][0], dz = path[k][1] - path[k - 1][1]
      let best = null as (typeof blocks)[number] | null, gap = 1e9
      for (const b of blocks) {
        const u = Math.max(b.e.lo[0] - x, 0, x - b.e.hi[0]), v = Math.max(b.e.lo[2] - z, 0, z - b.e.hi[2]); b.far = Math.hypot(u, v)
        const ahead = ((b.e.lo[0] + b.e.hi[0]) / 2 - x) * dx + ((b.e.lo[2] + b.e.hi[2]) / 2 - z) * dz > 0; if (b.far < 190 && (ahead || b.far < 60)) b.seen = now
        const k = b.far + (b.seen === now ? 0 : 80); if (b.far < 190 && !b.in && k < gap) { gap = k; best = b }
      }
      const all = () => blocks.filter((b) => b.in)
      if (best && fits(all(), best.size, best.far, room, now, now - best.seen <= LATELY)) { if (now - best.gone < 5000) again++; best.in = true; }
      const have = all(); for (const i of spare(have, room, now)) { have[i].in = false; have[i].gone = now }
      most = Math.max(most, all().reduce((a, b) => a + b.size, 0))
    }
    assert.ok(most <= room, `${most / MB} MB held`); assert.equal(again, 0, 'fetched again right after it was let go'); assert.ok(LATELY > 0)
  }
})
