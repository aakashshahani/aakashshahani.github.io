/** The way in: from above the Peak, down between the towers, over the harbour and to the square by the clock tower, without a cut. */

/** seconds, where the camera is, what it looks at */
export const KEYS: [number, [number, number, number], [number, number, number]][] = [
  [0, [-2560, 930, 2700], [-900, 60, 760]],
  [3.2, [-2130, 600, 2060], [-760, 70, 560]],
  [6.0, [-1560, 330, 1480], [-560, 50, 300]],
  [8.4, [-1010, 150, 900], [-300, 26, 130]],
  [10.4, [-560, 52, 480], [-180, 18, 80]],
  [13.2, [-292, 26, 268], [-150, 17, 90]],
]
export const LONG = KEYS[KEYS.length - 1][0]

/** One number along the way, smooth through every key, at rest at the end. */
const run = (t: number, get: (k: number) => number) => {
  let i = 0; while (i < KEYS.length - 2 && t > KEYS[i + 1][0]) i++
  const a = KEYS[i][0], b = KEYS[i + 1][0], h = b - a, u = Math.min(1, Math.max(0, (t - a) / h)), n = KEYS.length - 1
  const slope = (k: number) => (k === n ? 0 : k === 0 ? (get(1) - get(0)) / (KEYS[1][0] - KEYS[0][0]) : (get(k + 1) - get(k - 1)) / (KEYS[k + 1][0] - KEYS[k - 1][0]))
  const p = get(i), q = get(i + 1), m = slope(i) * h, o = slope(i + 1) * h, u2 = u * u, u3 = u2 * u
  return (2 * u3 - 3 * u2 + 1) * p + (u3 - 2 * u2 + u) * m + (-2 * u3 + 3 * u2) * q + (u3 - u2) * o
}
/** Where the camera is after so many seconds. */
export function approach(t: number) {
  const s = Math.min(LONG, Math.max(0, t)), at = (w: 1 | 2) => [0, 1, 2].map((c) => run(s, (k) => KEYS[k][w][c])) as [number, number, number]
  return { p: at(1), t: at(2), fov: 58 - 4 * (s / LONG) }
}
/** How far a spot is from the way in, on the map: what lies along it is fetched first. */
export function beside(x: number, z: number) {
  let d = 1e9; for (let i = 1; i < KEYS.length; i++) { const [, [a, , b]] = KEYS[i - 1], [, [c, , e]] = KEYS[i], u = c - a, v = e - b, k = Math.min(1, Math.max(0, ((x - a) * u + (z - b) * v) / (u * u + v * v))); d = Math.min(d, Math.hypot(x - a - u * k, z - b - v * k)) }
  return d
}
