import type { ThreeEvent } from '@react-three/fiber'

/**
 * Shared pointer handling for the things you can grab: the planet, the asteroids and the
 * laptop. A drag starts on the object and then follows the window, so it keeps going when
 * the pointer slides off the object. The body's cursor says grab or grabbing, which is
 * also what the glass cursor reads.
 */

let active = false

export const isDragging = () => active

export function startDrag(
  e: ThreeEvent<PointerEvent>,
  h: { move: (ev: PointerEvent, dt: number) => void; end: (ev: PointerEvent) => void },
) {
  e.stopPropagation()
  active = true
  document.body.style.cursor = 'grabbing'
  let last = performance.now()
  const move = (ev: PointerEvent) => {
    const now = performance.now()
    h.move(ev, Math.max(1, now - last) / 1000)
    last = now
  }
  const up = (ev: PointerEvent) => {
    window.removeEventListener('pointermove', move)
    window.removeEventListener('pointerup', up)
    window.removeEventListener('pointercancel', up)
    active = false
    document.body.style.cursor = ''
    h.end(ev)
  }
  window.addEventListener('pointermove', move)
  window.addEventListener('pointerup', up)
  window.addEventListener('pointercancel', up)
}

/** Hover handlers that show the grab cursor while `enabled()` says the object can be grabbed. */
export function grabHover(enabled: () => boolean = () => true) {
  return {
    onPointerOver: (e: ThreeEvent<PointerEvent>) => {
      if (!enabled()) return
      e.stopPropagation()
      if (!active) document.body.style.cursor = 'grab'
    },
    onPointerOut: () => {
      if (!active) document.body.style.cursor = ''
    },
  }
}
