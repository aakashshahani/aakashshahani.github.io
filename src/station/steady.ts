/** What a run of pictures feels like, and which of the screen's turns to draw in. Nothing here knows about graphics. */

const at = (sorted: number[], k: number) => sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * k))]

/** How long the pictures feel, in milliseconds. The middle one alone says nothing about a picture that jerks: with two in five
 * late it is still a good one. So where one in seven or more is late it is the late ones that count; a rare one is let go. */
export function felt(gaps: number[]) {
  if (!gaps.length) return 0
  const s = [...gaps].sort((a, b) => a - b), mid = at(s, 0.5), slow = at(s, 0.86)
  return slow > mid * 1.4 ? slow : mid
}

/** Which of the screen's turns to draw in. A screen of 120 a second asks for a picture every 8 ms; a city that takes 10 would come
 * after 8 ms one time and after 17 the next, and that is seen as shaking. Every second turn is an even sixty. */
export class Turns {
  private gaps: number[] = []
  private last = 0
  private at = -1e9
  /** draw in one of so many */
  every = 1
  /** the screen's own turn, in milliseconds; 0 until it is known */
  own = 0
  /** Pictures are held back to an even, lower rate: this computer has nothing left to give, and even is better than quick and shaky. */
  held = false
  private drawn: number[] = []
  private before = 0
  private late = 0
  private kept = 0
  private tries = 0
  /** Told of every turn the screen offers, with its time; says whether to draw in this one. */
  next(t: number) {
    const gap = t - this.last; this.last = t
    if (gap > 2 && gap < 60 && this.gaps.push(gap) >= 60) {
      // the shortest usual gap is the screen's own: late pictures only make gaps longer
      const own = at(this.gaps.sort((a, b) => a - b), 0.2); this.gaps = []
      this.own = own; if (!this.held) this.every = this.even
    }
    // by the clock and not by counting: a turn missed while the last picture was still being made is gone all the same
    if (this.every > 1 && t - this.at < (this.every - 0.5) * this.own) return false
    this.at = t; return true
  }
  private get even() { return this.own ? Math.max(1, Math.floor(17.5 / this.own)) : 1 }
  /** Told of every picture drawn. `spent`: everything that can be left out has been left out. */
  picture(t: number, spent: boolean) {
    const gap = t - this.before; this.before = t
    if (!this.own || gap > 250 || gap <= 0) return
    if (this.held) { // once in a while it may try again; it may only have been busy
      if (this.tries < 4 && (this.kept += gap) > 10000 * (this.tries + 1)) { this.held = false; this.every = this.even; this.kept = this.late = 0; this.drawn = [] }
      return
    }
    if (this.drawn.push(gap) < 60) return
    const slow = felt(this.drawn) > this.even * this.own * 1.4; this.drawn = []
    this.late = slow && spent ? this.late + 1 : 0
    if (this.late < 10) return // ten seconds and more of it: arriving somewhere, or another program at work, is over by then
    this.held = true; this.tries++; this.late = this.kept = 0; this.every = Math.max(this.even + 1, Math.floor(34.5 / this.own))
  }
}
