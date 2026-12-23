import * as THREE from 'three'
import { breath } from './night'

/** The Buddha, modelled as one continuous form: rounded shapes run together the way clay is, and then a skin
 * is laid over it. Metres; he sits on y = 0 and faces +z. */

export type V = [number, number, number]
export const ball = (x: number, y: number, z: number, c: V, r: V) => { const a = (x - c[0]) / r[0], b = (y - c[1]) / r[1], d = (z - c[2]) / r[2], k = Math.sqrt(a * a + b * b + d * d), g = Math.sqrt((a / r[0]) ** 2 + (b / r[1]) ** 2 + (d / r[2]) ** 2); return g < 1e-6 ? -Math.min(...r) : (k * (k - 1)) / g }
export const limb = (x: number, y: number, z: number, a: V, b: V, r: number, q: number) => { const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], px = x - a[0], py = y - a[1], pz = z - a[2], h = Math.max(0, Math.min(1, (px * ux + py * uy + pz * uz) / (ux * ux + uy * uy + uz * uz))); return Math.hypot(px - ux * h, py - uy * h, pz - uz * h) - (r + (q - r) * h) }
export const join = (a: number, b: number, k: number) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25 }
const smooth = (a: number, b: number, v: number) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t) }

function body(x: number, y: number, z: number) {
  const m = Math.abs(x)
  // seated: broad knees, the robe drawn across the shins
  let d = ball(x, y, z, [0, 1.5, 1.6], [6.6, 1.75, 4.3])
  d = join(d, limb(m, y, z, [2.4, 2.3, -0.4], [7.3, 1.75, 2.6], 2.15, 1.7), 1.2)
  d = join(d, limb(m, y, z, [7.2, 1.6, 2.7], [1.2, 1.7, 5.0], 1.6, 1.25), 0.9)
  d = join(d, ball(x, y, z, [0, 3.4, -0.4], [4.9, 3.2, 3.3]), 1.4)
  d = join(d, ball(x, y, z, [0, 6.6, 0.1], [3.9, 3.9, 2.9]), 1.6)
  d = join(d, ball(x, y, z, [0, 10.1, -0.1], [4.7, 3.9, 2.8]), 1.6)
  d = join(d, limb(m, y, z, [0.5, 12.5, -0.3], [4.5, 11.9, -0.3], 1.5, 1.75), 1.4)
  // the left arm comes down, and the hand lies open in his lap
  let a = limb(x, y, z, [5.4, 11.5, -0.3], [6.9, 6.4, 0.7], 1.85, 1.6)
  a = join(a, limb(x, y, z, [6.9, 6.3, 0.8], [2.8, 4.1, 4.4], 1.6, 1.0), 0.9)
  // the right is raised
  a = Math.min(a, join(limb(x, y, z, [-5.4, 11.5, -0.3], [-6.9, 6.6, 1.3], 1.85, 1.6), limb(x, y, z, [-6.9, 6.6, 1.4], [-5.5, 10.0, 4.9], 1.55, 0.95), 0.9))
  a = join(a, ball(x, y, z, [6.6, 5.2, 0.9], [1.7, 2.6, 1.9]), 1.2) // sleeves
  a = join(a, ball(x, y, z, [-6.9, 5.4, 1.2], [1.6, 2.5, 1.9]), 1.2)
  d = join(d, a, 0.55)
  // folds: they fall from the left shoulder across him, and in rings over the legs
  const cloth = 1 - smooth(-0.6, 0.6, 10.4 - Math.abs(x + 0.3) * 1.55 - (12.9 - y) * 1.1) * smooth(0.8, 1.8, z) * smooth(7.4, 8.4, y)
  const over = Math.hypot(x - 4.4, (y - 13.4) * 1.05, z * 0.5), rings = Math.hypot(m - 7.4, (y - 1.5) * 1.6, z - 2.8), low = smooth(5.2, 3.6, y)
  d -= cloth * (0.13 * (1 - low) * Math.pow(0.5 + 0.5 * Math.sin(over * 5.0), 3) + 0.12 * low * Math.pow(0.5 + 0.5 * Math.sin(rings * 4.6), 3)) * smooth(-3.4, -1.0, z)
  // hands
  let h = ball(x, y, z, [-5.35, 11.3, 5.15], [0.98, 1.2, 0.48])
  for (let i = 0; i < 4; i++) { const q = -6.05 + i * 0.46; h = join(h, limb(x, y, z, [q, 12.0, 5.2], [q - 0.05 + i * 0.02, 13.6 + [0, 0.32, 0.36, 0.05][i], 5.05], 0.27, 0.2), 0.14) }
  h = join(h, limb(x, y, z, [-4.55, 11.1, 5.3], [-4.1, 12.4, 5.55], 0.3, 0.21), 0.3)
  h = Math.min(h, ball(x, y, z, [1.9, 4.05, 5.0], [1.25, 0.45, 1.0])); for (let i = 0; i < 4; i++) h = join(h, limb(x, y, z, [1.0, 4.15, 4.5 + i * 0.42], [-0.6, 4.3, 4.6 + i * 0.42], 0.26, 0.19), 0.14)
  h = join(h, limb(x, y, z, [1.9, 4.2, 4.2], [0.9, 4.75, 4.0], 0.28, 0.2), 0.25)
  d = join(d, h, 0.3)
  return join(d, limb(x, y, z, [0, 12.6, -0.1], [0, 15.4, 0.2], 1.75, 1.5), 0.8)
}

function head(x: number, y: number, z: number) {
  const m = Math.abs(x)
  let d = ball(x, y, z, [0, 17.2, 0.25], [2.2, 2.9, 2.45])
  d = join(d, ball(x, y, z, [0, 15.75, 0.75], [1.65, 1.25, 1.75]), 1.0) // jaw and cheeks
  d = join(d, ball(m, y, z, [1.05, 16.35, 1.5], [0.8, 0.85, 0.8]), 0.7)
  d = join(d, ball(x, y, z, [0, 15.02, 2.15], [0.55, 0.42, 0.42]), 0.45)
  // brow, eyes nearly shut, nose, mouth
  d = join(d, limb(m, y, z, [0.34, 17.62, 2.52], [1.45, 17.72, 1.98], 0.13, 0.08), 0.28)
  d = -join(-d, ball(m, y, z, [0.86, 17.24, 2.66], [0.62, 0.24, 0.3]), 0.3)
  d = join(d, ball(m, y, z, [0.86, 17.2, 2.12], [0.6, 0.31, 0.42]), 0.07)
  d = join(d, limb(x, y, z, [0, 17.6, 2.5], [0, 16.62, 2.98], 0.2, 0.3), 0.22)
  d = join(d, ball(m, y, z, [0.27, 16.55, 2.72], [0.23, 0.18, 0.26]), 0.14)
  d = join(d, ball(x, y, z, [0, 15.98, 2.42], [0.72, 0.15, 0.28]), 0.09)
  d = join(d, ball(x, y, z, [0, 15.72, 2.4], [0.54, 0.17, 0.28]), 0.09)
  // long ears
  d = join(d, ball(m, y, z, [2.28, 16.75, 0.05], [0.3, 1.35, 0.62]), 0.2)
  d = join(d, ball(m, y, z, [2.22, 15.5, 0.2], [0.26, 0.62, 0.36]), 0.2)
  // hair, in small curls, and the rise on the crown
  const line = 18.35 + 0.18 * Math.cos(x * 1.3) - smooth(1.2, -0.6, z) * 1.9
  let hair = join(ball(x, y, z, [0, 17.75, -0.05], [2.42, 2.75, 2.5]), ball(x, y, z, [0, 20.2, -0.2], [1.3, 1.15, 1.3]), 0.55)
  const v = Math.acos(Math.max(-1, Math.min(1, (y - 17.6) / Math.hypot(x, y - 17.6, z)))), row = Math.floor(v * 7.5), u = Math.atan2(x, z) * Math.max(3, Math.round(Math.sin((row + 0.5) / 7.5) * 24)) / 6.2832 * 1 + (row % 2) * 0.5
  hair -= 0.16 * Math.max(0, 1 - 2.1 * Math.hypot(u - Math.floor(u) - 0.5, v * 7.5 - row - 0.5))
  hair = Math.max(hair, line - y)
  d = join(d, hair, 0.06)
  return join(d, limb(x, y, z, [0, 13.6, 0], [0, 15.6, 0.2], 1.65, 1.5), 0.6)
}

/** Lay a skin over a form, in cells of one size. Cells far from the surface are skipped in blocks. */
export async function skin(f: (x: number, y: number, z: number) => number, lo: V, hi: V, s: number) {
  const n = [0, 1, 2].map((i) => Math.ceil((hi[i] - lo[i]) / s) + 1), [X, Y, Z] = n, B = 6, val = new Float32Array(X * Y * Z).fill(9)
  let since = performance.now()
  for (let k = 0; k < Z; k += B) for (let j = 0; j < Y; j += B) {
    for (let i = 0; i < X; i += B) {
      const far = f(lo[0] + (i + B / 2) * s, lo[1] + (j + B / 2) * s, lo[2] + (k + B / 2) * s)
      const some = Math.abs(far) < B * s * 1.35 + 0.35
      for (let c = k; c < Math.min(Z, k + B); c++) for (let b = j; b < Math.min(Y, j + B); b++) for (let a = i; a < Math.min(X, i + B); a++) val[a + X * (b + Y * c)] = some ? f(lo[0] + a * s, lo[1] + b * s, lo[2] + c * s) : far
    }
    if (performance.now() - since > 14) { await breath(); since = performance.now() }
  }
  const at = new Int32Array(X * Y * Z).fill(-1), pos: number[] = [], idx: number[] = []
  for (let c = 0; c < Z - 1; c++) for (let b = 0; b < Y - 1; b++) for (let a = 0; a < X - 1; a++) {
    const o = a + X * (b + Y * c)
    let px = 0, py = 0, pz = 0, m = 0
    const edge = (i: number, j: number, k: number, axis: number) => {
      const p = o + i + X * (j + Y * k), q = p + (axis === 0 ? 1 : axis === 1 ? X : X * Y), v = val[p], w = val[q]
      if (v < 0 === w < 0) return
      const t = v / (v - w); px += i + (axis === 0 ? t : 0); py += j + (axis === 1 ? t : 0); pz += k + (axis === 2 ? t : 0); m++
    }
    for (const i of [0, 1]) for (const j of [0, 1]) { edge(0, i, j, 0); edge(i, 0, j, 1); edge(i, j, 0, 2) }
    if (m) { at[o] = pos.length / 3; pos.push(lo[0] + (a + px / m) * s, lo[1] + (b + py / m) * s, lo[2] + (c + pz / m) * s) }
  }
  for (let c = 1; c < Z - 1; c++) for (let b = 1; b < Y - 1; b++) for (let a = 1; a < X - 1; a++) {
    const o = a + X * (b + Y * c), v = val[o] < 0
    const face = (q: number, u: number, w: number) => { if (v === val[q] < 0) return; const A = at[o], P = at[o - u], C = at[o - u - w], D = at[o - w]; if (A < 0 || P < 0 || C < 0 || D < 0) return; if (v) idx.push(A, P, C, A, C, D); else idx.push(A, C, P, A, D, C) }
    face(o + 1, X, X * Y); face(o + X, X * Y, 1); face(o + X * Y, 1, X)
  }
  await breath()
  const nor = new Float32Array(pos.length), e = s * 0.6
  for (let i = 0; i < pos.length; i += 3) {
    const x = pos[i], y = pos[i + 1], z = pos[i + 2], a = f(x + e, y, z) - f(x - e, y, z), b = f(x, y + e, z) - f(x, y - e, z), c = f(x, y, z + e) - f(x, y, z - e), l = Math.hypot(a, b, c) || 1
    nor[i] = a / l; nor[i + 1] = b / l; nor[i + 2] = c / l
    if (i % 3000 === 0 && performance.now() - since > 14) { await breath(); since = performance.now() }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setIndex(idx)
  return g
}

export const buddha = async () => [await skin(body, [-10.2, -0.6, -4.6], [10.2, 15.2, 7.6], 0.17), await skin(head, [-3.1, 14.2, -3.2], [3.1, 21.9, 3.8], 0.085)]
