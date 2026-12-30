/** The rules of the road, as numbers: which way a car signals, when its lamp is on, and who follows whom. */

const turned = (a: number, b: number) => { const d = b - a; return Math.atan2(Math.sin(d), Math.cos(d)) }
/** Which way it signals: -1 left, 1 right, 0 straight on. `now`, `soon` and `was` are the ways the lane goes under its nose, a
 * little further on and behind it, growing to the right. Once on, it stays on until the car is round. */
export function bend(now: number, soon: number, was: number, sign: number) {
  const ahead = turned(now, soon), round = turned(was, soon)
  if (Math.abs(ahead) > 0.42) return Math.sign(ahead)
  return sign && Math.sign(round) === sign && Math.abs(round) > 0.2 ? sign : 0
}
/** How bright the amber lamps are on either side: about ninety times a minute, each car at its own moment. */
export function blink(time: number, i: number, sign: number) {
  const on = sign && (time * 1.45 + i * 0.37) % 1 < 0.52 ? 9 : 0.4
  return { left: sign < 0 ? on : 0.4, right: sign > 0 ? on : 0.4 }
}
/** So many of each kind in a row, mixed as evenly as they go. */
export function order<K extends string>(many: Record<K, number>) {
  const kinds = Object.keys(many) as K[], all = kinds.reduce((a, k) => a + many[k], 0), put = Object.fromEntries(kinds.map((k) => [k, 0])) as Record<K, number>, out: K[] = []
  for (let i = 0; i < all; i++) { let best = kinds[0], most = -Infinity; for (const k of kinds) { const due = (many[k] * (i + 0.5)) / all - put[k]; if (put[k] < many[k] && due > most) { most = due; best = k } } put[best]++; out.push(best) }
  return out
}
