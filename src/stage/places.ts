import type { Look, Shape } from './load'
import { LOOKS } from './shapes'

const RAD = Math.PI / 180
/** The globe seen from above a place, with the bars there raised in red. */
export function face([lat, lng]: readonly [number, number]): { look: Look; ring: [number, number, number]; alter: (s: Shape) => Shape } {
  const a = lat * RAD, o = lng * RAD, d: [number, number, number] = [Math.cos(a) * Math.sin(o), Math.sin(a), Math.cos(a) * Math.cos(o)]
  return {
    look: { ...LOOKS.globe.look, yaw: o - 0.12, pitch: a * 0.8, spin: 0 },
    ring: [d[0], d[1] + 1, d[2]],
    alter: (s) => {
      const o = { ...s, pos: s.pos.slice(), half: s.half.slice(), rgb: s.rgb.slice() }
      for (let i = 0; i < s.count; i++) {
        const x = s.pos[i * 3], y = s.pos[i * 3 + 1] - 1, z = s.pos[i * 3 + 2], r = Math.hypot(x, y, z)
        if ((x * d[0] + y * d[1] + z * d[2]) / r < 0.99965) continue
        const h = 0.3
        for (let k = 0; k < 3; k++) { o.pos[i * 3 + k] = d[k] * (0.94 + h / 2) + (k === 1 ? 1 : 0) + ([x, y, z][k] / r - d[k]) * 0.9; o.rgb[i * 3 + k] = [240, 81, 47][k] }
        o.half[i * 3 + 1] = h / 2
      }
      return o
    },
  }
}
