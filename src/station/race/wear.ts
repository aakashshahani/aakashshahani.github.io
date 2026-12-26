import { dice } from './dice.ts'
import { K, N, TUNNEL, W, wrap } from './track.ts'

/** What years and rain have done to the road, on a grid along it: standing water, and rubber on the way into the bends. The road's shader and the
 * rules read the same numbers, so a wheel throws up water exactly where a puddle can be seen. Runs in node. */
export const ACROSS = 32
/** two bytes a cell: water, rubber */
export const WEAR = (() => {
  const o = new Uint8Array(N * ACROSS * 2), r = dice(41), pools: [number, number, number, number, number][] = []
  for (let s = 0; s < N; s += 9 + r() * 15) { const w = W[wrap(Math.round(s))], edge = r() < 0.55, side = r() < 0.5 ? -1 : 1; pools.push([s, edge ? side * (w - 0.6 - r() * 1.4) : (r() * 2 - 1) * (w - 2), 3 + r() * 9, edge ? 0.9 + r() * 1.3 : 0.6 + r() * 1.5, 0.75 + r() * 0.4]) }
  for (const [s, d, long, wide, deep] of pools) for (let j = -Math.ceil(long * 1.4); j <= long * 1.4; j++) { const i = wrap(Math.round(s) + j); if (i > TUNNEL[0] - 8 && i < TUNNEL[1] + 8) continue
    for (let k = 0; k < ACROSS; k++) { const at = ((k + 0.5) / ACROSS * 2 - 1) * W[i], a = Math.max(0, 1 - Math.hypot(j / long, (at - d) / wide) ** 2) * deep, q = (i * ACROSS + k) * 2; o[q] = Math.max(o[q], Math.min(255, a * 255)) } }
  // rubber: before a bend and through it, on the line everybody takes
  for (let i = 0; i < N; i++) { let sharp = 0; for (let j = 0; j < 30; j += 3) sharp = Math.max(sharp, Math.abs(K[wrap(i + j)])); const near = Math.max(0, Math.min(1, (sharp - 0.010) / 0.014)); for (let k = 0; k < ACROSS; k++) o[(i * ACROSS + k) * 2 + 1] = near * 255 }
  return o
})()
/** how much water lies at this place, 0 to 1 */
export function water(s: number, d: number) { const i = wrap(Math.round(s)), k = Math.floor((d / W[i] * 0.5 + 0.5) * ACROSS); return k < 0 || k >= ACROSS ? 0 : WEAR[(i * ACROSS + k) * 2] / 255 }
