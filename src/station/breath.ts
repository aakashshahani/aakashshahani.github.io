/** Places are built in small pieces while something else is on the screen. */
let waiting = 0
export const pace = {
  /** somebody is waiting behind a black screen: get on with it */
  get haste() { return waiting > 0 },
  /** Ask for that; what comes back ends it. Two may ask at once, and the first to finish must not slow the other down. */
  hurry() { let on = true; waiting++; return () => { if (on) { on = false; waiting-- } } },
}

/** How long somebody has been at it since the last picture: a few milliseconds fit beside one, no more. */
export class Spell {
  private from = performance.now()
  get over() { return performance.now() - this.from > (pace.haste ? 30 : 4) }
  start() { this.from = performance.now() }
}

/** Let the page breathe: one piece of work per picture, or straight on when there is nothing to disturb. */
export const breath = () => new Promise<void>((ok) => {
  if (pace.haste) { setTimeout(ok); return }
  requestAnimationFrame(() => setTimeout(ok))
  setTimeout(ok, 250) // a tab in the background draws no pictures
})
