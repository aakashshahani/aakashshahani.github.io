/** The maps of the way along the water, unpacked, and how to find oneself in them: see promenade.ts. */

export type Row = [number, number, number, number]
/** a lane of the road, a point every three metres: x, z, how high */
export type Lane = [number, number, number][]
export interface Ways {
  x: number; z: number; w: number; d: number
  /** the middle of the footbridge every three metres, from the top down: x, z, how high, half its width */
  way: Row[]
  /** x, height, z and what kind: 0 a tall one over the road, 1 low, 2 low and on the footbridge */
  lamps: Row[]
  trees: [number, number, number, number, number][]
  quay: [number, number][][]
  /** the road beside: a lane going his way and one coming, each from its start: x, z, how high */
  road: [number, number, number][][]
  /** the outline of a big house further on, whose coarse shape makes way too */
  house: [number, number][]
  /** the railing over the water, a post every metre and a half (only between the footbridge and the harbour front) */
  rail?: [number, number][]
  walk: Uint16Array; tall: Uint16Array; ground: Uint16Array
  /** three maps of a quarter of a metre: how far inside the road, the land, the green */
  mask: Uint8Array; lit: Uint8Array
  /** where the coarse shapes of the city further off make way: 1. Between the footbridge and the harbour front also which spots its maps
   * are for: 2 for the whole metre, 4, 8, 16 and 32 for its quarters */
  gone: Uint8Array
}
/** Unpack ways.gz: a heading, then the maps one after another, the heights as steps from one dot to the next. */
export function unpack(b: Uint8Array): Ways {
  const n = new DataView(b.buffer, b.byteOffset).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(b.subarray(4, 4 + n))) as Ways, { w, d } = head
  let at = 4 + n
  const rows = (w: number, h: number) => { const o = new Uint16Array(w * h), n = w * h; for (let z = 0; z < h; z++) for (let x = 0, v = 0; x < w; x++) { const i = z * w + x; v = (v + (b[at + i] | (b[at + n + i] << 8))) & 0xffff; o[i] = v } at += n * 2; return o }
  const walk = rows(w * 2, d * 2), tall = rows(w, d), ground = rows(w, d), m = w * d * 16, mask = new Uint8Array(m * 4)
  for (let c = 0; c < 3; c++) { for (let j = 0; j < d * 4; j++) for (let i = 0, v = 0; i < w * 4; i++) { const q = j * w * 4 + i; v = (v + b[at + q]) & 255; mask[q * 4 + c] = v } at += m }
  const lit = b.slice(at, at + w * d * 4); at += w * d * 4
  return { ...head, walk, tall, ground, mask, lit, gone: b.slice(at, at + w * d) }
}

/** Is this spot within an outline without dents, whichever way round it was drawn? */
export function within(line: [number, number][], x: number, z: number) {
  let left = 0, right = 0
  for (let i = 0; i < line.length; i++) { const [a, b] = line[i], [c, d] = line[(i + 1) % line.length]; if ((c - a) * (z - b) - (d - b) * (x - a) > 0) left++; else right++ }
  return !left || !right
}
/** How far along the footbridge a spot is, in metres from its first point, and how far to the water's side of its middle. */
export function along(way: Row[], x: number, z: number) {
  let best = 1e9, s = 0, side = 0, run = 0
  for (let i = 1; i < way.length; i++) {
    const [a, b] = way[i - 1], [c, d] = way[i], l = Math.hypot(c - a, d - b), t = ((x - a) * (c - a) + (z - b) * (d - b)) / l / l, u = Math.max(i === 1 ? -9 : 0, Math.min(i === way.length - 1 ? 1e3 : 1, t)), e = Math.hypot(x - a - u * (c - a), z - b - u * (d - b))
    if (e < best) { best = e; s = run + u * l; side = ((x - a) * (d - b) - (z - b) * (c - a)) / l }
    run += l
  }
  return { s, side, long: run }
}

/** How high the footbridge is at a spot on it or just beside it; null where there is none. */
export function aloft(way: Row[], x: number, z: number) {
  let run = 0; const { s, side, long } = along(way, x, z)
  if (s < 0 || s > long) return null
  for (let i = 1; i < way.length; i++) {
    const [a, b, y, w] = way[i - 1], [c, d, v, u] = way[i], l = Math.hypot(c - a, d - b)
    if (s <= run + l || i === way.length - 1) { const k = Math.min(1, (s - run) / l); return Math.abs(side) < w + (u - w) * k + 1 ? y + (v - y) * k : null }
    run += l
  }
  return null
}
/** The nearest spot between the walls of the footbridge, `room` away from them; the spot itself where there is no footbridge or it is well clear. */
export function between(way: Row[], x: number, z: number, room: number): [number, number] {
  if (aloft(way, x, z) === null) return [x, z]
  let best = 1e9, out: [number, number] = [x, z]
  for (let i = 1; i < way.length; i++) {
    const [a, b, , w] = way[i - 1], [c, d, , u] = way[i], l = Math.hypot(c - a, d - b), dx = (c - a) / l, dz = (d - b) / l, t = Math.max(0, Math.min(l, (x - a) * dx + (z - b) * dz)), e = Math.hypot(x - a - dx * t, z - b - dz * t)
    if (e >= best) continue
    const side = (x - a) * dz - (z - b) * dx, free = w + ((u - w) * t) / l - room, over = side - Math.max(-free, Math.min(free, side)); best = e; out = [x - dz * over, z + dx * over]
  }
  return out
}
/** One lane that goes on into another. Where they run side by side the first is left at the second's beginning, and what lies between them is
 * made up over the next forty metres. */
export function joined(a: Lane, b: Lane): Lane {
  let i = 0, best = 1e9
  a.forEach(([x, z], k) => { const d = Math.hypot(x - b[0][0], z - b[0][1]); if (d < best) { best = d; i = k } })
  const off = a[i].map((v, c) => v - b[0][c]), all: Lane = [...a.slice(0, i), ...b.map((p, k) => { const u = Math.max(0, 1 - k / 14), w = u * u * (3 - 2 * u); return p.map((v, c) => v + off[c] * w) as Lane[number] })]
  // a point every three metres again: the cars count on that
  const out: Lane = [all[0]]; let left = 3
  for (let k = 1; k < all.length; k++) {
    let p = all[k - 1]; const q = all[k]; let l = Math.hypot(q[0] - p[0], q[1] - p[1])
    while (l >= left) { const u = left / l; p = p.map((v, c) => v + (q[c] - v) * u) as Lane[number]; out.push(p); l -= left; left = 3 }
    left -= l
  }
  return out
}
/** The boards by the water: at which post of the railing, how many metres in from it, and whose. The shops are made up. */
export const BOARDS = [
  { id: 'cafe', post: 34, back: 8.6, zh: '月球茶餐廳', en: 'Moon Cafe', more: '奶茶 菠蘿包', plain: 'Milk tea, pineapple buns', paper: '#f6e7c4', ink: '#8c1f18' },
  { id: 'tailor', post: 112, back: 8.6, zh: '海風洋服', en: 'Sea Breeze Tailors', more: '西裝 補衫', plain: 'Suits made, shirts mended', paper: '#dfe6e2', ink: '#1a3350' },
  { id: 'seafood', post: 196, back: 8.6, zh: '大眼雞海鮮酒家', en: 'Big Eye Seafood', more: '蝦 蟹 蜆 魷魚', plain: 'Prawns, crab, clams, squid', paper: '#cfe7ec', ink: '#0d4657' },
]
/** Where one stands to walk to the footbridge from the end of the harbour front, and which way one looks. */
export const START: [number, number, number] = [526, -93, 2.53]
interface Area { x: number; z: number; w: number; d: number }
/** The city's ground, told where the picture of its kinds lies here. */
export function moved(s: string, from: Area, to: Area) {
  const at = (v: Area) => `( w.xz - vec2( ${v.x}.0, ${v.z}.0 ) ) / vec2( ${v.w}.0, ${v.d}.0 )`
  if (!s.includes(at(from))) throw new Error('the ground no longer reads its mask the way this expects')
  return s.replaceAll(at(from), at(to))
}
