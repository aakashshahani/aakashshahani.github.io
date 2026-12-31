import type { Look, Shape } from './load'

/** How much smaller a shape has to be, and how far it has to move, to stay inside its box: all of it, from where it is seen and while it sways or turns. */
export interface Fit { k: number; x: number; y: number }
/** how wide the eye sees, and how far a shape sways to either side, in radians */
export const FOV = 0.46, SWAY = 0.2

/** `size` is how wide the square is that the eye's view fills, in px; `w` and `h` the box. */
export function fit(s: Shape, look: Look, size: number, w: number, h: number): Fit {
  const dist = look.r / Math.sin(FOV / 2), f = 1 / Math.tan(FOV / 2), yaws = look.spin ? [0, 1, 2, 3, 4, 5, 6, 7].map((i) => (i * Math.PI) / 4) : [-SWAY, 0, SWAY]
  let l = 9, r = -9, b = 9, t = -9
  for (const add of yaws) {
    const a = look.yaw + add, sa = Math.sin(a), ca = Math.cos(a), sp = Math.sin(look.pitch), cp = Math.cos(look.pitch)
    for (let i = 0; i < s.count; i += 3) {
      const o = i * 3; if (!s.half[o]) continue
      // both ends of an upright bar; the few that lie or lean are short
      const x = s.pos[o], z = s.pos[o + 2], hy = s.half[o + 1]
      for (const y of [s.pos[o + 1] - look.mid - hy, s.pos[o + 1] - look.mid + hy]) {
        const right = x * ca - z * sa, back = x * sa + z * ca, up = y * cp - back * sp, near = dist - (y * sp + back * cp), px = (right * f) / near, py = (up * f) / near
        if (px < l) l = px; if (px > r) r = px; if (py < b) b = py; if (py > t) t = py
      }
    }
  }
  if (l > r) return { k: 1, x: 0, y: 0 }
  // half the size of the shape in px, and where its middle is
  const W = ((r - l) / 2) * (size / 2), H = ((t - b) / 2) * (size / 2), k = Math.min(1, (w / 2) * 0.98 / W, (h / 2) * 0.98 / H)
  const cx = ((l + r) / 2) * (size / 2) * k, cy = -((t + b) / 2) * (size / 2) * k, roomX = Math.max(0, w / 2 - W * k), roomY = Math.max(0, h / 2 - H * k)
  // moved only as far as it has to be
  return { k, x: Math.max(-roomX - cx, Math.min(roomX - cx, 0)), y: Math.max(-roomY - cy, Math.min(roomY - cy, 0)) }
}
