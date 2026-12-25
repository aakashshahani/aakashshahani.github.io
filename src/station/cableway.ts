/** The line of the cable car up to the Big Buddha: where its towers stand, how the ropes hang between them, and the
 * timetable of the ride. Metres; x is west, z is north and y is up, like the place at the top.
 *
 * The towers' places and heights are the true ones (OpenStreetMap contributors); the ground under them is the
 * Lands Department's terrain model. How far the ropes sag, and how high they run in the stations, is worked out. */

export type P2 = [number, number]
interface Post { x: number; z: number; /** how high the rope lies there */ y: number; kind: 'tower' | 'station'; /** the tower's own height */ h?: number }
export const POSTS: Post[] = [
  { x: -2204.4, z: 1838.6, y: 18, kind: 'station' },
  { x: -2038.5, z: 1883.2, y: 44, kind: 'tower', h: 37 },
  { x: -1698.1, z: 1977.0, y: 62, kind: 'tower', h: 21 },
  { x: -1606.3, z: 2002.3, y: 26, kind: 'station' }, // the line turns on the airport's island
  { x: -1509.2, z: 1908.4, y: 66, kind: 'tower', h: 50 },
  { x: -443.7, z: 868.9, y: 312, kind: 'tower', h: 17 },
  { x: 287.2, z: 126.7, y: 514, kind: 'tower', h: 49 },
  { x: 900.8, z: -442.4, y: 583, kind: 'tower', h: 44 },
  { x: 950.1, z: -490.9, y: 578, kind: 'station' }, // and once more on the mountain
  { x: 1036.0, z: -669.6, y: 601, kind: 'tower', h: 27 },
  { x: 1451.7, z: -1543.6, y: 486, kind: 'tower', h: 46 },
  { x: 1623.6, z: -1906.6, y: 443, kind: 'station' },
]
/** where along the line each of them stands */
export const MARKS = POSTS.reduce<number[]>((a, p, i) => { a.push(i ? a[i - 1] + Math.hypot(p.x - POSTS[i - 1].x, p.z - POSTS[i - 1].z) : 0); return a }, [])
export const LENGTH = MARKS[MARKS.length - 1]
/** from the rope down to the cabin's floor */
export const HANG = 5.1
/** each rope lies this far from the middle of the line */
export const SIDE = 4.2
/** cabins follow one another at this distance: 109 of them on both ropes */
export const GAP = 105

const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v))
export const ease = (a: number, b: number, v: number) => { const k = clamp((v - a) / (b - a)); return k * k * (3 - 2 * k) }

const span = (s: number) => { let i = 0; while (i < MARKS.length - 2 && s > MARKS[i + 1]) i++; return i }
const hang = (s: number) => {
  s = clamp(s, 0, LENGTH)
  const i = span(s), L = MARKS[i + 1] - MARKS[i], k = (s - MARKS[i]) / L
  return POSTS[i].y + (POSTS[i + 1].y - POSTS[i].y) * k - (L * L) / 10000 * k * (1 - k) * (i === 6 ? 1 : 2) // the longer the span, the deeper it hangs; there is a spur under the seventh, and it is pulled tighter to clear it
}
/** How high the rope is. It is led over the towers in a curve, not round a corner. */
export const rope = (s: number) => { let y = 0; for (let i = -3; i <= 3; i++) y += hang(s + i * 6); return y / 7 }
/** The way the line runs, as a heading: 0 is north, and it grows towards the west. */
const way = (i: number) => Math.atan2(POSTS[i + 1].x - POSTS[i].x, POSTS[i + 1].z - POSTS[i].z)
export function heading(s: number) {
  const i = span(s), h = way(i)
  for (const j of [i, i + 1]) { // round the wheels of a station
    if (j < 1 || j > POSTS.length - 2) continue
    const d = s - MARKS[j]; if (Math.abs(d) > 14) continue
    const a = way(j - 1), t = Math.atan2(Math.sin(way(j) - a), Math.cos(way(j) - a))
    return a + t * ease(-14, 14, d)
  }
  return h
}
/** The middle of the line. */
export function spot(s: number): P2 {
  const i = span(s), k = (s - MARKS[i]) / (MARKS[i + 1] - MARKS[i]), a = POSTS[i], b = POSTS[i + 1]
  return [a.x + (b.x - a.x) * k, a.z + (b.z - a.z) * k]
}
/** A cabin's floor: going up it hangs from the rope on the right, coming down on the other. */
export function cabin(s: number, up = true): { x: number; y: number; z: number; a: number } {
  const [x, z] = spot(s), a = heading(s), o = up ? -SIDE : SIDE
  return { x: x + Math.cos(a) * o, y: rope(s) - HANG, z: z - Math.sin(a) * o, a: up ? a : a + Math.PI }
}
/** How far a point is from the line, and where along it. */
export function off(x: number, z: number): [number, number] {
  let d = 1e9, s = 0
  for (let i = 0; i < POSTS.length - 1; i++) {
    const a = POSTS[i], b = POSTS[i + 1], dx = b.x - a.x, dz = b.z - a.z, k = clamp(((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz)), e = Math.hypot(x - a.x - dx * k, z - a.z - dz * k)
    if (e < d) { d = e; s = MARKS[i] + (MARKS[i + 1] - MARKS[i]) * k }
  }
  return [d, s]
}

/** The real ride takes 25 minutes. This one shows four stretches of it, and passes from one to the next inside a cloud. */
export const LEGS: { t: number; till: number; from: number; to: number }[] = [
  { t: 0, till: 11.5, from: 634, to: 1070 },       // out over the bay, the airport to the right
  { t: 11.5, till: 22.5, from: 2128, to: 2610 },   // up out of the cloud, as the sun comes over the hills
  { t: 22.5, till: 41, from: 3790, to: 4600 },     // along the ridge, through the station up there, and the Buddha appears
  { t: 41, till: 56, from: 5130, to: 5747 },       // over the plateau, the village and into the last station
]
export const RIDE = LEGS[LEGS.length - 1].till
const run = (k: number, first: boolean, last: boolean) => first ? k * k * (1.5 - 0.5 * k) * 0.55 + k * 0.45 : last ? 1 - ((1 - k) ** 2 * 0.62 + (1 - k) * 0.38) : k
/** How far along the line he is after so many seconds. */
export function along(t: number) {
  t = clamp(t, 0, RIDE); let i = 0; while (i < LEGS.length - 1 && t >= LEGS[i].till) i++
  const q = LEGS[i]
  return q.from + (q.to - q.from) * run((t - q.t) / (q.till - q.t), i === 0, i === LEGS.length - 1)
}
/** How thick the cloud is round the cabin, 0 to 1: always 1 where the ride passes from one stretch to the next. */
export const veil = (t: number) => LEGS.slice(1).reduce((v, q) => Math.max(v, ease(-1.5, -0.35, t - q.t) * (1 - ease(0.35, 1.9, t - q.t))), 0)
/** The hour, for the sky: 0 before the sun is up, 1 when it stands clear. */
export const HOURS: P2[] = [[0, 0.05], [11.4, 0.13], [11.6, 0.30], [16, 0.46], [22.4, 0.60], [41, 0.74], [56, 0.86]]
/** How high the sun stands, in radians. It comes over the hills to the left while he rises out of the cloud. */
export const SUN: P2[] = [[0, -0.09], [11.4, -0.045], [11.6, 0.052], [22.4, 0.088], [22.6, 0.105], [41, 0.135], [56, 0.165]]
export const read = (list: P2[], t: number) => {
  let i = 0; while (i < list.length - 2 && t > list[i + 1][0]) i++
  const [a, u] = list[i], [b, v] = list[i + 1]
  return u + (v - u) * clamp((t - a) / (b - a))
}

/** Where the view goes by itself: to the left (+) or right of the way ahead, up (+) or down, how wide, and how much of it is turned to the Buddha instead. */
export interface Look { yaw: number; pitch: number; fov: number; to: number }
const LOOKS: [number, number, number, number, number][] = [
  [0, -0.10, -0.04, 64, 0], [2.6, -0.72, -0.05, 62, 0], [8.6, -0.66, -0.05, 54, 0], [11.5, -0.02, 0.00, 62, 0],
  [13.2, 0.10, -0.02, 64, 0], [16.4, 1.02, -0.02, 62, 0], [19.4, 1.02, -0.05, 62, 0], [22.4, 0.05, -0.10, 64, 0],
  [24.4, 0.02, -0.16, 64, 0], [26.4, -0.12, -1.02, 66, 0], [29.6, -0.12, -1.02, 66, 0], [31.6, 0.0, -0.06, 64, 0],
  [34.2, 0.0, -0.03, 60, 0.15], [36.8, 0.0, 0.0, 44, 1], [39.8, 0.0, 0.0, 40, 1], [42.0, 0.1, -0.10, 60, 0.2],
  [44.2, 0.30, -0.30, 62, 0], [45.6, 0.25, -0.26, 58, 0.1], [48.4, 0.0, 0.0, 22, 1], [51.0, 0.0, 0.0, 10.5, 1], [54.4, 0.0, -0.02, 56, 0], [56, 0.0, 0.0, 62, 0],
]
export function look(t: number): Look {
  let i = 0; while (i < LOOKS.length - 2 && t > LOOKS[i + 1][0]) i++
  const a = LOOKS[i], b = LOOKS[i + 1], k = ease(a[0], b[0], t), m = (j: number) => a[j] + (b[j] - a[j]) * k
  return { yaw: m(1), pitch: m(2), fov: m(3), to: m(4) }
}
/** The middle of the Buddha's lap. */
export const BUDDHA = { x: 1256, y: 469, z: -2122 }
