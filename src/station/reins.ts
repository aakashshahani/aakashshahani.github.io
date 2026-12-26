/** One hand on the mouse: hold the button and the taxi or the helicopter goes where the pointer is. */
export const reins = { gas: 0, turn: 0, lift: 0 }

/** How far to one side the pointer is, from -1 to 1: nothing close to the middle, everything well before the edge. */
export function lean(at: number, size: number, still = 0.04, full = 0.32) {
  const d = at / size - 0.5, far = Math.min(1, Math.max(0, (Math.abs(d) - still) / (full - still)))
  return Math.sign(d) * far || 0
}

/** The button is down at this spot of the window. The right button goes back. */
export function pull(x: number, y: number, wide: number, tall: number, back = false) {
  reins.gas = back ? -1 : 1; reins.turn = -lean(x, wide) || 0; reins.lift = -lean(y, tall, 0.1, 0.4) || 0
}
export function letGo() { reins.gas = reins.turn = reins.lift = 0 }
