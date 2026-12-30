/** How much of the city may lie on the graphics card in full detail at once. Whatever was in view longest ago makes room first. */

export interface Held {
  /** what it takes up, in bytes */
  size: number
  /** when it was last in view, in milliseconds */
  seen: number
  /** how far off it is, in metres */
  far: number
}
export const MB = 1024 * 1024
/** For a phone or a slow card, and for everybody else. */
export const ROOM = { small: 150 * MB, large: 320 * MB }
/** in view until just now counts as in view: one looks over one's shoulder and back */
export const LATELY = 2500

const older = (a: Held, b: Held, now: number) => {
  const p = now - a.seen > LATELY, q = now - b.seen > LATELY
  return p !== q ? (p ? -1 : 1) : p ? a.seen - b.seen || b.far - a.far : b.far - a.far
}
/** Which of these have to go so that the rest take up no more than `room`: first those out of view, the one seen longest ago before the
 * others; then, if that is not enough, of those in view the furthest. */
export function spare(all: Held[], room: number, now: number): number[] {
  let sum = 0; for (const q of all) sum += q.size
  const out: number[] = []
  if (sum <= room) return out
  for (const i of all.map((_, i) => i).sort((a, b) => older(all[a], all[b], now))) { if (sum <= room) break; sum -= all[i].size; out.push(i) }
  return out
}
/** Is there room for one more, `size` large and `far` off? Yes, if only those would go that are out of view or further off still. Otherwise
 * two that do not fit side by side would push each other out for ever. One that is itself out of view pushes nothing out: it has to fit beside
 * all there is. */
export function fits(all: Held[], size: number, far: number, room: number, now: number, seen = true) {
  let stay = 0; for (const q of all) if (!seen || (now - q.seen <= LATELY && q.far <= far)) stay += q.size
  return stay + size <= room
}
/** Faster than this nothing is fetched in full detail: it would be behind him before it is here. Metres a second. */
export const FAST = 15
