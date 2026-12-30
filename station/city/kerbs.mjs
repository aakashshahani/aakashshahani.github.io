// node station/city/kerbs.mjs <public/city> <out.json> : the edge of the pavement, a hand's breadth in, as lines, for whatever stands along it
import { readFileSync, writeFileSync } from 'fs'
import { gunzipSync } from 'zlib'
const [from, to] = process.argv.slice(2), X = -560, Z = -160, W = 4608, D = 1504, IN = -0.32
const b = gunzipSync(readFileSync(`${from}/mask.gz`)), f = new Float32Array(W * D); for (let j = 0; j < D; j++) for (let i = 0, v = 0; i < W; i++) { v = (v + b[j * W + i]) & 255; f[j * W + i] = ((v - 128) / 127) * 4 - IN }
// marching squares; every crossing of a cell's side has a number, so that the pieces find each other
const next = new Map(), at = new Map(), add = (a, b) => { for (const [p, q] of [[a, b], [b, a]]) { const l = next.get(p); if (l) l.push(q); else next.set(p, [q]) } }
for (let j = 0; j < D - 1; j++) for (let i = 0; i < W - 1; i++) {
  const v = [f[j * W + i], f[j * W + i + 1], f[(j + 1) * W + i + 1], f[(j + 1) * W + i]], c = []
  const side = [[0, 1, 0, 0, 1, 0], [1, 2, 1, 0, 0, 1], [3, 2, 0, 1, 1, 0], [0, 3, 0, 0, 0, 1]]
  side.forEach(([p, q, dx, dz, ux, uz]) => { if (v[p] > 0 === v[q] > 0) return; const k = v[p] / (v[p] - v[q]), id = ((j + dz) * W + i + dx) * 2 + uz; at.set(id, [X + (i + dx + ux * k + 0.5) / 4, Z + (j + dz + uz * k + 0.5) / 4]); c.push(id) })
  if (c.length === 2) add(c[0], c[1])
}
const lines = [], done = new Set(), walk = (s) => { const l = [s]; done.add(s); for (let c = s; ;) { const n = next.get(c).find((q) => !done.has(q)); if (n === undefined) return l; done.add(n); l.push(n); c = n } }
for (const [id, n] of next) if (n.length === 1 && !done.has(id)) lines.push(walk(id)); for (const id of next.keys()) if (!done.has(id)) { const l = walk(id); l.push(l[0]); lines.push(l) }
const thin = (p, e) => { const keep = new Uint8Array(p.length); keep[0] = keep[p.length - 1] = 1; const go = (a, b) => { let m = -1, d = e; const [x, z] = p[a], ux = p[b][0] - x, uz = p[b][1] - z, l = Math.hypot(ux, uz) || 1e-9; for (let i = a + 1; i < b; i++) { const q = l < 1e-6 ? Math.hypot(p[i][0] - x, p[i][1] - z) : Math.abs((p[i][0] - x) * uz - (p[i][1] - z) * ux) / l; if (q > d) { d = q; m = i } } if (m > 0) { keep[m] = 1; go(a, m); go(m, b) } }; go(0, p.length - 1); return p.filter((_, i) => keep[i]) }
const out = []
for (const l of lines) {
  let p = l.map((id) => at.get(id)); const len = p.reduce((s, q, i) => (i ? s + Math.hypot(q[0] - p[i - 1][0], q[1] - p[i - 1][1]) : 0), 0); if (len < 10) continue
  for (let n = 0; n < 6; n++) p = p.map((q, i) => (i && i < p.length - 1 ? [(p[i - 1][0] + 2 * q[0] + p[i + 1][0]) / 4, (p[i - 1][1] + 2 * q[1] + p[i + 1][1]) / 4] : q))
  p = thin(p, 0.07).map(([x, z]) => [Math.round(x * 100) / 100, Math.round(z * 100) / 100])
  const near = p.filter(([x, z]) => x > -330 && x < 360 && z > -100 && z < 70); if (near.length > 1) out.push(p)
}
writeFileSync(to, JSON.stringify(out)); console.log(out.length, 'lines', out.reduce((s, l) => s + l.length, 0), 'points')
