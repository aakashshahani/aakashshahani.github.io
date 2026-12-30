import type { Hue, Parts, V3 } from './parts.ts'
import { bit } from './parts.ts'
import { FLAG, LOOK, POSTER, TIMES } from './sheet.ts'
import type { Town } from './fronts.ts'

/** What stands along the kerb: railings, bus shelters, the lights where one crosses and the words before one's feet, bins, and the lids in the road. */

export type Line = [number, number][]
const RAIL: Hue = [0.50, 0.53, 0.52], POST: Hue = [0.20, 0.21, 0.21], ORANGE: Hue = [0.70, 0.30, 0.08]
/** Where railings stand, as boxes on the map: they are put where people would else walk into the road, near the crossings. */
export const RAILED: [number, number, number, number][] = [[88, -74, 93.4, -52], [112, -86, 116, -44], [-206, -70, -196, -50], [-200, -90, -188, -48], [-60, -16.5, -20, -12], [-60, -80, -40, -20], [142, -32, 214, -26], [-150, -9, -112, 2], [90, 3, 119, 8], [30, 5, 66, 11]]
/** the shelters: near which spot of the kerb, and does it keep clear of the railings */
export const STOPS: Line = [[87.4, -84.5], [-198.6, -80], [176, -33], [8, 11.5], [-34, -15]]
/** Where one crosses: the pole, which way one looks from it over the road, and from which side the cars come. */
export const LIGHTS: [number, number, number, number, 'left' | 'right'][] = [[69.3, -26.4, 0, 1, 'right'], [78.6, -26.8, 0, 1, 'right'], [70.2, -7.4, 0, -1, 'left'], [78.9, -7.0, 0, 1, 'right'], [86.9, -6.6, 0, 1, 'right'], [79.0, 6.2, 0, -1, 'left'], [87.6, 5.8, 0, -1, 'left'], [130, -30.4, 0, 1, 'right'], [138.8, -30.9, 0, 1, 'right'], [130.8, -13.6, 0, -1, 'left'], [127.9, -12.6, 0, 1, 'right'], [120.4, -12.2, 0, 1, 'right'], [121.0, 6.3, 0, -1, 'left'], [128.6, 6.1, 0, -1, 'left']]
/** words on the road before the first stripe: x, z, and which way whoever reads them walks */
export const WORDS: [number, number, number, number, 'left' | 'right'][] = [[73.8, -24.9, 0, 1, 'right'], [74.4, -8.8, 0, -1, 'left'], [83, -5.4, 0, 1, 'right'], [83.2, 5.0, 0, -1, 'left'], [134.3, -29.1, 0, 1, 'right'], [135, -15.4, 0, -1, 'left'], [124, -10.9, 0, 1, 'right'], [124.7, 4.8, 0, -1, 'left']]

const within = (x: number, z: number, [a, b, c, d]: [number, number, number, number]) => x > a && x < c && z > b && z < d
/** the kerb cut into straight pieces of about `step` metres: middle, way along it, and the way on to the pavement */
export function pieces(lines: Line[], step: number, paved: Town['paved']) {
  const out: { x: number; z: number; dx: number; dz: number; nx: number; nz: number; l: number }[] = []
  for (const line of lines) {
    let [px, pz] = line[0]
    for (let i = 1; i < line.length; i++) {
      const [qx, qz] = line[i]; let L = Math.hypot(qx - px, qz - pz); if (L < step * 0.6 && i < line.length - 1) continue
      const n = Math.max(1, Math.round(L / step)), dx = (qx - px) / L, dz = (qz - pz) / L; let nx = -dz, nz = dx; const mx = (px + qx) / 2, mz = (pz + qz) / 2; if (paved(mx + nx * 0.9, mz + nz * 0.9)) { nx = -nx; nz = -nz }
      for (let k = 0; k < n; k++) out.push({ x: px + dx * L * ((k + 0.5) / n), z: pz + dz * L * ((k + 0.5) / n), dx, dz, nx, nz, l: L / n }); px = qx; pz = qz; L = 0
    }
  }
  return out
}

export function kerbs(at: (x: number, z: number) => Parts, lines: Line[], town: Town) {
  const solid: [number, number, number][] = [], queues: { x: number; z: number; dx: number; dz: number; turn: number }[] = [], all = pieces(lines, 2, town.paved)
  // the shelters first, so that the railings leave room for them
  const stops: [number, number][] = []
  for (const [sx, sz] of STOPS) {
    const near = all.reduce((b, p) => (Math.hypot(p.x - sx, p.z - sz) < Math.hypot(b.x - sx, b.z - sz) ? p : b)), { nx, nz } = near, turn = Math.atan2(-nx, -nz), x = near.x + nx * 1.15, z = near.z + nz * 1.15; if (Math.hypot(near.x - sx, near.z - sz) > 6) continue
    const cs = Math.cos(turn), sn = Math.sin(turn), spot = (r: number, o: number): [number, number] => [x + r * cs + o * sn, z - r * sn + o * cs]
    if (![-2.2, -1, 0, 1, 2.2].every((r) => town.free(...spot(r, -0.7)) && town.free(...spot(r, -1.6)))) continue
    const y = town.level(x, z), p = at(x, z).at(x, y, z, turn), roof: Hue = [0.23, 0.25, 0.26]; stops.push([x, z]) // out is towards the road
    p.box([-2.4, 2.42, -0.85], [2.4, 2.54, 0.55], roof, 'metal', 'fklrt').quad([[-2.4, 2.42, -0.85], [2.4, 2.42, -0.85], [2.4, 2.42, 0.55], [-2.4, 2.42, 0.55]], [0.85, 0.86, 0.84]).box([-1.6, 2.37, -0.2], [1.6, 2.41, -0.08], [1, 0.95, 0.86, 1], 'lamp', 'flrb')
    for (const r of [-2.25, 2.25]) p.tube([r, 0, -0.78], [r, 2.44, -0.78], 0.045, roof, 'metal'); p.tube([-0.75, 0, -0.78], [-0.75, 2.44, -0.78], 0.035, roof, 'metal')
    p.quad([[-0.7, 0.35, -0.78], [2.2, 0.35, -0.78], [2.2, 2.2, -0.78], [-0.7, 2.2, -0.78]], [0.5, 0.6, 0.6], 'glass').box([-0.4, 0.42, -0.66], [1.9, 0.47, -0.32], [0.48, 0.49, 0.50], 'metal', 'fklrtb'); for (const r of [-0.2, 1.7]) p.box([r - 0.02, 0, -0.56], [r + 0.02, 0.42, -0.44], roof, 'metal', 'fklr')
    // the advertisement at its end, lit from inside, seen from both sides
    p.box([-2.42, 0.28, -0.72], [-2.20, 2.12, 0.40], roof, 'metal', 'fktb').print([[-2.43, 0.36, -0.66], [-2.43, 0.36, 0.34], [-2.43, 2.04, 0.34], [-2.43, 2.04, -0.66]], POSTER[stops.length % 2], 1).print([[-2.19, 0.36, 0.34], [-2.19, 0.36, -0.66], [-2.19, 2.04, -0.66], [-2.19, 2.04, 0.34]], POSTER[(stops.length + 1) % 2], 1)
    // and the pole with its numbers
    p.tube([3.1, 0, 0.35], [3.1, 2.9, 0.35], 0.035, [0.75, 0.76, 0.76], 'metal'); for (const e of [1, -1]) { const a = 3.1 + 0.03 * e, l = e > 0 ? 0.62 : 0.14, r = e > 0 ? 0.14 : 0.62; p.print([[a, 2.0, l + 0.24], [a, 2.0, r + 0.24], [a, 2.94, r + 0.24], [a, 2.94, l + 0.24]], FLAG, 0).print([[a, 1.05, l - 0.26 + 0.24], [a, 1.05, r - 0.26 + 0.24], [a, 1.80, r - 0.26 + 0.24], [a, 1.80, l - 0.26 + 0.24]], TIMES, 0) }
    for (const r of [-2.3, 2.3, 3.1]) solid.push([...spot(r, r > 3 ? 0.35 : -0.5), 0.3]); for (let r = -0.4; r <= 1.9; r += 0.5) solid.push([...spot(r, -0.55), 0.3])
    queues.push({ x: spot(2.7, 0.1)[0], z: spot(2.7, 0.1)[1], dx: -cs, dz: sn, turn })
  }
  let run = 0
  for (const q of all) {
    const x = q.x + q.nx * 0.12, z = q.z + q.nz * 0.12
    if (!RAILED.some((r) => within(q.x, q.z, r)) || stops.some(([a, b]) => Math.hypot(a - x, b - z) < 5.5) || LIGHTS.some(([a, b]) => Math.hypot(a - x, b - z) < 2.2)) { run = 0; continue }
    if (run++ % 9 > 6) continue // here and there a way through
    if (!town.free(x + q.nx * 0.5, z + q.nz * 0.5)) continue
    const y = Math.max(town.level(x + q.nx * 0.3, z + q.nz * 0.3), town.level(x, z)), h = q.l / 2, p = at(x, z).at(x, y, z, Math.atan2(-q.nx, -q.nz))
    p.quad([[-h, 0.14, 0], [h, 0.14, 0], [h, 0.98, 0], [-h, 0.98, 0]], RAIL, 'bars', [0, 0, Math.min(1, q.l / 2.5), 1]).box([-h, 0.98, -0.025], [h, 1.03, 0.025], RAIL, 'metal', 'fktb').box([-h, 1.09, -0.03], [h, 1.14, 0.03], RAIL, 'metal', 'fktb').box([-h, 0.10, -0.02], [h, 0.14, 0.02], RAIL, 'metal', 'fktb').box([-h - 0.03, -0.1, -0.03], [-h + 0.03, 1.12, 0.03], RAIL, 'metal', 'fklr')
    for (let s = -h; s <= h; s += 0.45) solid.push([x + q.dx * s, z + q.dz * s, 0.1])
  }
  // the lights for people: a pole, the two little men, and the yellow box that ticks
  for (const [x, z, dx, dz] of LIGHTS) {
    const y = town.level(x, z), p = at(x, z).at(x, y, z, Math.atan2(-dx, -dz)); solid.push([x, z, 0.2]) // out is towards whoever comes over from the other side... and they look at this one
    p.tube([0, -0.1, 0], [0, 3.1, 0], 0.055, [0.72, 0.73, 0.72], 'metal', 8).tube([0, 0, 0], [0, 0.5, 0], 0.075, POST, 'metal', 8)
    for (const e of [1, -1]) { const f = (a: V3): V3 => [a[0] * e, a[1], a[2] * e]; p.quad([f([-0.17, 2.18, 0.24]), f([0.17, 2.18, 0.24]), f([0.17, 2.82, 0.24]), f([-0.17, 2.82, 0.24])], [0.03, 0.03, 0.03]).quad([f([-0.13, 2.52, 0.245]), f([0.13, 2.52, 0.245]), f([0.13, 2.78, 0.245]), f([-0.13, 2.78, 0.245])], [1, 0.10, 0.06, 1], 'man', [0.5, 0, 1, 1]).quad([f([-0.13, 2.22, 0.245]), f([0.13, 2.22, 0.245]), f([0.13, 2.48, 0.245]), f([-0.13, 2.48, 0.245])], [0.10, 1, 0.42, 1], 'man', [0, 0, 0.5, 1]) }
    p.box([-0.17, 2.18, -0.235], [0.17, 2.82, 0.235], [0.10, 0.10, 0.11], 'metal', 'lrtb').box([-0.09, 1.02, 0.05], [0.09, 1.32, 0.19], [0.90, 0.68, 0.06], 'plain', 'fklrtb').box([-0.05, 1.10, 0.19], [0.05, 1.20, 0.20], [0.75, 0.08, 0.06, 1], 'lamp', 'f')
  }
  for (const [x, z, dx, dz, way] of WORDS) { const p = at(x, z).at(x, 0, z, Math.atan2(dx, dz)), y = (r: number, o: number) => { const q = p.to([r, 0, o]); return town.level(q[0], q[2]) + 0.012 }, l = 0.75; // read walking on, so its foot is at one's own feet
    p.print([[l, y(l, -0.7), -0.7], [-l, y(-l, -0.7), -0.7], [-l, y(-l, 0.7), 0.7], [l, y(l, 0.7), 0.7]], LOOK[way], 0, 1, 'floor') }
  // orange bins, every so often where nothing else stands
  all.forEach((q, i) => { if (i % 23 !== 7) return; const x = q.x + q.nx * 0.55, z = q.z + q.nz * 0.55; if (x < -240 || x > 300 || (x > 10 && x < 62 && z > -42 && z < -18) || !town.free(x, z) || solid.some(([a, b]) => Math.hypot(a - x, b - z) < 1.6) || WORDS.some(([a, b]) => Math.hypot(a - x, b - z) < 7)) return
    const y = town.level(x, z), p = at(x, z).at(x, y, z, Math.atan2(q.nx, q.nz)); p.tube([0, 0, 0], [0, 0.82, 0], 0.24, ORANGE, 'plain', 12).tube([0, 0.80, 0], [0, 0.98, 0], 0.255, [0.12, 0.12, 0.12], 'plain', 12); for (let k = 0; k < 6; k++) { const a = (k / 6) * 6.2832, b = ((k + 1) / 6) * 6.2832; p.quad([[0, 1.02, 0], [Math.sin(a) * 0.27, 0.97, Math.cos(a) * 0.27], [Math.sin(b) * 0.27, 0.97, Math.cos(b) * 0.27], [0, 1.02, 0]], ORANGE) } solid.push([x, z, 0.3]) })
  return { solid, queues }
}

/** Iron lids in the road and the pavement, set a hair above the ground. */
export function lids(at: (x: number, z: number) => Parts, town: Town, from: [number, number, number, number], many: number) {
  let n = 0
  for (let i = 0; i < many * 6 && n < many; i++) {
    const x = from[0] + (from[2] - from[0]) * bit(i, 71), z = from[1] + (from[3] - from[1]) * bit(i, 72), road = town.paved(x, z); if (!road && bit(i, 73) < 0.7) continue
    const turn = bit(i, 74) * 0.3 - (x < -60 ? 0.15 : 0), round = bit(i, 75) < 0.55, r = road ? 0.36 : 0.30, l = round ? r : r * (1 + Math.floor(bit(i, 76) * 2)), p = at(x, z).at(x, 0, z, turn), y = (a: number, b: number) => { const q = p.to([a, 0, b]); return town.level(q[0], q[2]) }, h = [y(-l, r), y(l, r), y(l, -r), y(-l, -r)]
    if (!town.free(x, z) || Math.max(...h) - Math.min(...h) > 0.12 || town.paved(x + 0.8, z) !== road || town.paved(x - 0.8, z) !== road || town.paved(x, z + 0.8) !== road || town.paved(x, z - 0.8) !== road) continue
    p.quad([[-l, h[0] + 0.012, r], [l, h[1] + 0.012, r], [l, h[2] + 0.012, -r], [-l, h[3] + 0.012, -r]], [0.24, 0.23, 0.22, round ? 1 : 0], 'cover', [0, 0, round ? 0.5 : l / r / 4, 0.5]); n++
  }
  return n
}
