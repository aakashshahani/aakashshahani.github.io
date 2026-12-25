// How the light falls in the flat, worked out once on this machine: node scripts/flat-light.mjs [rays]
// It reads the shapes of src/station/flatshape.ts, follows rays of light from the lamps, the coves, the windows and the television
// and three times back from every surface, and writes two small grey pictures: public/station/flat_light.webp for the large
// flat pieces, flat_dots.webp for the corners of everything else. Each has four parts: coves, standing lamps, windows, television.
// Run it again after any change to the shapes, and put the numbers it prints into LIGHT in src/station/flatplan.ts.
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads'
import { availableParallelism } from 'node:os'
import { furnish, lay, lit, SHEET, GLOW, SHADE } from '../src/station/flatshape.ts'

// the last are the brightest spots that may be thrown back: a few dots next to a lamp would leave sparks all over the walls
const G = 4, EPS = 0.0015, CLAMP = [1.6, 1.6, 1.0, 0.5]
/** the light that is written as white, for each of the four */
const MOST = [1.0, 1.0, 0.6, 0.25]

function tree(P, count) { // boxes within boxes round the triangles
  const box = new Float32Array(count * 6), mid = new Float32Array(count * 3), order = new Uint32Array(count).map((_, i) => i)
  for (let i = 0; i < count; i++) for (let a = 0; a < 3; a++) { const v = [P[i * 9 + a], P[i * 9 + 3 + a], P[i * 9 + 6 + a]]; box[i * 6 + a] = Math.min(...v); box[i * 6 + 3 + a] = Math.max(...v); mid[i * 3 + a] = (box[i * 6 + a] + box[i * 6 + 3 + a]) / 2 }
  const nodes = []
  const make = (from, to) => {
    const id = nodes.length, b = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9], c = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]; nodes.push(null)
    for (let k = from; k < to; k++) { const t = order[k]; for (let a = 0; a < 3; a++) { b[a] = Math.min(b[a], box[t * 6 + a]); b[a + 3] = Math.max(b[a + 3], box[t * 6 + 3 + a]); c[a] = Math.min(c[a], mid[t * 3 + a]); c[a + 3] = Math.max(c[a + 3], mid[t * 3 + a]) } }
    if (to - from <= 4) { nodes[id] = [...b, from, to - from]; return id }
    let best = [Infinity, 0, 0]
    for (let a = 0; a < 3; a++) {
      const w = c[a + 3] - c[a]; if (w < 1e-6) continue
      const N = 16, bins = Array.from({ length: N }, () => [0, 1e9, 1e9, 1e9, -1e9, -1e9, -1e9])
      for (let k = from; k < to; k++) { const t = order[k], q = bins[Math.min(N - 1, Math.floor(((mid[t * 3 + a] - c[a]) / w) * N))]; q[0]++; for (let j = 0; j < 3; j++) { q[1 + j] = Math.min(q[1 + j], box[t * 6 + j]); q[4 + j] = Math.max(q[4 + j], box[t * 6 + 3 + j]) } }
      const run = (list) => { const r = [0, 1e9, 1e9, 1e9, -1e9, -1e9, -1e9]; return list.map((q) => { r[0] += q[0]; for (let j = 1; j < 4; j++) { r[j] = Math.min(r[j], q[j]); r[j + 3] = Math.max(r[j + 3], q[j + 3]) } const d = [r[4] - r[1], r[5] - r[2], r[6] - r[3]]; return r[0] ? r[0] * (d[0] * d[1] + d[1] * d[2] + d[2] * d[0]) : 0 }) }
      const l = run(bins), r = run([...bins].reverse()).reverse()
      for (let s = 1; s < N; s++) if (l[s - 1] && r[s] && l[s - 1] + r[s] < best[0]) best = [l[s - 1] + r[s], a, c[a] + (w * s) / N]
    }
    let cut = (from + to) >> 1
    if (best[0] < Infinity) { const [, a, at] = best; let i = from, j = to - 1; while (i <= j) { if (mid[order[i] * 3 + a] < at) i++; else { const t = order[i]; order[i] = order[j]; order[j--] = t } } if (i > from && i < to) cut = i }
    make(from, cut); const r = make(cut, to); nodes[id] = [...b, r, 0]; return id
  }
  make(0, count)
  return { nodes: Float32Array.from(nodes.flat()), order }
}

if (isMainThread) {
  const t0 = Date.now(), f = furnish(), parts = [f.still, f.floor, f.door, f.fridge], size = lay(parts), { all, dots } = lit(parts, size.h), total = SHEET * size.h + dots
  const share = (T, n) => new T(new SharedArrayBuffer(n * T.BYTES_PER_ELEMENT))
  // the triangles that stop light, each with where its own light is kept
  const tri = [], own = [], look = []
  for (const { shape: s, at } of all) for (let i = 0; i < s.i.length; i += 3) {
    const v = [s.i[i], s.i[i + 1], s.i[i + 2]], kind = s.k[v[0] * 4]; if (kind === GLOW || kind === SHADE) continue
    const p = v.map((j) => [s.p[j * 3], s.p[j * 3 + 1], s.p[j * 3 + 2]]), n = [0, 1, 2].map((a) => s.n[v[0] * 3 + a] + s.n[v[1] * 3 + a] + s.n[v[2] * 3 + a])
    const e = [0, 1, 2].map((a) => p[1][a] - p[0][a]), g = [0, 1, 2].map((a) => p[2][a] - p[0][a]), c = [e[1] * g[2] - e[2] * g[1], e[2] * g[0] - e[0] * g[2], e[0] * g[1] - e[1] * g[0]]
    if (Math.hypot(...c) < 1e-9) continue
    tri.push(...p.flat()); for (const j of v) { const x = at[j * 2], y = at[j * 2 + 1]; own.push(x < 0 ? x : x * SHEET, y * size.h) }
    const o = v[0] * 3; look.push(Math.min(0.86, 0.2126 * s.c[o] + 0.7152 * s.c[o + 1] + 0.0722 * s.c[o + 2]) * (kind === 9 || kind === 10 ? 2.2 : 1) + (kind === 9 ? 0.08 : 0), c[0] * n[0] + c[1] * n[1] + c[2] * n[2] > 0 ? 1 : -1)
  }
  const count = look.length / 2, T = tree(Float32Array.from(tri), count)
  const TRI = share(Float32Array, count * 9), OWN = share(Float32Array, count * 6), LOOK = share(Float32Array, count * 2), NODES = share(Float32Array, T.nodes.length)
  for (let k = 0; k < count; k++) { const o = T.order[k]; for (let j = 0; j < 9; j++) TRI[k * 9 + j] = tri[o * 9 + j]; for (let j = 0; j < 6; j++) OWN[k * 6 + j] = own[o * 6 + j]; LOOK[k * 2] = look[o * 2]; LOOK[k * 2 + 1] = look[o * 2 + 1] }
  NODES.set(T.nodes)
  // the points to be lit
  const AT = share(Float32Array, total * 6), USE = share(Uint8Array, total), DIRECT = share(Float32Array, total * G), BACK = share(Float32Array, total * G), NEXT = share(Float32Array, total * G)
  const charts = parts.flatMap((s) => s.charts)
  for (const c of charts) for (let y = 0; y < c.h; y++) for (let x = 0; x < c.w; x++) {
    const i = (c.y + y) * SHEET + c.x + x, u = Math.min(1 - 0.2 / c.w, Math.max(0.2 / c.w, x / (c.w - 1))), v = Math.min(1 - 0.2 / c.h, Math.max(0.2 / c.h, y / (c.h - 1)))
    for (let a = 0; a < 3; a++) { AT[i * 6 + a] = c.a[a] + c.u[a] * u + c.r[a] * v + c.n[a] * EPS; AT[i * 6 + 3 + a] = c.n[a] } USE[i] = 1
  }
  for (const { shape: s, at } of all) {
    // drawn in a little from the edge, towards the middle of what the corner belongs to
    const mid = new Float32Array(s.v * 4); for (let i = 0; i < s.i.length; i += 3) for (let j = 0; j < 3; j++) { const v = s.i[i + j]; for (let q = 0; q < 3; q++) { const w = s.i[i + q]; for (let a = 0; a < 3; a++) mid[v * 4 + a] += s.p[w * 3 + a]; mid[v * 4 + 3]++ } }
    for (let j = 0; j < s.v; j++) if (at[j * 2] < 0) {
      const i = SHEET * size.h - 1 - at[j * 2], m = mid[j * 4 + 3] || 1, to = [0, 1, 2].map((a) => (mid[j * 4 + 3] ? mid[j * 4 + a] / m : s.p[j * 3 + a]) - s.p[j * 3 + a]), out = to[0] * s.n[j * 3] + to[1] * s.n[j * 3 + 1] + to[2] * s.n[j * 3 + 2]; for (let a = 0; a < 3; a++) to[a] -= out * s.n[j * 3 + a] // along the surface, never into it
      const l = Math.hypot(...to) || 1, k = Math.min(0.012, l * 0.2) / l
      for (let a = 0; a < 3; a++) { AT[i * 6 + a] = s.p[j * 3 + a] + to[a] * k + s.n[j * 3 + a] * 0.005; AT[i * 6 + 3 + a] = s.n[j * 3 + a] } USE[i] = 2
    }
  }
  const rays = Number(process.argv[2] ?? 128), n = Math.max(1, availableParallelism() - 3), crew = Array.from({ length: n }, () => new Worker(new URL(import.meta.url), { workerData: { TRI, OWN, LOOK, NODES, AT, USE, DIRECT, BACK, NEXT, lights: f.lights, sheet: size.h * SHEET, rays } }))
  const pass = (what) => new Promise((done) => { let next = 0, left = n; const step = 3000; for (const w of crew) { const more = () => { if (next >= total) { w.off('message', more); if (!--left) done(); return } w.postMessage({ what, from: next, to: Math.min(total, next + step) }); next += step }; w.on('message', more); more() } })
  console.log('triangles', count, 'points', USE.reduce((a, b) => a + (b ? 1 : 0), 0), 'sheet', SHEET, size.h, 'dots', dots)
  await pass('direct'); console.log('direct', ((Date.now() - t0) / 1000).toFixed(0) + ' s')
  smooth(DIRECT, 0.12); for (const k of [1, 2]) smooth(DIRECT, k * 0.1 + 0.05, [0, 2])
  for (let b = 0; b < 3; b++) { await pass('gather'); BACK.set(NEXT); smooth(BACK); console.log('back', b + 1, ((Date.now() - t0) / 1000).toFixed(0) + ' s') }
  for (const w of crew) void w.terminate()

  /** Take the grain out of what was gathered, inside each chart, and fill in what lies inside something from what lies beside it. */
  function smooth(E, sharp = 0.25, some = [0, 1, 2, 3]) {
    const tmp = new Float32Array(E.length)
    for (const c of charts) {
      const at = (x, y) => (c.y + y) * SHEET + c.x + x
      for (let turn = 0; turn < 60; turn++) { let holes = 0; const fix = []; for (let y = 0; y < c.h; y++) for (let x = 0; x < c.w; x++) { const i = at(x, y); if (USE[i] !== 3) continue; holes++; let m = 0; const v = new Float32Array(G * 2); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (x + a >= 0 && x + a < c.w && y + b >= 0 && y + b < c.h && USE[at(x + a, y + b)] === 1) { m++; for (let g = 0; g < G; g++) { v[g] += BACK[at(x + a, y + b) * G + g]; v[G + g] += DIRECT[at(x + a, y + b) * G + g] } } if (m) fix.push([i, v, m]) } for (const [i, v, m] of fix) { for (let g = 0; g < G; g++) { BACK[i * G + g] = v[g] / m; DIRECT[i * G + g] = v[G + g] / m } USE[i] = 1 } if (!holes || !fix.length) break }
      for (const [dx, dy] of sharp > 0.2 ? [[1, 0], [0, 1], [2, 0], [0, 2], [4, 0], [0, 4]] : [[1, 0], [0, 1], [2, 0], [0, 2]]) {
        for (let y = 0; y < c.h; y++) for (let x = 0; x < c.w; x++) { const i = at(x, y); for (const g of some) { const mid = E[i * G + g]; let s = 0, w = 0; for (let k = -2; k <= 2; k++) { const X = x + dx * k, Y = y + dy * k; if (X < 0 || Y < 0 || X >= c.w || Y >= c.h) continue; const v = E[at(X, Y) * G + g], q = Math.exp(-k * k * 0.35) * Math.exp(-(((v - mid) / (sharp * mid + 1e-5)) ** 2)); s += v * q; w += q } tmp[i * G + g] = s / w } }
        for (let y = 0; y < c.h; y++) for (let x = 0; x < c.w; x++) for (const g of some) E[at(x, y) * G + g] = tmp[at(x, y) * G + g]
      }
    }
  }
  const sum = (i, g) => DIRECT[i * G + g] + BACK[i * G + g]
  for (let g = 0; g < G; g++) { const v = []; for (let i = 0; i < total; i += 7) if (USE[i]) v.push(sum(i, g)); v.sort((a, b) => a - b); console.log('light', g, 'middle', v[v.length >> 1].toFixed(4), '99.5%', v[Math.floor(v.length * 0.995)].toFixed(3), 'written as white', MOST[g]) }
  // spread the edge of every chart one dot outwards, then write
  const code = (e, g) => Math.round(255 * Math.sqrt(Math.min(1, Math.max(0, e / MOST[g]))))
  const { default: sharp } = await import('sharp'), out = Buffer.alloc(SHEET * 2 * size.h * 2)
  for (const c of charts) for (let y = -1; y <= c.h; y++) for (let x = -1; x <= c.w; x++) { const i = (c.y + Math.min(c.h - 1, Math.max(0, y))) * SHEET + c.x + Math.min(c.w - 1, Math.max(0, x)); for (let g = 0; g < G; g++) { const X = c.x + x + (g & 1) * SHEET, Y = c.y + y + (g >> 1) * size.h; if (c.x + x >= 0 && c.x + x < SHEET && c.y + y >= 0 && c.y + y < size.h) out[Y * SHEET * 2 + X] = code(sum(i, g), g) } }
  const to = process.env.FLAT_OUT ?? 'public/station'
  await sharp(out, { raw: { width: SHEET * 2, height: size.h * 2, channels: 1 } }).webp({ quality: 92, effort: 6 }).toFile(`${to}/flat_light.webp`)
  const W = 256, H = Math.ceil(dots / W), d = Buffer.alloc(W * H * 4)
  for (let j = 0; j < dots; j++) for (let g = 0; g < G; g++) d[(Math.floor(j / W) + (g >> 1) * H) * W * 2 + (j % W) + (g & 1) * W] = code(sum(SHEET * size.h + j, g), g)
  await sharp(d, { raw: { width: W * 2, height: H * 2, channels: 1 } }).webp({ lossless: true, effort: 6 }).toFile(`${to}/flat_dots.webp`)
  console.log(`LIGHT = { high: ${size.h}, dots: ${dots}, charts: ${charts.length} }`, ((Date.now() - t0) / 1000).toFixed(0) + ' s')
} else {
  const { TRI, OWN, LOOK, NODES, AT, USE, DIRECT, BACK, NEXT, lights, sheet, rays } = workerData, stack = new Int32Array(96)
  let hitU = 0, hitV = 0
  /** The nearest triangle along a ray, or -1. `any`: whether there is one at all. */
  const cast = (ox, oy, oz, dx, dy, dz, far, any) => {
    const ix = 1 / (dx || 1e-12), iy = 1 / (dy || 1e-12), iz = 1 / (dz || 1e-12); let top = 0, best = far, hit = -1; stack[top++] = 0
    while (top) {
      const id = stack[--top], b = id * 8
      let a0 = (NODES[b] - ox) * ix, a1 = (NODES[b + 3] - ox) * ix, lo = a0 < a1 ? a0 : a1, hi = a0 < a1 ? a1 : a0
      a0 = (NODES[b + 1] - oy) * iy; a1 = (NODES[b + 4] - oy) * iy; if (a0 > a1) { const q = a0; a0 = a1; a1 = q } if (a0 > lo) lo = a0; if (a1 < hi) hi = a1
      a0 = (NODES[b + 2] - oz) * iz; a1 = (NODES[b + 5] - oz) * iz; if (a0 > a1) { const q = a0; a0 = a1; a1 = q } if (a0 > lo) lo = a0; if (a1 < hi) hi = a1
      if (hi < lo - 1e-7 || hi < 0 || lo > best) continue
      const n = NODES[b + 7], first = NODES[b + 6]
      if (!n) { stack[top++] = first; stack[top++] = id + 1; continue }
      for (let k = first; k < first + n; k++) {
        const o = k * 9, x = TRI[o], y = TRI[o + 1], z = TRI[o + 2], e1 = TRI[o + 3] - x, e2 = TRI[o + 4] - y, e3 = TRI[o + 5] - z, f1 = TRI[o + 6] - x, f2 = TRI[o + 7] - y, f3 = TRI[o + 8] - z
        const p1 = dy * f3 - dz * f2, p2 = dz * f1 - dx * f3, p3 = dx * f2 - dy * f1, det = e1 * p1 + e2 * p2 + e3 * p3; if (det > -1e-12 && det < 1e-12) continue
        const v = 1 / det, s1 = ox - x, s2 = oy - y, s3 = oz - z, u = (s1 * p1 + s2 * p2 + s3 * p3) * v; if (u < -1e-6 || u > 1.000001) continue
        const q1 = s2 * e3 - s3 * e2, q2 = s3 * e1 - s1 * e3, q3 = s1 * e2 - s2 * e1, w = (dx * q1 + dy * q2 + dz * q3) * v; if (w < -1e-6 || u + w > 1.000001) continue
        const t = (f1 * q1 + f2 * q2 + f3 * q3) * v; if (t < 1e-5 || t >= best) continue
        if (any) return k; best = t; hit = k; hitU = u; hitV = w; back = det * LOOK[k * 2 + 1] < 0
      }
    }
    return hit
  }
  let back = false
  const noise = (i, s) => { const x = Math.sin(i * 12.9898 + s * 78.233) * 43758.5453; return x - Math.floor(x) }
  const many = lights.map((l) => (l.lamp ? 6 : l.group === 2 ? 49 : l.group === 3 ? 9 : l.u.map(Math.abs).reduce((a, b) => a + b) > 0.1 ? 42 : 11))
  const direct = (i) => {
    const o = i * 6, x = AT[o], y = AT[o + 1], z = AT[o + 2], nx = AT[o + 3], ny = AT[o + 4], nz = AT[o + 5]
    for (let k = 0; k < lights.length; k++) {
      const l = lights[k], n = many[k], c = l.lamp ?? l.at, j = noise(i, k + 1), j2 = noise(i, k + 51); let sum = 0
      if (l.lamp) {
        for (let s = 0; s < n; s++) {
          const a = (s + j) / n * 6.283, r = 0.035, qx = c[0] + Math.cos(a) * r, qy = c[1] + (s % 2 ? 0.03 : -0.03), qz = c[2] + Math.sin(a) * r, dx = qx - x, dy = qy - y, dz = qz - z, d2 = dx * dx + dy * dy + dz * dz, d = Math.sqrt(d2), cos = (dx * nx + dy * ny + dz * nz) / d
          if (cos <= 0) continue
          const up = Math.abs(dy) / d, lit = Math.min(1, Math.max(0, (up - 0.55) / 0.16)), g = 0.2 + 0.8 * lit * lit * (3 - 2 * lit)
          if (cast(x, y, z, dx / d, dy / d, dz / d, Math.max(0.01, d - l.r * 0.5), true) < 0) sum += (cos * g) / (d2 + 0.01)
        }
      } else {
        const L = Math.hypot(...l.u), W = Math.hypot(...l.v), rows = l.group > 1 ? Math.round(Math.sqrt(n)) : 1, cols = n / rows; let seen = 0
        for (let s = 0; s < n; s++) {
          // spread over the whole of it from the first few on, so that a lamp in another room is found out early
          const q = (s * (n === 42 ? 11 : n === 49 ? 10 : n === 11 ? 3 : 2)) % n; if (s === 14 && !seen) break
          const a = (((q % cols) + j) / cols) * 2 - 1, b = ((Math.floor(q / cols) + (rows > 1 ? j2 : (j2 + s * 0.618034) % 1)) / rows) * 2 - 1
          const dx = c[0] + l.u[0] * a + l.v[0] * b - x, dy = c[1] + l.u[1] * a + l.v[1] * b - y, dz = c[2] + l.u[2] * a + l.v[2] * b - z, d2 = dx * dx + dy * dy + dz * dz, d = Math.sqrt(d2), cos = (dx * nx + dy * ny + dz * nz) / d, out = -(dx * l.n[0] + dy * l.n[1] + dz * l.n[2]) / d
          if (cos <= 0 || out <= 0) continue
          if (cast(x, y, z, dx / d, dy / d, dz / d, d - 0.004, true) < 0) { seen++; sum += (cos * out) / (d2 + Math.min(0.02, L * W)) }
        }
      }
      if (sum) DIRECT[i * G + l.group] += (l.power * sum) / n
    }
  }
  const acc = new Float64Array(G)
  const gather = (i) => {
    const o = i * 6, x = AT[o], y = AT[o + 1], z = AT[o + 2], nx = AT[o + 3], ny = AT[o + 4], nz = AT[o + 5], dot = i >= sheet, n = dot ? rays * 2 : rays
    // corners all use the same rays, so that what is left of the grain is the same from one to the next
    const j = dot ? 0.31 : noise(i, 3), j2 = dot ? 0.77 : noise(i, 9), s = nz >= 0 ? 1 : -1, a = -1 / (s + nz), b = nx * ny * a, tx = 1 + s * nx * nx * a, ty = s * b, tz = -s * nx, bx = b, by = s + ny * ny * a, bz = -ny
    acc.fill(0); let wrong = 0
    for (let k = 0; k < n; k++) {
      const u = (k + 0.5) / n, h = ((k * 0.61803398875 + j) % 1) * 6.28318, r = Math.sqrt((u + j2 / n) % 1), c = Math.cos(h) * r, e = Math.sin(h) * r, m = Math.sqrt(Math.max(0, 1 - r * r))
      const t = cast(x, y, z, tx * c + bx * e + nx * m, ty * c + by * e + ny * m, tz * c + bz * e + nz * m, 40, false); if (t < 0) continue
      if (back) { wrong++; continue }
      const w = t * 6, u0 = OWN[w], v0 = 1 - hitU - hitV, rho = LOOK[t * 2]
      if (u0 < 0) { for (const [q, f] of [[u0, v0], [OWN[w + 2], hitU], [OWN[w + 4], hitV]]) { if (q >= 0) continue; const d = (sheet - 1 - q) * G; for (let g = 0; g < G; g++) acc[g] += rho * f * Math.min(CLAMP[g], DIRECT[d + g] + BACK[d + g]) } }
      else { const px = Math.floor(u0 * v0 + OWN[w + 2] * hitU + OWN[w + 4] * hitV), py = Math.floor(OWN[w + 1] * v0 + OWN[w + 3] * hitU + OWN[w + 5] * hitV), d = (py * SHEET + px) * G; for (let g = 0; g < G; g++) acc[g] += rho * Math.min(CLAMP[g], DIRECT[d + g] + BACK[d + g]) }
    }
    if (!dot && wrong > n * 0.4) USE[i] = 3
    for (let g = 0; g < G; g++) NEXT[i * G + g] = acc[g] / Math.max(1, n - (dot ? wrong * 0.5 : 0))
  }
  parentPort.on('message', ({ what, from, to }) => { const go = what === 'direct' ? direct : gather; for (let i = from; i < to; i++) if (USE[i]) go(i); parentPort.postMessage(1) })
}
