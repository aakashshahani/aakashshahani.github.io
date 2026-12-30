// node station/city/fronts.mjs <public/city> <out.json>
// Where the ground floors of the houses really have a wall: the blocks are cut level at the height of the shops' boards and again floor by
// floor, and what is cut is put together into bays of 3.6 metres, the same ones the walls' shader draws its shops in. Upwards, the spots where a
// box can hang on the wall. Everything that sticks out of the houses is put up from this list (src/station/city/fronts.ts).
import { readFileSync, writeFileSync } from 'fs'
import { gunzipSync } from 'zlib'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import { Walls } from '../../src/station/city/walls.ts'
const [from, to] = process.argv.slice(2), SY = 560 / 65535, OY = 40, X = -560, Z = -760, W = 1536, D = 1152, BAY = 3.6
await MeshoptDecoder.ready
const rows = (b, w, h) => { const o = new Uint16Array(w * h), n = w * h; for (let z = 0; z < h; z++) for (let x = 0, v = 0; x < w; x++) { const i = z * w + x; v = (v + (b[i] | (b[n + i] << 8))) & 0xffff; o[i] = v } return o }
const un = (f) => gunzipSync(readFileSync(`${from}/${f}`)), high = rows(un('tall.gz'), W, D), walk = rows(un('walk.gz'), W * 2, D * 2), lamp = un('lamp.gz')
const inside = (x, z) => x > X && z > Z && x < X + W && z < Z + D
const tall = (x, z) => (inside(x, z) ? high[Math.floor(z - Z) * W + Math.floor(x - X)] / 50 : 999), ground = (x, z) => (inside(x, z) ? (lamp[(Math.floor(z - Z) * W + Math.floor(x - X)) * 4 + 3] / 255) * 64 : -99)
const shut = (x, z) => !inside(x, z) || walk[Math.floor((z - Z) * 2) * W * 2 + Math.floor((x - X) * 2)] & 0x8000
const walls = new Map(), cut = (tri, y) => { const p = []; for (let i = 0; i < 3; i++) { const a = tri[i], b = tri[(i + 1) % 3]; if ((a[1] < y) !== (b[1] < y)) { const k = (y - a[1]) / (b[1] - a[1]); p.push([a[0] + (b[0] - a[0]) * k, a[2] + (b[2] - a[2]) * k]) } } return p.length === 2 ? p : null }
const LEVELS = 9
for (const e of JSON.parse(readFileSync(`${from}/index.json`))) {
  const f = readFileSync(`${from}/${e.id}.hk`), b = f.buffer.slice(f.byteOffset, f.byteOffset + f.length), n = new DataView(b).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))), known = new Walls()
  for (const p of head.parts) {
    const v = new Uint8Array(p.nv * 12), i = new Uint8Array(p.ni * 4); MeshoptDecoder.decodeVertexBuffer(v, p.nv, 12, new Uint8Array(b, 4 + n + p.v[0], p.v[1])); MeshoptDecoder.decodeIndexBuffer(i, p.ni, 4, new Uint8Array(b, 4 + n + p.i[0], p.i[1]))
    const q = new Uint16Array(v.buffer), I = new Uint32Array(i.buffer), face = known.read(q, 6, I, e.s, SY, e.o[0], e.o[1])
    for (let t = 0; t < I.length; t += 3) {
      const c = I[t + 2], what = q[c * 6 + 3], turned = face[c]; if (what % 256 !== 0 || turned < 1) continue
      const tri = [0, 1, 2].map((k) => { const o = I[t + k] * 6; return [e.o[0] + q[o] * e.s, q[o + 1] * SY - OY, e.o[1] + q[o + 2] * e.s] }), lo = Math.min(...tri.map((r) => r[1])), hi = Math.max(...tri.map((r) => r[1])); if (hi < 6) continue
      let turn = turned - 10; const mx = (tri[0][0] + tri[1][0] + tri[2][0]) / 3, mz = (tri[0][2] + tri[1][2] + tri[2][2]) / 3
      // which side is the street
      const open = (a) => { let k = 0; for (const d of [1.5, 2.5, 3.5]) if (tall(mx + Math.sin(a) * d, mz + Math.cos(a) * d) < hi - 1 && !(lo < 9 && shut(mx + Math.sin(a) * d, mz + Math.cos(a) * d))) k++; return k }, step = (a) => [0.8, 1.6, 2.4, 3.2].filter((d) => !shut(mx + Math.sin(a) * d, mz + Math.cos(a) * d)).length; let one = open(turn), other = open(turn + Math.PI); if (one === other && lo < 9) { one = step(turn); other = step(turn + Math.PI) } if (one === other) { if (lo < 8) continue } if (other > one) turn += turn > 0 ? -Math.PI : Math.PI
      const nx = Math.sin(turn), nz = Math.cos(turn), g = ground(mx + nx * 1.8, mz + nz * 1.8); if (g < 0.5) continue
      const base = g
      for (let l = 0; l <= LEVELS; l++) {
        const y = l ? (Math.floor((base + 4.6) / 3.3) + l) * 3.3 + 0.5 : base + 3.5; if (y < lo || y > hi) continue
        const s = cut(tri, y); if (!s) continue
        const key = `${what >> 8} ${turn.toFixed(4)} ${l}`; let w = walls.get(key); if (!w) walls.set(key, (w = { dice: what >> 8, turn, l, y, runs: [] }))
        const a = s.map(([x, z]) => x * nz - z * nx), off = s.map(([x, z]) => x * nx + z * nz); if (Math.abs(a[0] - a[1]) > 0.02) w.runs.push([Math.min(...a), Math.max(...a), (off[0] + off[1]) / 2, y])
      }
    }
  }
}
const bays = [], spots = []
for (const w of walls.values()) {
  const wide = w.l ? 2.7 : BAY, by = new Map(), nx = Math.sin(w.turn), nz = Math.cos(w.turn)
  for (const [a, b, off, y] of w.runs) for (let k = Math.floor(a / wide); k <= Math.floor(b / wide); k++) { const lo = Math.max(a, k * wide), hi = Math.min(b, (k + 1) * wide); if (hi - lo < 0.01) continue; const c = by.get(k) ?? []; by.set(k, c); c.push([lo - k * wide, hi - k * wide, off, y]) }
  for (const [k, c] of by) {
    // the outermost sheet that covers it; the scan has some walls twice, one behind the other
    const out = Math.max(...c.map((r) => r[2])), on = c.filter((r) => out - r[2] < (w.l ? 0.35 : 0.45)).sort((a, b) => a[0] - b[0]); let full = 0, end = 0; for (const [a, b] of on) { full += Math.max(0, b - Math.max(a, end)); end = Math.max(end, b) }
    if (full < wide * (w.l ? 0.85 : 0.72)) continue
    const mid = (k + 0.5) * wide, x = mid * nz + out * nx, z = -mid * nx + out * nz, g = ground(x + nx * 1.8, z + nz * 1.8)
    if (!w.l) { if (g < 0.5 || shut(x + nx * 1.6, z + nz * 1.6) || tall(x - nx * 2, z - nz * 2) < g + 4) continue; bays.push({ x, z, turn: w.turn, g, dice: w.dice, k }) }
    else spots.push({ x, z, turn: w.turn, y: c[0][3] - 0.5, dice: w.dice })
  }
}
// one bay to a place, and spots only over walls on a street people see
const near = (l, x, z, r) => l.some((q) => Math.abs(q.x - x) < r && Math.abs(q.z - z) < r && Math.hypot(q.x - x, q.z - z) < r)
const keep = []; for (const b of bays) if (!near(keep.filter((q) => Math.abs(Math.sin(q.turn - b.turn)) < 0.2), b.x, b.z, 1.2)) keep.push(b)
const r = (v, k = 100) => Math.round(v * k) / k, up = spots.filter((s) => near(keep, s.x, s.z, 14))
writeFileSync(to, JSON.stringify({ bays: keep.map((b) => [r(b.x), r(b.z), r(b.turn, 1e4), r(b.g), b.dice, b.k]), walls: up.map((s) => [r(s.x), r(s.z), r(s.turn, 1000), r(s.y, 10), s.dice]) }))
console.log(keep.length, 'bays', up.length, 'spots', JSON.stringify([-320, -220, -120, -20, 80, 180, 280].map((x) => [x, keep.filter((b) => b.x > x && b.x < x + 100).length])), 'z', JSON.stringify([-300, -200, -100, -50, 0, 50, 100].map((z) => [z, keep.filter((b) => b.z > z && b.z < z + (z < -50 ? 100 : 50)).length])))
