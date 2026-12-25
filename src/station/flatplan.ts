import type { Seat } from './stands'

/** The plan of the flat, in numbers only: rooms, walls, doors, what stands where, and where a camera can be. It runs
 * along x: the front door at x = 0, the windows at the far end, the harbour on the side of +z. */

/** x0, x1, z0, z1 */
export type Rect = [number, number, number, number]
export const TALL = 2.6
/** the lowered ceiling of the kitchen, the corridor and the bathroom */
export const LOW = 2.35
export type RoomId = 'living' | 'corridor' | 'bath' | 'small' | 'main'
export const ROOMS: Record<RoomId, Rect> = {
  living: [0, 9.6, -1.7, 1.7],
  corridor: [1.15, 2.2, 1.7, 3.6],
  bath: [-0.85, 1.05, 1.8, 3.6],
  small: [2.3, 4.85, 1.8, 3.6],
  main: [0.95, 4.85, 3.7, 6.6],
}
/** The bays of the windows, beyond the walls: the harbour from the living room, the city from both bedrooms. */
export const BAYS = { harbour: [6.6, 9.1, 1.7, 2.15] as Rect, city: [9.6, 9.8, -1.45, 1.05] as Rect, main: [4.85, 5.3, 4.3, 5.9] as Rect, small: [4.85, 5.05, 2.3, 3.5] as Rect }

/** Everything between the rooms that nobody walks or looks through. */
export const WALLS: Rect[] = [
  [-0.1, 0, -1.8, 1.8], [-0.1, 9.8, -1.8, -1.7], [9.6, 9.8, -1.8, 2.3],
  [-0.95, 1.15, 1.7, 1.8], [2.2, 6.6, 1.7, 1.8], [6.6, 9.1, 2.15, 2.3], [9.1, 9.8, 1.7, 2.3], // the +z side, with the way into the corridor
  [-0.95, -0.85, 1.7, 3.7], [1.05, 1.15, 1.7, 2.2], [1.05, 1.15, 3.06, 3.7], [2.2, 2.3, 1.7, 2.2], [2.2, 2.3, 3.06, 3.7], // two doors that face each other
  [-0.95, 1.24, 3.6, 3.7], [2.1, 4.95, 3.6, 3.7], [4.85, 4.95, 1.7, 6.7],
  [0.85, 0.95, 3.6, 6.7], [0.85, 4.95, 6.6, 6.7],
]
/** The doorways, where two rooms meet, and the axis he goes through them along. */
const WAYS: ['x' | 'z', Rect][] = [['z', [1.15, 2.2, 1.5, 1.9]], ['x', [0.95, 1.25, 2.2, 3.06]], ['x', [2.1, 2.4, 2.2, 3.06]], ['z', [1.24, 2.1, 3.5, 3.8]]]

/** What stands in the way of somebody walking. The rug is not among them. */
export const FURNITURE: Record<string, Rect> = {
  fridge: [0, 0.66, -0.62, 0], sideCounter: [0, 0.6, -1.7, -0.62], hobCounter: [0.6, 2.66, -1.7, -1.1], bar: [2.05, 2.72, -1.1, 0.02],
  table: [3.5, 4.3, -1.7, -0.45], chairs: [3.0, 4.8, -1.56, -0.52],
  sideLeft: [5.12, 5.56, -1.7, -1.24], sofa: [5.6, 8.0, -1.7, -0.86], sideRight: [8.04, 8.48, -1.7, -1.24],
  armchair: [8.55, 9.35, -1.12, -0.36], coffee: [6.72, 7.72, -0.4, 0.12], lamp: [5.95, 6.25, 1.34, 1.64], television: [6.6, 9.1, 1.24, 1.7], plant: [9.12, 9.5, 0.86, 1.6],
  tub: [-0.85, 1.05, 2.9, 3.6], basin: [-0.2, 1.05, 1.8, 2.18], toilet: [-0.85, -0.24, 2.24, 2.64],
  smallBed: [2.9, 4.85, 1.8, 2.57], smallRobe: [2.3, 2.76, 1.8, 2.12], smallDesk: [4.36, 4.85, 2.62, 3.6],
  robe: [0.95, 1.56, 4.55, 6.6], bedside: [1.62, 2.08, 6.18, 6.6], bed: [2.14, 3.62, 4.6, 6.6], bedLamp: [3.75, 4.05, 6.26, 6.56], desk: [4.6, 4.85, 4.3, 5.9], leaf: [1.18, 1.24, 3.7, 4.54],
}
/** The things as high as the camera, which it comes in front of. */
const HIGH: Rect[] = [FURNITURE.robe, FURNITURE.smallRobe, FURNITURE.leaf, [0, 0.62, -1.7, 0.02], [0, 2.7, -1.7, -1.34], [5.95, 6.25, 1.34, 1.64]]

/** The edges and blocks people.ts asks for. */
export const EDGES: Rect = [-0.55, 9.3, -1.42, 6.32]
export const BLOCKS: Rect[] = [...WALLS, ...Object.values(FURNITURE), [6.6, 9.1, 1.7, 2.3], [4.85, 5.4, 4.3, 5.9]]
export const START = { x: 1.75, z: 0.95, heading: Math.PI / 2 }

/** What scripts/flat-light.mjs says about the light it wrote: another number here means that it has to be run again. */
export const LIGHT = { high: 774, dots: 77919, charts: 736 }

const PAD = 0.17
const inside = (x: number, z: number, [a, b, c, d]: Rect, m = 0) => x > a - m && x < b + m && z > c - m && z < d + m
export const roomAt = (x: number, z: number): RoomId => {
  for (const r of ['corridor', 'bath', 'small', 'main'] as const) if (inside(x, z, ROOMS[r], 0.05)) return r
  return 'living'
}
/** The part of the way from him to a camera, 0 to 1, that is not through a wall or something high. */
export function sees(x: number, z: number, cx: number, cz: number, pad = PAD): number {
  let k = 1; const dx = cx - x, dz = cz - z
  for (const list of [WALLS, HIGH]) for (const r of list) {
    let a = 0, b = 1
    for (const [p, d, lo, hi] of [[x, dx, r[0] - pad, r[1] + pad], [z, dz, r[2] - pad, r[3] + pad]]) {
      if (Math.abs(d) < 1e-6) { if (p <= lo || p >= hi) { a = 2; break } continue }
      const u = (lo - p) / d, v = (hi - p) / d; a = Math.max(a, Math.min(u, v)); b = Math.min(b, Math.max(u, v))
    }
    // he can stand nearer to a wall than the camera may be: what he is in already does not count, unless it goes further in
    if (a < b && a < k) { if (a > 0) k = a; else if (inside(cx, cz, r, pad)) k = 0 }
  }
  return k
}
/** Keeps the camera out of the walls: straight behind him where there is room, or else inside the room he is in. */
export function follow(cx: number, cz: number, x: number, z: number): [number, number, number] {
  const spots: [number, number][] = [[cx, cz]]
  const r = ROOMS[roomAt(x, z)]
  spots.push([Math.min(r[1] - PAD, Math.max(r[0] + PAD, cx)), Math.min(r[3] - PAD, Math.max(r[2] + PAD, cz))])
  // in a doorway: the line of the opening
  for (const [axis, w] of WAYS) if (inside(x, z, w, 0.35)) spots.push(axis === 'x' ? [cx, (w[2] + w[3]) / 2] : [(w[0] + w[1]) / 2, cz])
  let best = [x, z], far = -1
  for (const [i, [a, b]] of spots.entries()) {
    const k = sees(x, z, a, b), px = x + (a - x) * k, pz = z + (b - z) * k, d = Math.hypot(px - x, pz - z) - i * 0.12
    if (d > far + 1e-6) { far = d; best = [px, pz] }
  }
  return [best[0], best[1], roof(best[0], best[1])]
}
/** The highest a camera may be. */
export const roof = (x: number, z: number) => (z > 1.62 && z < 3.7 && x < 2.3) || (x < 2.95 && z < 1.8) ? LOW - 0.17 : x > 9.0 && z < 1.8 ? 2.12 : z > 1.1 && z < 1.8 && x > 5 ? 2.12 : TALL - 0.2

const E = Math.PI / 2
/** Where he can sit: on the sofa, facing the television and the water, and on the foot of the bed. `view` is the way the camera looks. */
export const FLAT_SEATS: (Seat & { view: number })[] = [{ x: 6.18, z: -1.2, heading: 0, height: 0.43, in: [6.18, -0.52], view: 1.2 }, { x: 7.98 - 0.42, z: -1.2, heading: 0, height: 0.43, in: [6.4, -0.55], view: 1.2 }, { x: 3.12, z: 4.86, heading: Math.PI, height: 0.5, in: [3.12, 4.2], view: 1.4 }]
/** What there is to do, and where he stands for it (`at`, `heading`); the sign hangs at `sign`. */
export const DEEDS = {
  lights: { name: 'Switch the lights', at: [2.66, 1.14] as [number, number], heading: 0, sign: [2.62, 1.22, 1.66] },
  curtains: { name: 'Draw the curtains', at: [8.75, 0.55] as [number, number], heading: E, sign: [9.5, 1.5, -0.2] },
  tv: { name: 'Switch the television on', at: [8.3, 0.6] as [number, number], heading: -0.4, sign: [7.55, 1.02, 1.36] },
  fridge: { name: 'Take a drink from the fridge', at: [1.42, -0.32] as [number, number], heading: -E, sign: [0.68, 1.05, -0.32] },
  view: { name: 'Look out of the window', at: [8.55, 0.72] as [number, number], heading: 0.42, sign: [8.6, 1.5, 2.0] },
  prints: { name: 'Look at the pictures', at: [4.42, -0.12] as [number, number], heading: 0, sign: [4.42, 1.82, 1.66] },
  sofa: { name: 'Sit on the sofa', at: [6.18, -0.52] as [number, number], heading: 0, sign: [6.6, 0.7, -1.2] },
  out: { name: 'Go out', at: [0.66, 0.95] as [number, number], heading: -E, sign: [0.05, 1.3, 0.95] },
} satisfies Record<string, { name: string; at: [number, number]; heading: number; sign: number[] }>
export type Deed = keyof typeof DEEDS
/** Nearer to the front door than this, going towards it, he is on his way out. */
export const EXIT = { x: 0.42, z: 0.95 }

/** Corners he can go round, from the bed to the window: enough to get from anywhere to anywhere in straight lines. */
const TURNS: [number, number][] = [[0.66, 0.95], [1.42, -0.3], [1.68, 0.8], [1.68, 2.63], [0.72, 2.53], [2.52, 2.81], [2.7, 3.0], [3.8, 3.1], [1.68, 3.95], [1.95, 4.2], [3.3, 4.2], [4.15, 4.2], [4.2, 5.6], [2.95, 0.5], [5.2, 0.2], [6.2, 0.5], [6.25, -0.6], [8.2, -0.55], [8.2, 0.55], [8.75, 0.55]]
const clear = (a: [number, number], b: [number, number]) => {
  const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.04)
  for (let i = 1; i <= n; i++) { const x = a[0] + ((b[0] - a[0]) * i) / n, z = a[1] + ((b[1] - a[1]) * i) / n; if (BLOCKS.some((r) => inside(x, z, r, 0.24))) return false }
  return true
}
/** The shortest way round the furniture and through the doors, as Walker.walk takes it. */
export function route(x: number, z: number, to: [number, number]): [number, number][] {
  const all: [number, number][] = [[x, z], ...TURNS, to], far = all.map((_, i) => (i ? Infinity : 0)), by = all.map(() => -1), open = new Set(all.keys())
  while (open.size) {
    let i = -1; for (const k of open) if (i < 0 || far[k] < far[i]) i = k
    open.delete(i); if (far[i] === Infinity || i === all.length - 1) break
    for (const k of open) { const d = far[i] + Math.hypot(all[k][0] - all[i][0], all[k][1] - all[i][1]); if (d < far[k] && clear(all[i], all[k])) { far[k] = d; by[k] = i } }
  }
  const out: [number, number][] = []; for (let i = by[all.length - 1] < 0 ? 0 : all.length - 1; i > 0; i = by[i]) out.unshift(all[i])
  return out.length ? out : [to]
}
