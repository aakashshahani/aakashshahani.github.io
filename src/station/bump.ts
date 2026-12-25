/** Two people walk into each other: who, on which side, and how often that may happen. Only numbers here. */

export interface Spot { x: number; z: number }
/** seconds before anybody is bumped into again, and before the same person is */
export const REST = 4.5, AGAIN = 22
/** how fast he must be going for it to be more than brushing past */
const SPEED = 0.7

export class Bumps {
  private now = 0
  private last = -99
  private met = new WeakMap<object, number>()
  /** for him: which side of him it was, 1 left, -1 right. Whoever deals with it takes it away again; the same below */
  him: { side: number } | null = null
  /** for one of the people who have a round of their own */
  who: { body: object; from: Spot } | null = null
  /** somebody may want to say something about it */
  word: { from: Spot; woman: boolean; file: string } | null = null

  step(dt: number) { this.now += dt }
  /** He is at `at`, going `u`, `v`, and touches somebody. Is it a bump, and may there be one? */
  touch(body: object & Spot, at: Spot, u: number, v: number) {
    const go = Math.hypot(u, v), dx = body.x - at.x, dz = body.z - at.z, d = Math.hypot(dx, dz)
    if (go < SPEED || d < 1e-4 || (dx * u + dz * v) / (go * d) < 0.35) return false // standing, or only past them
    if (this.now - this.last < REST || this.now - (this.met.get(body) ?? -99) < AGAIN) return false
    this.last = this.now; this.met.set(body, this.now)
    this.him = { side: dx * v - dz * u >= 0 ? 1 : -1 }
    return true
  }
}
export const bumps = new Bumps()

/** How far through a shove somebody is: 0, quickly 1, and slowly 0 again after `long` seconds. */
export function shove(t: number, long = 0.95) {
  if (t <= 0 || t >= long) return 0
  const up = 0.13
  return t < up ? Math.sin((t / up) * Math.PI * 0.5) : 0.5 + 0.5 * Math.cos(((t - up) / (long - up)) * Math.PI)
}
/** The half step back: metres a second, less than nothing is backwards. */
export const recoil = (t: number) => (t < 0 || t > 0.44 ? 0 : -0.8)
