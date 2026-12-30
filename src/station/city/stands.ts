import type { Act, Post } from './acts.ts'
import type { Door } from './fronts.ts'
import { bit } from './parts.ts'

/** Who stands about in the streets, and where: in the queue at a bus stop, in a shop's doorway waiting for custom, two talking outside
 * the tea house, somebody reading by the newspapers. */
export interface Queue { x: number; z: number; dx: number; dz: number; turn: number }
const KEEPER = [13, 6, 2, 9, 5, 12, 0, 10], WAIT = [0, 4, 13, 3, 1, 12, 9, 10, 6, 2], WHILE: Act[] = ['photo', 'stand', 'read', 'photo', 'stand', 'cup', 'photo']

/** `many`: at most so many doors. Those come first that are far from the ones already taken, so that every street has some. */
export function stands(doors: Door[], queues: Queue[], free: (x: number, z: number) => boolean, many = 22): Post[] {
  const out: Post[] = [], taken: Door[] = []
  queues.forEach((q, i) => {
    let n = 0
    for (let k = 0; k < 7 && n < 5 - (i % 2); k++) {
      const s = 0.4 + k * 0.78, o = (bit(k, i + 40) - 0.5) * 0.3, x = q.x + q.dx * s + q.dz * o, z = q.z + q.dz * s - q.dx * o; if (!free(x, z)) continue
      // they stand one behind the other, facing the pole; the last one looks where the bus stays
      const on = Math.atan2(-q.dx, -q.dz); out.push({ kind: WAIT[(i * 5 + n * 3) % WAIT.length], x, z, face: n % 4 === 3 ? q.turn : on + (bit(k, i + 50) - 0.5) * 0.5, act: WHILE[(i * 2 + n) % WHILE.length], late: bit(k, i) * 0.9 }); n++
    }
  })
  const list = doors.filter((d) => free(d.x, d.z) && d.z > -96 && d.z < 60 && !(d.x < -226 && d.z < -26)) // that yard behind the western mall is closed
  while (taken.length < many && list.length) {
    let best = 0, far = -1; list.forEach((d, i) => { let l = 60; for (const t of taken) l = Math.min(l, Math.hypot(t.x - d.x, t.z - d.z)); l += bit(i, 9) * 6; if (l > far) { far = l; best = i } })
    const [d] = list.splice(best, 1), i = taken.push(d) - 1, sn = Math.sin(d.turn), cs = Math.cos(d.turn)
    if (i % 4 === 1 && free(d.x + sn * 1.1 + cs * 0.4, d.z + cs * 1.1 - sn * 0.4)) { // two who know each other
      out.push({ kind: KEEPER[(i * 3) % 8], x: d.x, z: d.z, face: d.turn + 0.3, act: 'talk', set: 100 + i }, { kind: WAIT[(i * 7 + 1) % 10] === KEEPER[(i * 3) % 8] ? 1 : WAIT[(i * 7 + 1) % 10], x: d.x + sn * 1.1 + cs * 0.4, z: d.z + cs * 1.1 - sn * 0.4, face: d.turn + Math.PI + 0.3, act: 'stand', set: 100 + i })
    } else out.push({ kind: KEEPER[(i * 3) % 8], x: d.x, z: d.z, face: d.turn + (bit(i, 3) - 0.5) * 0.8, act: ['stand', 'read', 'cup', 'photo'][i % 4] as Act, late: bit(i, 4) })
  }
  return out
}
