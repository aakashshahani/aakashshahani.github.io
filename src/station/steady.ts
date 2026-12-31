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
  private left = 0
  /** draw in one of so many */
  every = 1
  /** Told of every turn the screen offers, with its time; says whether to draw in this one. */
  next(t: number) {
    const gap = t - this.last; this.last = t
    if (gap > 2 && gap < 60 && this.gaps.push(gap) >= 60) {
      // the shortest usual gap is the screen's own: late pictures only make gaps longer
      const own = at(this.gaps.sort((a, b) => a - b), 0.2); this.gaps = []
      const n = Math.max(1, Math.floor(17.5 / own)); this.every = n
    }
    if (--this.left > 0) return false
    this.left = this.every; return true
  }
}
