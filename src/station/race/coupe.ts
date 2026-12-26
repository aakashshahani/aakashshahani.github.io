import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

/** The car: a low coupe that nobody makes. Drawn from sections along its length, like a boat, with the glass laid over it.
 * +x is ahead, y up, +z to the right, in metres; the wheels stand on y = 0. */

type Paint = { c: string; rough?: number; metal?: number; glow?: number; /** 1: in the car's own colour. 2: brighter under the brakes. 3: glass. 4: the glow underneath */ flag?: number }
export const AXLES = [1.36, -1.30], WHEEL = 0.335, TRACK = 0.83

function dress(g: THREE.BufferGeometry, p: Paint) {
  const q = g.index ? g.toNonIndexed() : g, n = q.attributes.position.count, col = new THREE.Color(p.c), a = new Float32Array(n * 3), b = new Float32Array(n * 3), f = new Float32Array(n * 2)
  for (let i = 0; i < n; i++) { a.set([col.r, col.g, col.b], i * 3); b.set([p.rough ?? 0.4, p.metal ?? 0, p.glow ?? 0], i * 3); f[i * 2] = p.flag ?? 0 }
  q.setAttribute('color', new THREE.BufferAttribute(a, 3)); q.setAttribute('surf', new THREE.BufferAttribute(b, 3)); q.setAttribute('flag', new THREE.BufferAttribute(f, 2)); if (!q.attributes.uv) q.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2)); return q
}
const curve = (v: number[][], k: number) => { // a smooth line through (x, value), evened out so that it does not swing past
  const out = (x: number) => { let i = 0; while (i < v.length - 2 && x > v[i + 1][0]) i++; const a = v[i], b = v[i + 1], t = Math.min(1, Math.max(0, (x - a[0]) / (b[0] - a[0]))), m = (j: number) => (j <= 0 || j >= v.length - 1 ? 0 : ((v[j + 1][k] - v[j - 1][k]) / (v[j + 1][0] - v[j - 1][0]))), l = b[0] - a[0], t2 = t * t, t3 = t2 * t
    return (2 * t3 - 3 * t2 + 1) * a[k] + (t3 - 2 * t2 + t) * l * m(i) + (-2 * t3 + 3 * t2) * b[k] + (t3 - t2) * l * m(i + 1) }
  return out
}
/** a skin over sections: `at(i)` gives the points of one, from one side over the top to the other */
function skin(rows: [number, number, number][][]) {
  const pos: number[] = [], ix: number[] = [], n = rows[0].length; for (const r of rows) for (const p of r) pos.push(...p)
  for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < n - 1; j++) { const a = i * n + j, b = a + n; ix.push(a, a + 1, b, b, a + 1, b + 1) }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(ix); g.computeVertexNormals(); return g
}

// along the car: x, floor, half width at the sill, at its widest, at the shoulder, height of the shoulder, height of the middle
const HULL = [
  [-2.20, 0.40, 0.66, 0.80, 0.74, 0.84, 0.885], [-2.10, 0.30, 0.76, 0.895, 0.82, 0.875, 0.935], [-1.85, 0.20, 0.84, 0.965, 0.845, 0.862, 0.925], [-1.30, 0.16, 0.87, 0.99, 0.845, 0.845, 0.90],
  [-0.70, 0.15, 0.875, 0.925, 0.81, 0.79, 0.86], [0.10, 0.15, 0.875, 0.905, 0.80, 0.755, 0.83], [0.80, 0.15, 0.875, 0.925, 0.81, 0.75, 0.81], [1.36, 0.16, 0.865, 0.965, 0.80, 0.725, 0.755],
  [1.80, 0.17, 0.82, 0.92, 0.72, 0.615, 0.655], [2.08, 0.19, 0.72, 0.80, 0.60, 0.50, 0.545], [2.24, 0.25, 0.54, 0.60, 0.44, 0.415, 0.45],
]
// the glass and the roof: x, height, half width up there, half width where it meets the body
const CABIN = [[-2.02, 0.895, 0.50, 0.60], [-1.70, 0.985, 0.52, 0.68], [-1.20, 1.115, 0.535, 0.745], [-0.70, 1.205, 0.55, 0.775], [-0.25, 1.235, 0.56, 0.785], [0.15, 1.215, 0.57, 0.785], [0.50, 1.10, 0.60, 0.775], [0.88, 0.93, 0.62, 0.76], [1.16, 0.785, 0.60, 0.72]]

export function coupe() {
  const parts: THREE.BufferGeometry[] = [], h = [1, 2, 3, 4, 5, 6].map((k) => curve(HULL, k)), box = (w: number, y: number, d: number, at: [number, number, number], p: Paint, r: [number, number, number] = [0, 0, 0]) => parts.push(dress(new THREE.BoxGeometry(w, y, d).applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...r))).translate(...at), p))
  const ring = (x: number): [number, number, number][] => {
    const [fl, sill, wide, sh, hs, top] = h.map((f) => f(x)), half: [number, number][] = [[fl, 0], [fl, sill * 0.9], [fl + 0.05, sill], [fl + (hs - fl) * 0.30, sill + (wide - sill) * 0.55], [fl + (hs - fl) * 0.56, wide], [fl + (hs - fl) * 0.80, wide - 0.012], [hs - 0.018, sh + (wide - sh) * 0.60], [hs, sh], [hs + (top - hs) * 0.45, sh * 0.74], [top - 0.004, sh * 0.36], [top, 0]]
    return [...half.map(([y, z]): [number, number, number] => [x, y, -z]), ...half.slice(0, -1).reverse().map(([y, z]): [number, number, number] => [x, y, z])]
  }
  const xs: number[] = []; for (let i = 0; i <= 44; i++) xs.push(-2.2 + (4.44 * i) / 44)
  const hull = skin(xs.map(ring)); parts.push(dress(hull, { c: '#ffffff', rough: 0.16, metal: 0.55, flag: 1 }))
  // front and back are closed with a dark face
  for (const [x, s] of [[-2.2, -1], [2.24, 1]]) { const r = ring(x), mid = r.reduce((a, p) => [a[0] + p[1] / r.length, a[1] + p[2] / r.length], [0, 0]), pos: number[] = []; for (let i = 0; i < r.length - 1; i++) { const t = [[x + s * 0.01, mid[0], mid[1]], r[i], r[i + 1]]; if (s < 0) t.reverse(); for (const p of t) pos.push(...p) } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); parts.push(dress(g, s < 0 ? { c: '#ffffff', rough: 0.18, metal: 0.55, flag: 1 } : { c: '#0a0b0d', rough: 0.35 })) }
  // a dark band behind for the lamps, and a dark place for a plate
  box(0.04, 0.15, 1.40, [-2.20, 0.785, 0], { c: '#07080a', rough: 0.2 }); box(0.05, 0.15, 0.58, [-2.205, 0.565, 0], { c: '#07080a', rough: 0.5 }); box(0.05, 0.10, 0.46, [-2.212, 0.565, 0], { c: '#c9930f', rough: 0.6 })
  // the cabin: glass all round, a roof in the car's colour
  const c = [1, 2, 3].map((k) => curve(CABIN, k)), cx: number[] = []; for (let i = 0; i <= 26; i++) cx.push(-2.02 + (3.18 * i) / 26)
  const over = (x: number, wide = 1): [number, number, number][] => { const [y, u, b] = c.map((f) => f(x)), low = h[4](x) - 0.01, half: [number, number][] = [[low, b], [low + (y - low) * 0.35, b - (b - u) * 0.28], [low + (y - low) * 0.72, u + (b - u) * 0.30], [y - 0.035, u * 0.985], [y - 0.008, u * 0.86], [y + 0.012, u * 0.5], [y + 0.018, 0]]; return [...half.map(([q, z]): [number, number, number] => [x, q, -z * wide]), ...half.slice(0, -1).reverse().map(([q, z]): [number, number, number] => [x, q, z * wide])] }
  parts.push(dress(skin(cx.map((x) => over(x))), { c: '#05070a', rough: 0.05, flag: 3 }))
  const roof = skin(cx.filter((x) => x > -1.32 && x < 0.32).map((x) => over(x).slice(3, 10).map(([a, b, d]): [number, number, number] => [a, b + 0.007, d * 1.004]))); parts.push(dress(roof, { c: '#ffffff', rough: 0.16, metal: 0.55, flag: 1 }))
  for (const z of [-1, 1]) { // pillars, sills, mirrors
    box(0.13, 0.075, 0.17, [0.62, 0.90, z * 0.90], { c: '#ffffff', rough: 0.2, metal: 0.5, flag: 1 }, [0, z * 0.18, 0]); box(0.05, 0.03, 0.16, [0.64, 0.865, z * 0.80], { c: '#0b0c0e' })
    box(2.0, 0.055, 0.10, [0.02, 0.155, z * 0.915], { c: '#0b0c0e', rough: 0.4 })
    // lamps: two thin blades in front, the bar behind
    box(0.34, 0.035, 0.05, [1.93, 0.575, z * 0.70], { c: '#eaf4ff', glow: 3.4 }, [0, z * 0.52, -0.2]); box(0.16, 0.028, 0.04, [2.12, 0.485, z * 0.565], { c: '#eaf4ff', glow: 2.6 }, [0, z * 0.62, -0.2])
    box(0.06, 0.045, 0.60, [-2.185, 0.795, z * 0.40], { c: '#ff1408', glow: 1.5, flag: 2 }, [0, z * 0.10, 0]); box(0.10, 0.17, 0.05, [-2.135, 0.735, z * 0.725], { c: '#ff1408', glow: 1.5, flag: 2 }, [0, z * 0.45, 0])
    const pipe = new THREE.CylinderGeometry(0.055, 0.055, 0.16, 12, 1, true).rotateZ(Math.PI / 2).translate(-2.2, 0.36, z * 0.46); parts.push(dress(pipe, { c: '#9a9da3', rough: 0.2, metal: 0.9 }))
    box(0.34, 0.16, 0.035, [-1.98, 1.02, z * 0.52], { c: '#0b0c0e' }, [0, 0, -0.25])
  }
  box(0.035, 0.012, 1.1, [-2.21, 0.735, 0], { c: '#ff1408', glow: 0.7, flag: 2 })
  // a wing, a splitter, fins under the tail
  box(0.27, 0.028, 1.62, [-2.03, 1.115, 0], { c: '#101216', rough: 0.25 }, [0, 0, 0.10]); for (const z of [-0.81, 0.81]) box(0.31, 0.13, 0.02, [-2.03, 1.10, z], { c: '#ffffff', rough: 0.2, metal: 0.5, flag: 1 })
  box(0.42, 0.025, 1.50, [2.02, 0.155, 0], { c: '#0b0c0e' }); box(0.36, 0.17, 1.24, [-2.06, 0.27, 0], { c: '#08090b' }, [0, 0, -0.35]); for (let k = -2; k <= 2; k++) box(0.34, 0.16, 0.018, [-2.14, 0.25, k * 0.24], { c: '#15171b' }, [0, 0, -0.3])
  box(0.05, 0.13, 0.86, [2.2, 0.33, 0], { c: '#060708', rough: 0.5 }, [0, 0, 0.25])
  // two cuts in the bonnet
  for (const z of [-1, 1]) box(0.36, 0.012, 0.09, [1.28, 0.752, z * 0.33], { c: '#060708', rough: 0.6 }, [0, z * 0.14, -0.10])
  return merge(parts)
}
const merge = (parts: THREE.BufferGeometry[]) => mergeGeometries(parts.map((g) => { for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color', 'surf', 'flag'].includes(k)) g.deleteAttribute(k); return g }))!

/** One wheel, its face to +z. */
export function wheel() {
  const parts: THREE.BufferGeometry[] = [], w = 0.27, r = WHEEL, tyre = new THREE.LatheGeometry([[r * 0.70, -w / 2], [r * 0.94, -w / 2], [r, -w / 2 + 0.03], [r, w / 2 - 0.03], [r * 0.94, w / 2], [r * 0.70, w / 2 - 0.01]].map(([x, y]) => new THREE.Vector2(x, y)), 28).rotateX(Math.PI / 2)
  parts.push(dress(tyre, { c: '#0b0b0c', rough: 0.85 }), dress(new THREE.LatheGeometry([[r * 0.70, w / 2 - 0.01], [r * 0.66, w / 2 - 0.015], [r * 0.64, w / 2 - 0.09], [0.01, w / 2 - 0.10]].map(([x, y]) => new THREE.Vector2(x, y)), 28).rotateX(Math.PI / 2), { c: '#16181b', rough: 0.4, metal: 0.6 }))
  for (let k = 0; k < 5; k++) for (const s of [-1, 1]) parts.push(dress(new THREE.BoxGeometry(r * 0.62, 0.028, 0.03).translate(r * 0.36, 0, w / 2 - 0.03).rotateZ((k / 5) * Math.PI * 2 + s * 0.13), { c: '#c9ced6', rough: 0.25, metal: 0.9 }))
  parts.push(dress(new THREE.CylinderGeometry(0.05, 0.05, 0.05, 14).rotateX(Math.PI / 2).translate(0, 0, w / 2 - 0.03), { c: '#c9ced6', rough: 0.25, metal: 0.9 }), dress(new THREE.RingGeometry(r * 0.655, r * 0.70, 32).translate(0, 0, w / 2 - 0.004), { c: '#c9ced6', rough: 0.25, metal: 0.9 }))
  return merge(parts)
}
