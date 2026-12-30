/** The squares the houses are kept in: which one lies where, which to have, and what they weigh. No three.js here, so it can be tested. */

export interface Square { id: string; o: [number, number]; s: number; nv: number; ni: number; v: number; i: number; stride: number; g: [number, number, number, number][]; lo: number[]; hi: number[]; page: [number, number] }
export const SY = 640 / 65535, OY = 20
export const cell = (id: string) => id.slice(1).split('_').map(Number) as [number, number]
/** which near square lies over the `k`th quarter of a far one */
export const quarter = ([x, z]: [number, number], k: number) => `n${x * 2 + (k & 1)}_${z * 2 + (k >> 1)}`

/** How far a point is from a box, in metres. */
export const away = (q: { lo: number[]; hi: number[] }, x: number, y: number, z: number) => Math.hypot(Math.max(q.lo[0] - x, 0, x - q.hi[0]), Math.max(q.lo[1] - y, 0, y - q.hi[1]), Math.max(q.lo[2] - z, 0, z - q.hi[2]))
/** Which parts of a square's list of triangles to draw: not the quarters whose near look stands, nor what is drawn in detail elsewhere. Neighbours become one. */
export function parts(g: Square['g'], near: (k: number) => boolean, detail: number) {
  const out: { start: number; count: number }[] = []
  for (const [k, twice, start, count] of g) {
    if (near(k) || (twice && detail & twice)) continue
    const last = out[out.length - 1]; if (last && last.start + last.count === start) last.count += count; else out.push({ start, count })
  }
  return out
}
/** Which near squares to have: those within `reach`, the closest first, as many as fit in `room` bytes. */
export function wanted(all: { id: string; far: number; size: number }[], reach: number, room: number) {
  const out = new Set<string>(); let sum = 0
  for (const q of all.filter((q) => q.far < reach).sort((a, b) => a.far - b.far)) { if (sum + q.size > room) break; sum += q.size; out.add(q.id) }
  return out
}
/** what a square takes up on the graphics card, in bytes */
export const weight = (q: Square) => q.nv * q.stride + q.ni * 4 + (q.page[0] * q.page[1] * 4) / 6
