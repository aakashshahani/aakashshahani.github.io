/** The camera's way through the typhoon. A test walks along it and looks for buildings. */

/** From where it is watched: seconds, the eye, what it looks at, how wide. */
type Key = [number, [number, number, number], [number, number, number], number]
const KEYS: Key[] = [
  [0, [-139, 21, -63], [-143, 25.5, -40], 54], [10, [-141, 22, -61], [-144, 25, -40], 54], // the mast
  [13, [-186, 24, -28], [-202, 9, -110], 58], [18, [-196, 17, -44], [-204, 10, -120], 58], [20, [-182, 26, -6], [-196, 14, -110], 58], // the neon
  [22, [-203, 41, 56], [-150, 46, 170], 60], [24, [-208, 54, 138], [-120, 100, 900], 60], [26, [-160, 44, 197], [-120, 130, 900], 60], [28, [-86, 16, 208], [-125, 60, 800], 60], // the eye
  [32, [-66, 10.5, 208], [-190, 6, 186], 60], [38, [-92, 11.5, 206], [-196, 7, 184], 60], // the sea wall
  [43.5, [50, 10, 184], [-60, 3, 160], 60], [50, [36, 8, 177], [-60, 3.5, 158], 60], // the low promenade, under water
  [54, [-50, 21, 186], [-150, 5, 150], 60], [58, [-140, 16, 168], [-186, 9, 118], 58], [62, [-150, 6.6, 150], [-186, 11, 114], 60], [68, [-146, 6.4, 146], [-186, 12, 114], 60], // the square
]
const at = (s: number, pick: (k: Key) => number[]) => {
  const n = KEYS.length, c = Math.min(Math.max(s, 0), KEYS[n - 1][0]); let i = 0; while (i < n - 2 && KEYS[i + 1][0] <= c) i++
  const T = (k: number) => KEYS[k][0], v = (k: number) => pick(KEYS[k]), h = T(i + 1) - T(i), u = (c - T(i)) / h, u2 = u * u, u3 = u2 * u
  return v(i).map((a, j) => { const b = v(i + 1)[j], slope = (k: number) => { if (k <= 0 || k >= n - 1) return 0; const l = (v(k)[j] - v(k - 1)[j]) / (T(k) - T(k - 1)), r = (v(k + 1)[j] - v(k)[j]) / (T(k + 1) - T(k)); return l * r <= 0 ? 0 : (2 * l * r) / (l + r) } /* never beyond a key */; return (2 * u3 - 3 * u2 + 1) * a + (u3 - 2 * u2 + u) * h * slope(i) + (3 * u2 - 2 * u3) * b + (u3 - u2) * h * slope(i + 1) })
}
export const along = (s: number) => ({ p: at(s, (k) => k[1]), t: at(s, (k) => k[2]), fov: at(s, (k) => [k[3]])[0] })
