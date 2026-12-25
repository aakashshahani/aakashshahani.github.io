import { FIELD } from './light.ts'

/** What the wave runs over: the piece of the harbour front it is worked out for, in cells of `dx` metres. To the north it ends where the streets were measured. */
export const TANK = { x: -420, z: -102, w: 780, d: 492, dx: 1.5 }
/** The scan ends at the water. The harbour is taken to be this deep all over, with the quay an upright wall: an assumption, and the card says so. */
export const DEEP = 9
export const NX = Math.round(TANK.w / TANK.dx), NZ = Math.round(TANK.d / TANK.dx)

/** The bed under every cell: the street, the roof of whatever stands there, or the floor of the harbour. `y` and `tall`
 * are the scan's ground and tops, one metre to a dot; `walk` has its top bit set where something stands, two dots to a metre.
 * `spot` marks the cells one can walk on, which are the ones counted. */
export function bed(y: Uint16Array, tall: Uint16Array, walk: Uint16Array, sea: number) {
  const z = new Float32Array(NX * NZ), spot = new Uint8Array(NX * NZ)
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
    const x0 = TANK.x + i * TANK.dx - FIELD.x, z0 = TANK.z + j * TANK.dx - FIELD.z, X = Math.floor(x0 + TANK.dx / 2), Z = Math.floor(z0 + TANK.dx / 2), k = Z * FIELD.w + X
    let shut = 0
    for (const a of [0.25, 0.75]) for (const b of [0.25, 0.75]) shut += walk[Math.floor((z0 + b * TANK.dx) * 2) * FIELD.w * 2 + Math.floor((x0 + a * TANK.dx) * 2)] >> 15
    const low = y[k] / 200 - 5, top = tall[k] / 50, n = j * NX + i, built = shut >= 2 && top > low + 1.2
    z[n] = built ? top : low
    if (z[n] < sea + 0.3) z[n] = sea - DEEP; else if (!built && !shut && low > 2) spot[n] = 1
  }
  return { z, spot }
}
