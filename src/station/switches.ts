/** What a neon sign does when somebody presses it: it buzzes, goes out letter by letter, stays dark for a moment, tries twice
 * and burns again. Three pressed within a few seconds are too much for the street: every sign goes dark, and they come back
 * from one end to the other. Nothing here goes on and off more than twice in a second. */

/** how many can be busy at once, into how many pieces a sign is cut, and how long one takes from the press to burning as before */
export const BUSY = 3, PIECES = 4, WHOLE = 5.6
const DARK = 1.95, FALL = 0.22, SWEEP = 2.4, FROM = -64, TO = 64
const ramp = (a: number, b: number, x: number) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k) }

/** How bright piece `j` is, `age` seconds after the press. For people who asked for less movement it only fades out and in. */
export function level(j: number, age: number, still = false) {
  if (still) return 1 - ramp(0, 0.9, age) + ramp(3.2, 4.6, age)
  const off = 0.55 + j * 0.27, on = 3.95 + j * 0.16
  if (age < off) return 1 - 0.08 * ramp(0, 0.1, age) * (0.5 + 0.5 * Math.sin(age * 95)) // the transformer hums
  if (age < 2.7) return 0.92 * (1 - ramp(off, off + 0.09, age))
  if (age < 3.4) return 0.55 * ramp(2.7, 2.74, age) * (1 - ramp(2.84, 2.95, age)) // a first try, all of it at once
  if (age < on) return 0.07 * ramp(3.5, 3.8, age) // the ends of the tubes begin to glow
  return 0.07 + 0.93 * ramp(on, on + 0.22, age) + 0.12 * ramp(on, on + 0.2, age) * (1 - ramp(on + 0.2, WHOLE, age))
}

export interface Busy { sign: number; age: number; on: number[] }
export class Switches {
  busy: Busy[] = []
  still = false
  /** signs further along the street than this are dark */
  front = 1e6
  private out = -1
  private late: number[] = []
  private t = 0
  private back = false
  /** Press sign number `sign`. What came of it: nothing while it is busy already. */
  press(sign: number): 'sign' | 'street' | null {
    if (this.out >= 0 || this.busy.some((b) => b.sign === sign)) return null
    if (this.busy.length === BUSY) return null
    this.busy.push({ sign, age: 0, on: Array(PIECES).fill(1) })
    this.late = [...this.late.filter((t) => this.t - t < 7), this.t]
    if (this.late.length < 3) return 'sign'
    this.late = []; this.out = 0; return 'street'
  }
  /** Is anything different from before this step? */
  step(dt: number) {
    this.t += dt; if (!this.busy.length && this.out < 0) { const b = this.back; this.back = false; return b }
    for (const b of this.busy) { b.age += dt; for (let j = 0; j < PIECES; j++) b.on[j] = level(j, b.age, this.still) }
    this.busy = this.busy.filter((b) => b.age < WHOLE)
    if (this.out >= 0) {
      this.out += dt; const gone = 0.75 // the third one still has time to buzz
      this.front = this.out < gone ? 1e6 : this.out < gone + FALL ? TO + 2 - ((this.out - gone) / FALL) * (TO - FROM + 4) : this.out < gone + DARK ? -1e6 : FROM - 2 + ((this.out - gone - DARK) / SWEEP) * (TO - FROM + 4)
      if (this.out >= gone) this.busy = [] // it is dark anyway, and they start again with the others
      if (this.front > TO + 1 && this.out > gone + DARK) { this.out = -1; this.front = 1e6 }
    }
    return true
  }
  /** All as it was. */
  reset() { this.back = this.busy.length > 0 || this.out >= 0; this.busy = []; this.out = -1; this.front = 1e6; this.late = [] }
}
