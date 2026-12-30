/** Manners towards whoever is watching: people keep out of the space between the camera and him. Only numbers here. */

/** Metres somebody keeps to the side of the line from the lens to him: past that they are out of the picture before they are near. */
export const WIDE = 1.8

export interface View { cx: number; cz: number; hx: number; hz: number; vx: number; vz: number }
export interface Way { x: number; z: number; /** which side of the line they have chosen, until they are past */ side: number }

/** Somebody at x, z wants to walk with the speed u, v. Write into `out` how to walk instead, and say whether that is different.
 * They see him coming, and step off his line in good time; whoever is already in the way goes out of it by the shortest way. */
export function aside(x: number, z: number, u: number, v: number, q: View, out: Way, wide = WIDE) {
  const l = Math.hypot(q.hx - q.cx, q.hz - q.cz)
  if (l < 0.4) return false
  // seen from the lens: a is towards him, b across
  const ax = (q.hx - q.cx) / l, az = (q.hz - q.cz) / l, dx = x - q.cx, dz = z - q.cz
  const a = dx * ax + dz * az, b = dx * az - dz * ax, off = Math.abs(b)
  let va = u * ax + v * az, vb = u * az - v * ax
  const his = q.vx * ax + q.vz * az, over = q.vx * az - q.vz * ax, inside = a > -1.2 && a < l + 0.35
  if (off >= wide) {
    out.side = 0
    // alongside and about to cross: not through here
    if (!inside || off > wide + 0.5 || (vb - over) * b >= 0) return false
    vb = over; va = his > 0.3 ? Math.min(va, -0.9) : a > l * 0.5 ? 1.1 : -1.1
  } else {
    const closing = a > l ? his - va : va - his, far = a > l ? a - l - 0.35 : -1.2 - a
    if (!inside && (closing < 0.15 || far / closing > 5)) return false
    if (!out.side) out.side = off < 0.15 ? (vb < 0 ? -1 : 1) : Math.sign(b)
    const need = Math.min(1.5, inside ? 0.5 + (wide - off) * 1.6 : (wide + 0.1 - out.side * b) / Math.max(0.5, far / closing))
    const away = (vb - (inside ? over : 0)) * out.side
    if (away < need) vb = out.side * need + (inside ? over : 0)
    if (inside && Math.abs(va - his) < 0.5) va = his > 0.3 ? his - 0.8 : va // not beside him all the way
  }
  const s = Math.min(1, 2 / Math.max(0.01, Math.hypot(va, vb)))
  out.x = (ax * va + az * vb) * s; out.z = (az * va - ax * vb) * s
  return true
}

/** Is somebody standing right in the picture, between the lens and him or up against the glass? `gone`: they are out of it
 * already, and come back only when they are well clear, so nobody flickers. */
export function blocks(x: number, z: number, q: View, gone = false) {
  const l = Math.hypot(q.hx - q.cx, q.hz - q.cz) || 1, ax = (q.hx - q.cx) / l, az = (q.hz - q.cz) / l, dx = x - q.cx, dz = z - q.cz
  const a = dx * ax + dz * az, off = Math.abs(dx * az - dz * ax), m = gone ? 0.25 : 0
  return (Math.hypot(dx, dz) < 1.3 + m && a > -0.25 - m && off < Math.max(0, a) * 0.85 + 0.45 + m) || (a > 0 && a < l - 0.3 + m && off < 0.42 + m)
}

/** Somebody on foot, and how they are going: metres and metres a second. */
export interface Body { x: number; z: number; u: number; v: number }
/** Who is about where he is: `people` with a round or a place of their own, and the `street` full of everybody else.
 * Each lot writes itself down here as it moves, for the other lot to walk round. */
export const among: { people: readonly Body[]; street: readonly Body[]; /** where something is going on that everyone near it looks at, and how far that goes */ see: { x: number; y: number; z: number; near: number } | null } = { people: [], street: [], see: null }

/** Shoulder to shoulder, with a hand's breadth between them. */
export const APART = 0.74
/** Somebody at x, z walks along the unit direction fx, fz with the speed `go`. How fast must they drift to their left (less
 * than nothing: right) so as to pass this other one, and how much of their speed do they keep? Added to `out`.
 * Head on, both of them keep to their right, so nobody dances. */
export function pass(x: number, z: number, fx: number, fz: number, go: number, o: Body, out: { left: number; keep: number }, room = APART) {
  const dx = o.x - x, dz = o.z - z, a = dx * fx + dz * fz
  if (a < 0 || a > 5) return
  const b = dx * fz - dz * fx, off = Math.abs(b) // b: to their left
  if (off >= room + 1.4) return
  const over = o.u * fz - o.v * fx, closing = go - (o.u * fx + o.v * fz)
  if (closing < 0.1 && a > room) return
  const left = Math.max(0, a - room * 0.6) / Math.max(0.1, closing) // seconds until they are level
  if (left > 2.6) return
  const at = b + over * left // where the other one will be by then
  if (Math.abs(at) >= room) return
  const s = at >= -0.1 ? -1 : 1, need = (room - Math.abs(at)) / Math.max(0.55, left)
  if (need > Math.abs(out.left)) out.left = s * Math.min(1.1, need)
  if (a < room * 1.3 && off < room * 0.7) out.keep = Math.min(out.keep, 0.45)
}
