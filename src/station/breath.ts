/** Places are built in small pieces while something else is on the screen. */
export const pace = { haste: false } // somebody is waiting behind a black screen: get on with it

/** Let the page breathe: one piece of work per picture, or straight on when there is nothing to disturb. */
export const breath = () => new Promise<void>((ok) => {
  if (pace.haste) { setTimeout(ok); return }
  requestAnimationFrame(() => setTimeout(ok))
  setTimeout(ok, 250) // a tab in the background draws no pictures
})
