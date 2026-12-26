/** The lift lobby in numbers only: where its walls and doors are, where he can stand, how long things take. See lobby.ts. */

export const HALL = { long: 4.4, half: 1, tall: 2.5 }
/** the two lifts: only the first one comes */
export const LIFTS = [3.1, 1.45]
export const DOOR = { half: 0.46, tall: 2.12 }
export const CAR = { x0: LIFTS[0] - 0.82, x1: LIFTS[0] + 0.82, z0: -2.86, z1: -1.2, tall: 2.36 }
/** the button between the lifts, and where he stands to press it */
export const BUTTON = { at: [2.275, 1.12, -0.985] as [number, number, number], from: [2.3, -0.42] as [number, number] }
/** how long the lift takes to come, to go down, and a door to open or shut, in seconds */
export const TIMES = { come: 2.2, down: 5.2, door: 1.15 }

/** what the lift is doing */
export type Moment = 'idle' | 'called' | 'open' | 'boarding' | 'shutting' | 'down' | 'arrived'
/** Where he can stand: the lobby, the doorway once the doors are open, and the car; in the car alone while they are shut
 * behind him. How far outside of that a spot is. */
export function outside(x: number, z: number, open: boolean, riding = false) {
  const past = (a: number, b: number, c: number, d: number) => Math.max(a - x, x - b, c - z, z - d)
  const all = [past(0.32, HALL.long - 0.32, -HALL.half + 0.3, HALL.half - 0.3)]
  if (riding) return Math.max(0, past(CAR.x0 + 0.3, CAR.x1 - 0.3, CAR.z0 + 0.3, CAR.z1 - 0.26))
  if (open) all.push(past(LIFTS[0] - DOOR.half + 0.22, LIFTS[0] + DOOR.half - 0.22, CAR.z1 - 0.3, -HALL.half + 0.4), past(CAR.x0 + 0.3, CAR.x1 - 0.3, CAR.z0 + 0.3, CAR.z1 - 0.26))
  return Math.max(0, Math.min(...all))
}
/** How far open the doors are, `t` seconds after they were told to: they start and stop gently. */
export const ajar = (t: number) => { const k = Math.min(1, Math.max(0, t / TIMES.door)); return k * k * (3 - 2 * k) }
