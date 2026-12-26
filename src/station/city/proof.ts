import type { Setting } from './swe.ts'

/** Flow problems whose answer is known exactly, to hold the wave's shader (swe.ts) against: a wall of still water let go
 * at once, on to shallower water (Stoker, 1957) or on to a dry street (Ritter, 1892). Used by the card "Check the water"
 * and by test/water.test.mts. Metres and seconds. */
export type Dam = 'wet' | 'dry'
const G = 9.81
/** a channel `long` metres long with the wall in its middle, watched for `secs`; `fast` is more than anything moves in it */
export const CHANNEL = { long: 400, secs: 20, high: 2, low: { wet: 1, dry: 0 }, fast: 9 }

/** The exact depth at x metres from the wall, t seconds after it went. */
export function exact(dam: Dam): (x: number, t: number) => number {
  const hL = CHANNEL.high, hR = CHANNEL.low[dam], cL = Math.sqrt(G * hL), fan = (s: number) => (2 * cL - s) ** 2 / (9 * G)
  if (!hR) return (x, t) => { const s = x / t; return s < -cL ? hL : s < 2 * cL ? fan(s) : 0 }
  // the level between the two waves: where what the falling side gives is what the step in front takes
  let lo = hR, hi = hL
  for (let k = 0; k < 60; k++) { const m = (lo + hi) / 2; if (2 * (cL - Math.sqrt(G * m)) > (m - hR) * Math.sqrt((G / 2) * (m + hR) / (m * hR))) lo = m; else hi = m }
  const cm = Math.sqrt(G * lo), um = 2 * (cL - cm), step = (lo * um) / (lo - hR)
  return (x, t) => { const s = x / t; return s < -cL ? hL : s < um - cm ? fan(s) : s < step ? lo : hR }
}

/** The same channel for the shader, `n` cells long. Two rows, both alike: it works in two directions and here only one matters. */
export function channel(dam: Dam, n: number): Setting {
  const bed = new Float32Array(n * 2 * 4)
  for (let i = 0; i < n * 2; i++) bed[i * 4 + 1] = i % n < n / 2 ? CHANNEL.high : CHANNEL.low[dam]
  return { nx: n, nz: 2, dx: CHANNEL.long / n, sea: -99, given: true, bed }
}

/** How far the worked out depth is from the exact one, on average over the channel, in metres. `cells` is what Water.read gives. */
export function off(cells: Float32Array, n: number, answer: (x: number, t: number) => number, t: number) {
  let sum = 0
  for (let i = 0; i < n; i++) { const c = (n + i) * 4; sum += Math.abs(cells[c] - cells[c + 3] - answer(((i + 0.5) / n - 0.5) * CHANNEL.long, t)) }
  return sum / n
}
