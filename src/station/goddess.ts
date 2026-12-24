import { ball, join, limb, skin, type Skin } from './sculpt'

/** Tin Hau, who looks after people at sea, as she sits in her temples: robes, a tablet held in both hands, and a flat
 * crown with strings of beads before her face. Metres, sitting on y = 0 and facing +z. */

const board = (x: number, y: number, z: number, c: [number, number, number], h: [number, number, number]) => { const a = Math.abs(x - c[0]) - h[0], b = Math.abs(y - c[1]) - h[1], d = Math.abs(z - c[2]) - h[2]; return Math.hypot(Math.max(a, 0), Math.max(b, 0), Math.max(d, 0)) + Math.min(Math.max(a, b, d), 0) }

const robe = (x: number, y: number, z: number) => {
  const m = Math.abs(x)
  let d = ball(x, y, z, [0, 0.3, 0.06], [0.42, 0.3, 0.32])
  d = join(d, limb(m, y, z, [0.17, 0.42, 0.06], [0.23, 0.4, 0.32], 0.15, 0.14), 0.12)
  d = join(d, limb(m, y, z, [0.22, 0.38, 0.35], [0.25, 0.05, 0.38], 0.14, 0.17), 0.1)
  d = join(d, limb(x, y, z, [0, 0.4, -0.03], [0, 0.84, -0.04], 0.24, 0.19), 0.12)
  d = join(d, limb(m, y, z, [0.05, 0.9, -0.04], [0.22, 0.85, -0.03], 0.11, 0.1), 0.1)
  // folds, falling from the knees
  return d - 0.012 * Math.pow(0.5 + 0.5 * Math.sin(m * 62 + y * 5), 2) * (y < 0.4 && z > 0.2 ? 1 : 0)
}
const sleeves = (x: number, y: number, z: number) => {
  const m = Math.abs(x)
  let d = limb(m, y, z, [0.27, 0.83, -0.02], [0.36, 0.56, 0.1], 0.1, 0.11)
  d = join(d, limb(m, y, z, [0.36, 0.56, 0.1], [0.09, 0.64, 0.32], 0.105, 0.085), 0.06)
  d = join(d, ball(m, y, z, [0.17, 0.46, 0.33], [0.1, 0.2, 0.06]), 0.06)
  return d - 0.008 * Math.pow(0.5 + 0.5 * Math.sin((y - m) * 58), 2)
}
const collar = (x: number, y: number, z: number) => Math.min(limb(Math.abs(x), y, z, [0.02, 0.6, 0.2], [0.13, 0.96, 0.04], 0.026, 0.03), limb(Math.abs(x), y, z, [0.12, 0.1, 0.545], [0.06, 0.4, 0.46], 0.02, 0.02), board(x, y, z, [0, 0.52, 0.2], [0.21, 0.035, 0.05]))
const face = (x: number, y: number, z: number) => {
  const m = Math.abs(x)
  let d = ball(x, y, z, [0, 1.13, 0.01], [0.112, 0.142, 0.118])
  d = join(d, ball(m, y, z, [0.045, 1.085, 0.07], [0.048, 0.05, 0.048]), 0.04)
  d = join(d, limb(x, y, z, [0, 1.16, 0.118], [0, 1.105, 0.142], 0.011, 0.016), 0.02)
  d = join(d, ball(x, y, z, [0, 1.055, 0.115], [0.028, 0.011, 0.014]), 0.01)
  d = join(d, ball(m, y, z, [0.112, 1.1, 0], [0.018, 0.055, 0.028]), 0.02)
  d = join(d, limb(x, y, z, [0, 0.92, -0.02], [0, 1.04, 0], 0.062, 0.058), 0.03)
  return Math.min(d, ball(m, y, z, [0.035, 0.66, 0.4], [0.045, 0.055, 0.04]))
}
const hair = (x: number, y: number, z: number) => Math.max(ball(x, y, z, [0, 1.17, -0.03], [0.128, 0.142, 0.128]), z - 0.055 + (y - 1.24) * -0.9)
const crown = (x: number, y: number, z: number) => {
  let d = Math.min(ball(x, y, z, [0, 1.285, -0.01], [0.128, 0.06, 0.128]), board(x, y, z, [0, 1.365, 0.0], [0.15, 0.012, 0.23]))
  d = Math.min(d, limb(x, y, z, [0, 1.28, -0.01], [0, 1.36, 0], 0.05, 0.05), limb(Math.abs(x), y, z, [0.1, 1.27, 0.06], [0.19, 1.33, 0.02], 0.02, 0.012))
  for (const i of [-3, -2, -1, 0, 1, 2, 3]) d = Math.min(d, Math.max(limb(x, y, z, [i * 0.042, 1.36, 0.215], [i * 0.042, 1.24, 0.215], 0.011, 0.011) - 0.004 * Math.sin(y * 260), y - 1.37))
  return d
}
const tablet = (x: number, y: number, z: number) => board(x, y, z, [0, 0.76, 0.44 - (y - 0.76) * 0.05], [0.036, 0.15, 0.008])
const seat = (x: number, y: number, z: number) => Math.min(board(x, y, z, [0, 0.05, 0.04], [0.5, 0.05, 0.46]), board(x, y, z, [0, 0.5, -0.25], [0.44, 0.5, 0.035]))

/** robe, sleeves, trimmings, face, hair, crown, tablet, seat */
const PARTS = [robe, sleeves, collar, face, hair, crown, tablet, seat]
const all = (x: number, y: number, z: number) => { let d = join(robe(x, y, z), sleeves(x, y, z), 0.02); for (let i = 2; i < 8; i++) d = Math.min(d, PARTS[i](x, y, z)); return d }

export function goddessSkin(): Skin {
  const g = skin(all, [-0.56, -0.03, -0.34], [0.56, 1.42, 0.62], 0.0105), part = new Float32Array(g.pos.length / 3)
  for (let i = 0; i < part.length; i++) { let best = 9; for (let k = 0; k < 8; k++) { const d = PARTS[k](g.pos[i * 3], g.pos[i * 3 + 1], g.pos[i * 3 + 2]) - (k > 1 ? 0.002 : 0); if (d < best) { best = d; part[i] = k } }
    if (part[i] === 3) { // eyes, brows and lips are painted on
      const m = Math.abs(g.pos[i * 3]), y = g.pos[i * 3 + 1], on = (a: number, b: number, w: number, h: number) => ((m - a) / w) ** 2 + ((y - b) / h) ** 2 < 1
      if (g.pos[i * 3 + 2] > 0.05) { if (on(0.047, 1.133, 0.026, 0.009) || on(0.05, 1.168 - (m - 0.05) ** 2 * 6, 0.032, 0.0065)) part[i] = 4; else if (on(0, 1.055, 0.025, 0.011)) part[i] = 1 }
    }
  }
  return { ...g, part }
}
