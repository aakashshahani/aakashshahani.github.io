import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

/** The cars: five shapes that nobody makes, each drawn from sections along its length, like a boat, with rounded ends and a cabin laid
 * over it. Windows, lamps, grilles and the lines between the panels are drawn on that skin by its shader (paint.ts), so they follow
 * every curve. +x is ahead, y up, +z to the right, in metres; the wheels stand on y = 0. */

/** 0: as it is. 1: the car's own paint. 2: brighter under the brakes. 3: the cabin. 4: brake disc. 5: the hot end of the exhaust. 6: a second colour. 7: spokes. 8: spokes too fast to see */
type Paint = { c: string; rough?: number; metal?: number; glow?: number; flag?: number }
export const AXLES = [1.36, -1.30], WHEEL = 0.345, TRACK = 0.83, ARCH = 0.392

function dress(g: THREE.BufferGeometry, p: Paint) {
  const q = g.index ? g.toNonIndexed() : g, n = q.attributes.position.count, col = new THREE.Color(p.c), a = new Float32Array(n * 3), b = new Float32Array(n * 3), f = new Float32Array(n * 2)
  for (let i = 0; i < n; i++) { a.set([col.r, col.g, col.b], i * 3); b.set([p.rough ?? 0.4, p.metal ?? 0, p.glow ?? 0], i * 3); f[i * 2] = p.flag ?? 0 }
  q.setAttribute('color', new THREE.BufferAttribute(a, 3)); q.setAttribute('surf', new THREE.BufferAttribute(b, 3)); q.setAttribute('flag', new THREE.BufferAttribute(f, 2)); if (!q.attributes.uv) q.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2)); return q
}
/** a smooth line through (x, value) that does not swing past its points */
const curve = (v: number[][], k: number) => {
  const n = v.length, d: number[] = [], m: number[] = []; for (let i = 0; i < n - 1; i++) d.push((v[i + 1][k] - v[i][k]) / (v[i + 1][0] - v[i][0]))
  for (let i = 0; i < n; i++) m.push(i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : (3 * (d[i - 1] + d[i])) / ((2 * d[i] + d[i - 1]) / d[i] + (d[i] + 2 * d[i - 1]) / d[i - 1]) * (2 / 2))
  return (x: number) => { let i = 0; while (i < n - 2 && x > v[i + 1][0]) i++; const a = v[i], b = v[i + 1], l = b[0] - a[0], t = Math.min(1, Math.max(0, (x - a[0]) / l)), t2 = t * t, t3 = t2 * t; return (2 * t3 - 3 * t2 + 1) * a[k] + (t3 - 2 * t2 + t) * l * m[i] + (-2 * t3 + 3 * t2) * b[k] + (t3 - t2) * l * m[i + 1] }
}
/** a soft line through points of a section, `per` steps between two of them */
function bow(p: [number, number][], per: number) {
  const o: [number, number][] = [], at = (i: number) => p[Math.max(0, Math.min(p.length - 1, i))]
  for (let i = 0; i < p.length - 1; i++) { const a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2), t0 = 0, t1 = Math.sqrt(Math.hypot(b[0] - a[0], b[1] - a[1])) || 1e-3, t2 = t1 + (Math.sqrt(Math.hypot(c[0] - b[0], c[1] - b[1])) || 1e-3), t3 = t2 + (Math.sqrt(Math.hypot(d[0] - c[0], d[1] - c[1])) || 1e-3)
    for (let k = 0; k < per; k++) { const t = t1 + ((t2 - t1) * k) / per, q = [0, 1].map((j) => { const A1 = ((t1 - t) * a[j] + (t - t0) * b[j]) / (t1 - t0), A2 = ((t2 - t) * b[j] + (t - t1) * c[j]) / (t2 - t1), A3 = ((t3 - t) * c[j] + (t - t2) * d[j]) / (t3 - t2), B1 = ((t2 - t) * A1 + (t - t0) * A2) / (t2 - t0), B2 = ((t3 - t) * A2 + (t - t1) * A3) / (t3 - t1); return ((t2 - t) * B1 + (t - t1) * B2) / (t2 - t1) }); o.push(q as [number, number]) } }
  o.push(p[p.length - 1]); return o
}
type V3 = [number, number, number]
function skin(rows: V3[][], uvs?: [number, number][][]) {
  const pos: number[] = [], ix: number[] = [], uv: number[] = [], n = rows[0].length; for (const r of rows) for (const p of r) pos.push(...p)
  for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < n - 1; j++) { const a = i * n + j, b = a + n; ix.push(a, a + 1, b, b, a + 1, b + 1) }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); if (uvs) { for (const r of uvs) for (const p of r) uv.push(...p); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)) } g.setIndex(ix); g.computeVertexNormals(); return g
}

export interface Shape {
  /** along the car: x, floor, half width at the sill, at its widest, how high that is, half width at the shoulder, its height, height of the middle */
  hull: number[][]
  /** the glass and the roof: x, height, half width up there, half width where it meets the body */
  cabin: number[][]
  /** how far the ends curve back at their corners, and how far they bulge */
  nose: number; tail: number; bulge: number
  wing: 'lip' | 'tall' | 'low' | 'roof' | 'none'
}
export const SHAPES: Shape[] = [
  // the visitor's: low and wide at the hips, the tail turned up
  { hull: [
    [-2.10, 0.225, 0.74, 0.915, 0.655, 0.76, 0.925, 0.965], [-1.95, 0.19, 0.81, 0.955, 0.64, 0.775, 0.915, 0.940], [-1.65, 0.17, 0.865, 0.985, 0.625, 0.79, 0.912, 0.915], [-1.30, 0.14, 0.885, 0.995, 0.62, 0.79, 0.905, 0.905],
    [-0.85, 0.13, 0.885, 0.962, 0.60, 0.78, 0.850, 0.885], [-0.35, 0.13, 0.885, 0.920, 0.58, 0.77, 0.790, 0.855], [0.20, 0.13, 0.885, 0.908, 0.57, 0.768, 0.762, 0.830], [0.75, 0.13, 0.885, 0.928, 0.57, 0.775, 0.768, 0.800],
    [1.36, 0.14, 0.875, 0.972, 0.565, 0.775, 0.782, 0.742], [1.70, 0.15, 0.835, 0.945, 0.53, 0.735, 0.722, 0.680], [2.00, 0.165, 0.77, 0.885, 0.47, 0.67, 0.610, 0.592]],
    cabin: [[-1.86, 0.935, 0.44, 0.60], [-1.45, 1.025, 0.49, 0.675], [-1.0, 1.122, 0.515, 0.715], [-0.55, 1.195, 0.535, 0.735], [-0.12, 1.222, 0.55, 0.742], [0.25, 1.198, 0.56, 0.742], [0.62, 1.080, 0.585, 0.735], [1.0, 0.905, 0.61, 0.715], [1.22, 0.79, 0.60, 0.69]], nose: 0.40, tail: 0.17, bulge: 0.13, wing: 'lip' },
  // black: a wedge, the cabin far forward
  { hull: [
    [-2.12, 0.24, 0.78, 0.94, 0.66, 0.80, 0.885, 0.905], [-1.90, 0.20, 0.83, 0.975, 0.65, 0.80, 0.895, 0.905], [-1.30, 0.13, 0.885, 1.0, 0.62, 0.80, 0.900, 0.915], [-0.80, 0.12, 0.89, 0.955, 0.58, 0.785, 0.835, 0.90],
    [-0.25, 0.12, 0.89, 0.915, 0.53, 0.77, 0.765, 0.86], [0.35, 0.12, 0.885, 0.905, 0.51, 0.765, 0.715, 0.80], [0.90, 0.12, 0.88, 0.935, 0.52, 0.77, 0.715, 0.735], [1.36, 0.13, 0.87, 0.970, 0.53, 0.765, 0.725, 0.655], [1.75, 0.14, 0.83, 0.925, 0.46, 0.69, 0.600, 0.560], [2.06, 0.15, 0.76, 0.84, 0.36, 0.60, 0.455, 0.445]],
    cabin: [[-1.95, 0.905, 0.42, 0.56], [-1.40, 0.995, 0.46, 0.64], [-0.80, 1.095, 0.49, 0.70], [-0.30, 1.155, 0.515, 0.735], [0.10, 1.160, 0.53, 0.742], [0.45, 1.100, 0.555, 0.742], [0.95, 0.920, 0.59, 0.72], [1.45, 0.700, 0.60, 0.67]], nose: 0.52, tail: 0.12, bulge: 0.10, wing: 'low' },
  // blue: a long bonnet, a round back
  { hull: [
    [-2.08, 0.23, 0.72, 0.88, 0.62, 0.70, 0.800, 0.845], [-1.85, 0.23, 0.80, 0.935, 0.62, 0.75, 0.845, 0.875], [-1.30, 0.14, 0.87, 0.985, 0.62, 0.78, 0.885, 0.900], [-0.80, 0.13, 0.875, 0.945, 0.60, 0.77, 0.855, 0.895], [-0.25, 0.13, 0.875, 0.905, 0.60, 0.765, 0.815, 0.875],
    [0.35, 0.13, 0.875, 0.905, 0.60, 0.765, 0.800, 0.870], [0.85, 0.13, 0.87, 0.930, 0.60, 0.77, 0.805, 0.860], [1.36, 0.14, 0.865, 0.965, 0.59, 0.765, 0.805, 0.835], [1.80, 0.15, 0.83, 0.925, 0.56, 0.71, 0.755, 0.780], [2.08, 0.17, 0.78, 0.87, 0.51, 0.66, 0.675, 0.695]],
    cabin: [[-2.0, 0.86, 0.36, 0.50], [-1.60, 0.99, 0.44, 0.61], [-1.10, 1.125, 0.49, 0.69], [-0.65, 1.205, 0.52, 0.725], [-0.30, 1.225, 0.535, 0.735], [0.0, 1.195, 0.55, 0.735], [0.35, 1.065, 0.575, 0.725], [0.66, 0.915, 0.60, 0.71], [0.80, 0.85, 0.59, 0.69]], nose: 0.30, tail: 0.26, bulge: 0.11, wing: 'tall' },
  // white: an upright saloon with two doors
  { hull: [
    [-2.12, 0.23, 0.76, 0.905, 0.64, 0.80, 0.895, 0.930], [-1.90, 0.25, 0.82, 0.945, 0.64, 0.805, 0.905, 0.945], [-1.30, 0.15, 0.875, 0.985, 0.64, 0.81, 0.910, 0.950], [-0.80, 0.14, 0.88, 0.935, 0.64, 0.80, 0.895, 0.950], [0.0, 0.14, 0.88, 0.905, 0.64, 0.795, 0.875, 0.940],
    [0.75, 0.14, 0.88, 0.920, 0.64, 0.80, 0.870, 0.915], [1.36, 0.15, 0.87, 0.980, 0.63, 0.80, 0.860, 0.880], [1.80, 0.16, 0.835, 0.935, 0.60, 0.77, 0.815, 0.835], [2.06, 0.18, 0.79, 0.885, 0.56, 0.72, 0.740, 0.765]],
    cabin: [[-1.60, 0.945, 0.54, 0.69], [-1.25, 1.09, 0.56, 0.735], [-0.90, 1.235, 0.575, 0.755], [-0.50, 1.315, 0.585, 0.765], [-0.05, 1.325, 0.595, 0.768], [0.30, 1.275, 0.605, 0.765], [0.68, 1.105, 0.63, 0.757], [1.02, 0.935, 0.645, 0.74], [1.14, 0.88, 0.64, 0.72]], nose: 0.20, tail: 0.10, bulge: 0.09, wing: 'tall' },
  // violet: short, tall behind, wide over the wheels
  { hull: [
    [-1.86, 0.24, 0.78, 0.92, 0.66, 0.79, 0.950, 0.985], [-1.70, 0.21, 0.83, 0.970, 0.65, 0.80, 0.960, 0.990], [-1.30, 0.15, 0.88, 1.005, 0.64, 0.81, 0.960, 0.990], [-0.80, 0.14, 0.885, 0.935, 0.62, 0.80, 0.915, 0.970], [0.0, 0.14, 0.885, 0.905, 0.62, 0.795, 0.870, 0.950],
    [0.75, 0.14, 0.885, 0.930, 0.62, 0.80, 0.855, 0.915], [1.36, 0.15, 0.875, 0.998, 0.61, 0.80, 0.850, 0.845], [1.72, 0.16, 0.835, 0.950, 0.58, 0.76, 0.790, 0.780], [1.98, 0.18, 0.78, 0.885, 0.53, 0.70, 0.690, 0.700]],
    cabin: [[-1.90, 1.0, 0.56, 0.69], [-1.72, 1.16, 0.575, 0.73], [-1.45, 1.285, 0.585, 0.755], [-0.95, 1.345, 0.595, 0.765], [-0.35, 1.365, 0.60, 0.77], [0.10, 1.335, 0.61, 0.77], [0.55, 1.18, 0.63, 0.76], [0.95, 0.985, 0.65, 0.745], [1.15, 0.885, 0.64, 0.72]], nose: 0.26, tail: 0.10, bulge: 0.10, wing: 'roof' },
]

export function coupe(shape: Shape) {
  const { hull, cabin } = shape, parts: THREE.BufferGeometry[] = [], h = [1, 2, 3, 4, 5, 6, 7].map((k) => curve(hull, k)), x0 = hull[0][0], x1 = hull[hull.length - 1][0]
  const put = (g: THREE.BufferGeometry, p: Paint) => parts.push(dress(g, p)), mix = (a: number, b: number, k: number) => a + (b - a) * k
  const box = (w: number, y: number, d: number, at: V3, p: Paint, r: V3 = [0, 0, 0]) => put(new THREE.BoxGeometry(w, y, d).applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...r))).translate(...at), p)
  /** the corners of the plan are rounded: whatever is far out stands further back */
  const bent = (x: number, z: number) => { const f = Math.max(0, (x - 1.45) / (x1 - 1.45)), b = Math.max(0, (-1.55 - x) / (-1.55 - x0)), q = Math.min(1.1, Math.abs(z) / 0.95) ** 2.4; return x - shape.nose * f * f * q + shape.tail * b * b * q }
  const ring = (x: number): [number, number][] => {
    const [fl, si, wd, wy, sw, sy, cy] = h.map((f) => f(x)), half = bow([[fl, 0], [fl, si * 0.7], [fl + 0.012, si - 0.035], [fl + 0.06, si], [mix(fl, wy, 0.52), mix(si, wd, 0.66)], [wy - 0.045, wd - 0.005], [wy, wd], [wy + 0.05, wd - 0.014], [mix(wy, sy, 0.72), mix(wd, sw, 0.50)], [sy, sw], [mix(sy, cy, 0.62), sw * 0.62], [cy, 0]], 4)
    // lips over the wheels, and a hollow along the door
    const lip = half.map(([y, z]): [number, number] => { let o = 0; for (const a of AXLES) { const d = Math.hypot(x - a, y - WHEEL) - ARCH; if (d > -0.02) o += 0.026 * Math.exp(-((d / 0.045) ** 2)) } return [y, z > 0.5 && y < sy ? z + o - 0.024 * Math.exp(-(((x - 0.05) / 0.80) ** 4)) * Math.exp(-(((y - 0.40 - 0.05 * x) / 0.12) ** 2)) : z] })
    return [...lip.map(([y, z]): [number, number] => [y, -z]), ...lip.slice(0, -1).reverse()]
  }
  const rows: V3[][] = [], end = (x: number, s: number) => { const r = ring(x), low = r[0][0], mid = (low + Math.max(...r.map((p) => p[0]))) / 2, out: V3[][] = []; for (let k = 1; k <= 9; k++) { const u = k / 9, q = u >= 1 ? 0 : (1 - u ** 2.6) ** (1 / 2.6), b = x + s * shape.bulge * (1 - (1 - Math.min(1, u * 1.35)) ** 2.4); out.push(r.map(([y, z]): V3 => { const zz = z * q; return [bent(b, zz), mid + (y - mid) * q, zz] })) } return out }
  rows.push(...end(x0, -1).reverse()); const n = 74; for (let i = 0; i <= n; i++) { const x = mix(x0, x1, i / n); rows.push(ring(x).map(([y, z]): V3 => [bent(x, z), y, z])) } rows.push(...end(x1, 1))
  put(skin(rows), { c: '#ffffff', rough: 0.2, metal: 0.6, flag: 1 })
  // the cabin: its uv says where on it one is, along the car and from the waist (0) to the middle of the roof (1)
  const c = [1, 2, 3].map((k) => curve(cabin, k)), c0 = cabin[0][0], c1 = cabin[cabin.length - 1][0], crows: V3[][] = [], cuv: [number, number][][] = []
  for (let i = 0; i <= 46; i++) { const x = mix(c0, c1, i / 46), [y, u, b] = c.map((f) => f(x)), low = Math.min(h[5](x), y) - 0.05, half = bow([[low, b + 0.012], [mix(low, y, 0.30), mix(b, u, 0.24)], [mix(low, y, 0.66), mix(b, u, 0.62)], [y - 0.045, u * 1.0], [y - 0.010, u * 0.84], [y + 0.008, u * 0.45], [y + 0.012, 0]], 4), m = half.length - 1
    crows.push([...half.map(([q, z]): V3 => [x, q, -z]), ...half.slice(0, -1).reverse().map(([q, z]): V3 => [x, q, z])]); const v = half.map((_, k): [number, number] => [x, k / m]); cuv.push([...v, ...v.slice(0, -1).reverse()]) }
  put(skin(crows, cuv), { c: '#ffffff', rough: 0.05, flag: 3 })
  // under it: floor, sills, splitter, fins
  const back = x0 - shape.bulge, front = x1 + shape.bulge
  box(front - back - 0.9, 0.03, 1.5, [(front + back) / 2, 0.13, 0], { c: '#050506', rough: 0.8 }); { const r: V3[][] = []; for (let i = 0; i <= 16; i++) { const z = (i / 8 - 1) * 0.80, x = bent(x1, z) + shape.bulge * 0.9 + 0.035 - 0.10 * Math.abs(z) ** 6; r.push([[x - 0.5, 0.150, z], [x, 0.150, z], [x, 0.128, z], [x - 0.5, 0.128, z]]) } put(skin(r), { c: '#0a0b0d', rough: 0.3 }) }
  box(0.46, 0.05, 1.30, [back + 0.30, 0.175, 0], { c: '#07080a' }, [0, 0, -0.25]); for (let k = -3; k <= 3; k++) if (k) box(0.34, 0.10, 0.014, [back + 0.21, 0.195, k * 0.185], { c: '#15161a', rough: 0.3 }, [0, 0, -0.22])
  for (const z of [-1, 1]) {
    box(1.72, 0.045, 0.075, [0.03, 0.145, z * 0.925], { c: '#0a0b0d', rough: 0.35 }); box(0.10, 0.09, 0.07, [-0.80, 0.18, z * 0.925], { c: '#0a0b0d', rough: 0.35 }, [0, 0, 0.5])
    // mirrors on thin arms
    const [mx, my, mz] = [c1 - 0.42, h[5](c1 - 0.42) + 0.115, z * 0.935]; put(new THREE.SphereGeometry(1, 14, 10).scale(0.085, 0.052, 0.105).translate(mx, my, mz), { c: '#ffffff', rough: 0.2, metal: 0.5, flag: 1 }); box(0.045, 0.018, 0.17, [mx - 0.01, my - 0.045, z * 0.83], { c: '#08090a' }, [z * 0.35, 0, 0])
    // two pipes on each side, or one, with a dark throat
    for (const q of shape.wing === 'lip' ? [0.36, 0.49] : [0.50]) { const r = shape.wing === 'lip' ? 0.043 : 0.056, x = back + 0.055; put(new THREE.CylinderGeometry(r, r, 0.16, 18, 1, true).rotateZ(Math.PI / 2).translate(x, 0.300, z * q), { c: '#b9bdc4', rough: 0.12, metal: 1 }); put(new THREE.TorusGeometry(r, 0.006, 6, 18).rotateY(Math.PI / 2).translate(x - 0.08, 0.300, z * q), { c: '#d6dae0', rough: 0.1, metal: 1 }); put(new THREE.CircleGeometry(r * 0.97, 16).rotateY(-Math.PI / 2).translate(x - 0.02, 0.300, z * q), { c: '#050505', flag: 5 }) }
    // brakes: the part that holds the disc does not turn
    for (const a of AXLES) put(new THREE.TorusGeometry(0.175, 0.038, 6, 8, 1.1).rotateZ(a > 0 ? 2.6 : -0.6).scale(1, 1, 0.9).translate(a, WHEEL, z * (TRACK + 0.055)), { c: '#ffffff', rough: 0.35, flag: 6 })
  }
  const lift = shape.cabin[0][1], dark: Paint = { c: '#0b0c0f', rough: 0.16 }
  const blade = (x: number, y: number, wide: number, deep: number, tilt: number, p: Paint) => { const r: V3[][] = []; for (let i = 0; i <= 14; i++) { const u = i / 14, z = (u * 2 - 1) * wide, e = Math.abs(z / wide) ** 6 * 0.03, o: V3[] = []; for (let k = 0; k <= 12; k++) { const a = (k / 12) * Math.PI * 2, px = Math.cos(a) * deep * 0.5, py = Math.sin(a) * 0.016 * (0.4 + 0.6 * (0.5 + 0.5 * Math.cos(a))); o.push([x + px * Math.cos(tilt) - py * Math.sin(tilt), y + py * Math.cos(tilt) + px * Math.sin(tilt) - e, z]) } r.push(o) } put(skin(r), p) }
  if (shape.wing === 'tall') { blade(back + 0.20, lift + 0.30, 0.80, 0.27, 0.12, dark); for (const z of [-1, 1]) { box(0.30, 0.15, 0.016, [back + 0.20, lift + 0.275, z * 0.80], dark); box(0.15, 0.30, 0.022, [back + 0.29, lift + 0.13, z * 0.42], { c: '#15161a', rough: 0.3 }, [0, 0, 0.18]) } }
  if (shape.wing === 'low') { blade(back + 0.16, lift + 0.125, 0.84, 0.25, 0.10, dark); for (const z of [-1, 1]) box(0.26, 0.17, 0.018, [back + 0.17, lift + 0.055, z * 0.84], { c: '#ffffff', rough: 0.2, metal: 0.5, flag: 1 }) }
  if (shape.wing === 'roof') blade(c0 - 0.02, c[0](c0 + 0.35) + 0.075, 0.60, 0.34, 0.05, { c: '#ffffff', rough: 0.2, metal: 0.5, flag: 1 })
  if (shape.wing === 'lip') { blade(back + 0.13, lift + 0.072, 0.74, 0.17, 0.32, dark); box(0.02, 0.012, 0.5, [back + 0.055, lift + 0.045, 0], { c: '#ff1408', glow: 1.1, flag: 2 }) }
  return merge(parts)
}
const merge = (parts: THREE.BufferGeometry[]) => mergeGeometries(parts.map((g) => { for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color', 'surf', 'flag'].includes(k)) g.deleteAttribute(k); return g }))!

/** One wheel, its face to +z: a tyre with round shoulders, a deep rim, ten spokes that lean, and the disc behind them. */
export function wheel() {
  const parts: THREE.BufferGeometry[] = [], w = 0.275, r = WHEEL, turned = (p: number[][], paint: Paint, n = 40) => parts.push(dress(new THREE.LatheGeometry(p.map(([x, y]) => new THREE.Vector2(x, y)), n).rotateX(Math.PI / 2), paint))
  turned([[r * 0.70, -w / 2], [r * 0.90, -w / 2 - 0.004], [r * 0.975, -w / 2 + 0.018], [r, -w / 2 + 0.05], [r, w / 2 - 0.05], [r * 0.975, w / 2 - 0.018], [r * 0.90, w / 2 + 0.004], [r * 0.745, w / 2 - 0.004]], { c: '#0c0c0d', rough: 0.72 })
  turned([[r * 0.745, w / 2 - 0.004], [r * 0.735, w / 2 + 0.004], [r * 0.71, w / 2 - 0.004], [r * 0.69, w / 2 - 0.03], [r * 0.67, w / 2 - 0.13]], { c: '#d3d7de', rough: 0.16, metal: 1 })
  turned([[r * 0.67, w / 2 - 0.13], [0.01, w / 2 - 0.135]], { c: '#070708', rough: 0.6 }); turned([[0.172, w / 2 - 0.085], [0.075, w / 2 - 0.085], [0.07, w / 2 - 0.10]], { c: '#8d9096', rough: 0.3, metal: 0.9, flag: 4 }, 32)
  for (let k = 0; k < 10; k++) { // each spoke is a thin wedge, wide at the rim, its face hollow
    const a = (k / 10) * Math.PI * 2, rows: V3[][] = []; for (let i = 0; i <= 5; i++) { const u = i / 5, q = 0.038 + (r * 0.695 - 0.038) * u, b = a + 0.16 * u, wide = 0.0165 - 0.004 * Math.sin(u * Math.PI), z = w / 2 - 0.052 + 0.044 * u * u; rows.push([-1, -0.55, 0, 0.55, 1].map((s): V3 => { const x = q, y = s * wide, zz = z - (Math.abs(s) === 1 ? 0.03 : s ? 0 : 0.004); return [x * Math.cos(b) - y * Math.sin(b), x * Math.sin(b) + y * Math.cos(b), zz] })) }
    parts.push(dress(skin(rows), { c: '#d3d7de', rough: 0.18, metal: 1, flag: 7 })) }
  turned([[0.062, w / 2 - 0.075], [0.055, w / 2 - 0.042], [0.02, w / 2 - 0.036], [0.001, w / 2 - 0.036]], { c: '#1a1c20', rough: 0.25, metal: 0.6 }, 20)
  turned([[r * 0.695, w / 2 - 0.012], [r * 0.4, w / 2 - 0.036], [0.05, w / 2 - 0.046]], { c: '#d3d7de', rough: 0.3, metal: 1, flag: 8 })
  return merge(parts)
}
