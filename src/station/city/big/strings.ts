import type { Road } from './plan.ts'

/** Where the lamps along the roads stand, as x, y, z and how white each is: both sides of a wide road in turn, one side of a narrow one, the same
 * colour from one crossing to the next. No three.js here, so it can be tested. */
export const APART = 27
export function strung(roads: Road[]): Float32Array {
  const out: number[] = []
  roads.forEach((r, n) => {
    if (r.half < 1.6 || r.long < 12) return
    const both = r.half > 4.5, step = both ? APART / 2 : APART, white = ((n * 0.618034) % 1) * 0.35 + (r.half > 6 ? 0.55 : r.half > 3.4 ? 0.3 : 0)
    let i = 1, side = n % 2 ? 1 : -1
    for (let s = step * 0.4; s < r.long; s += step, side = both ? -side : side) {
      while (i < r.s.length - 1 && r.s[i] < s) i++
      const l = r.s[i] - r.s[i - 1] || 1, k = (s - r.s[i - 1]) / l, q = i * 3, dx = (r.p[q] - r.p[q - 3]) / l, dz = (r.p[q + 2] - r.p[q - 1]) / l, off = side * (r.half + 0.4)
      out.push(r.p[q - 3] + dx * l * k + dz * off, r.p[q - 2] + (r.p[q + 1] - r.p[q - 2]) * k + 8.5, r.p[q - 1] + dz * l * k - dx * off, white)
    }
  })
  return Float32Array.from(out)
}
