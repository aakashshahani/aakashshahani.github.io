/** From the stall to his hand to his mouth: when each thing happens. Only numbers here; people.ts moves the arms. */

export type Food = 'waffle' | 'tea' | 'dimsum' | 'bun' | 'fruit' | 'ice' | 'lemon' | 'toast' | 'noodles'
/** What it is called on a button, and in how many bites it is gone. `top`: how far the part that is eaten is above the middle of it,
 * `off`: how far in front of the lips that middle is, both for a whole one and for the last of it; `wide`: how thick it is where it is held
 * (all in centimetres). `flat`: it lies on the open hand. `pieces`: it is eaten piece by piece with the other hand. `rest`: something is left to throw away. */
export const FOOD: Record<Food, { name: string; of: number; top: [number, number]; off: [number, number]; wide: number; noise: 'soft' | 'crisp' | 'sip'; rest: boolean; flat?: boolean; pieces?: string }> = {
  waffle: { name: 'egg waffle', of: 6, top: [15, 3.5], off: [5.5, 5.5], wide: 4.6, noise: 'crisp', rest: true },
  tea: { name: 'iced milk tea', of: 6, top: [17, 17], off: [1.2, 1.2], wide: 3.8, noise: 'sip', rest: true },
  bun: { name: 'pineapple bun', of: 5, top: [5, 4], off: [7, -2], wide: 5.8, noise: 'soft', rest: true },
  fruit: { name: 'mango cup', of: 6, top: [9, 2], off: [5, 5], wide: 5.8, noise: 'soft', rest: true, pieces: '#eaa000' },
  dimsum: { name: 'dim sum', of: 4, top: [3, 1], off: [8, 8], wide: 0, noise: 'soft', rest: true, flat: true, pieces: '#ffe0d2' },
  ice: { name: 'ice cream', of: 6, top: [14, -2], off: [1.5, 1.5], wide: 1.6, noise: 'soft', rest: false },
  lemon: { name: 'iced lemon tea', of: 6, top: [17, 17], off: [1.2, 1.2], wide: 3.8, noise: 'sip', rest: true },
  toast: { name: 'French toast', of: 5, top: [4, 3], off: [6, -2], wide: 4.8, noise: 'soft', rest: true },
  noodles: { name: 'fried noodles', of: 6, top: [6, 1], off: [8, 8], wide: 5.8, noise: 'soft', rest: true, pieces: '#d99a32' },
}
const ease = (t: number, a: number, b: number) => { const k = Math.min(1, Math.max(0, (t - a) / (b - a))); return k * k * (3 - 2 * k) }

/** seconds after which it is his */
export const TAKEN = 1.15
/** `give`: how far the seller holds it out. `take`: how far he reaches for it. */
export function handing(t: number) {
  return { give: ease(t, 0.05, 0.75) * (1 - ease(t, TAKEN + 0.1, TAKEN + 0.75)), take: ease(t, 0.45, 1.05) * (1 - ease(t, TAKEN + 0.12, TAKEN + 0.85)), his: t >= TAKEN, over: t > TAKEN + 0.9 }
}
/** nearer than this they can hand it over; further off he takes it from the front of the stall himself */
export const REACH = 2.05

/** how far past the edge of where people walk he may step to get to the counter */
export const STEP: Record<Food, number> = { waffle: 0.44, tea: 0.42, dimsum: 0.44, bun: 0.86, fruit: 0, ice: 0.25, lemon: 0.42, toast: 0.86, noodles: 1.25 }

/** A bite, or a sip, now and then, or at once when somebody asks for one: never while he runs, and stopped half way if something happens. */
export class Bites {
  /** how far up it is */
  k = 0
  /** seconds into this one, or less than nothing between two */
  t = -1
  private left: number
  private wanted = false
  private roll: () => number
  constructor(roll: () => number = Math.random) { this.roll = roll; this.left = 2 + roll() * 2 }
  get up() { return this.t >= 0 }
  /** One now, or as soon as this one is down. Not more than one in waiting. */
  ask() { if (this.wanted) return false; this.wanted = true; return true }
  /** `calm`: standing, or walking slowly. Says when the bite is taken, `at` seconds after it began. */
  step(dt: number, calm: boolean, sip = false, at = 0.75) {
    const stay = sip ? 1.15 : 0.45, end = 0.6 + stay + 0.65
    if (!calm) { this.t = -1; this.k = Math.max(0, this.k - dt * 3); this.left = Math.max(this.left, 2); return false }
    if (this.t < 0) {
      this.k = Math.max(0, this.k - dt * 3); this.left -= dt
      if ((this.left > 0 && !this.wanted) || this.k > 0) return false
      this.t = 0; this.wanted = false
    }
    const was = this.t; this.t += dt
    this.k = ease(this.t, 0, 0.6) * (1 - ease(this.t, 0.6 + stay, end))
    if (this.t >= end) { this.t = -1; this.k = 0; this.left = 5 + this.roll() * 6 }
    return was < at && was + dt >= at
  }
}
/** One thing to eat, from the first bite to the last. `endless`: for people who are only part of the picture. */
export class Meal {
  readonly kind: Food
  readonly of: number
  left: number
  readonly bites: Bites
  /** seconds since the last of it went down */
  gone = 0
  private all = false
  private endless: boolean
  constructor(kind: Food, endless = false, roll: () => number = Math.random) { this.kind = kind; this.of = this.left = FOOD[kind].of; this.endless = endless; this.bites = new Bites(roll) }
  /** how much of it there is, 1 to 0 */
  get much() { return this.left / this.of }
  /** Another bite now; `all`: the whole rest at once. False when there is nothing left, or one is waiting already. */
  ask(all = false) { if (this.left <= 0) return false; this.all ||= all; return this.bites.ask() }
  /** True at the moment when some of it has just been eaten. `free`: the other hand can take a piece. */
  step(dt: number, calm: boolean, free = true) {
    const f = FOOD[this.kind]
    if (this.left <= 0 && !this.bites.up && this.bites.k === 0) { this.gone += dt; return false }
    const took = this.bites.step(dt, calm, f.noise === 'sip', f.pieces && free ? 0.52 : 0.75) && this.left > 0
    if (took && !this.endless) this.left = this.all ? 0 : this.left - 1
    return took
  }
}
/** The end of it: into a pocket, or thrown into a bin. `k` the hand, `crush` how small it has been folded, `fly` its way to the bin. */
export function away(t: number, bin: boolean) {
  return bin ? { k: ease(t, 0, 0.35) * (1 - ease(t, 0.55, 1)), crush: 0.45 * ease(t, 0, 0.3), fly: Math.min(1, Math.max(0, (t - 0.35) / 0.42)), gone: t > 0.77, over: t > 1 }
    : { k: ease(t, 0.1, 0.55) * (1 - ease(t, 0.7, 1.15)), crush: 0.75 * ease(t, 0, 0.45), fly: 0, gone: t > 0.6, over: t > 1.15 }
}
/** Piece by piece: the free hand goes to the cup (`dip` 1), takes one, and brings it to the mouth (`up` 1). */
export function piece(t: number) {
  return t < 0 ? { dip: 0, up: 0, holds: false } : { dip: ease(t, 0, 0.5) * (1 - ease(t, 0.55, 1.0)), up: ease(t, 0.55, 1.0) * (1 - ease(t, 1.12, 1.7)), holds: t > 0.52 && t < 1.08 }
}
