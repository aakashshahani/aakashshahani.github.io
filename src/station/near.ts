/** Something in the picture that can be used: where it is, how big it is in metres, and what pressing it does. */
export type Thing = { name: string; x: number; y: number; z: number; r: number; go: () => void }
/** Column by column, as the graphics card has it: world to picture. */
export type Lens = { m: ArrayLike<number>; tall: number }

/** The nearest thing under the pointer. `px` and `py` run from -1 to 1, `wide` is the window's width over its height. */
export function under(all: Thing[], px: number, py: number, wide: number, { m, tall }: Lens, most = 32): Thing | null {
  let best: Thing | null = null, near = most
  for (const q of all) {
    const w = m[3] * q.x + m[7] * q.y + m[11] * q.z + m[15] // how far ahead
    if (w < 0.4 || w >= near) continue
    const x = (m[0] * q.x + m[4] * q.y + m[8] * q.z + m[12]) / w, y = (m[1] * q.x + m[5] * q.y + m[9] * q.z + m[13]) / w
    if (Math.hypot((px - x) * wide, py - y) < Math.max(0.03, (q.r * tall) / w)) { best = q; near = w }
  }
  return best
}
