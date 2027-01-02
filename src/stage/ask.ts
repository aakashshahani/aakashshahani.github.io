import { useSyncExternalStore } from 'react'
import type { Look, Shape } from './load'

/** One of the shapes that a page goes through while it is scrolled. */
export interface Stop { id: string; alter?: (s: Shape) => Shape; look?: Look }
/** What the page that is open wants of the one stage behind all pages: which shape, on which part of it, and where. */
export interface Ask {
  id: string; hero: HTMLElement; box: HTMLElement
  /** the shape as the page's control has set it */
  alter?: (s: Shape) => Shape
  /** seen from another side than its own */
  look?: Look
  /** where a wave starts when this changes */
  ring?: [number, number, number]
  /** what the scroll goes through, and where it is: 1.5 is half way from the second to the third */
  path?: Stop[]; where?: () => number
}
let ask: Ask | null = null, drawing = false
const all = new Set<() => void>(), tell = () => all.forEach((f) => f())
export const stage = {
  get: () => ask,
  set(a: Ask | null) { ask = a; tell() },
  /** true once the bars are on the screen, so that the still picture can go */
  drawn(v: boolean) { if (drawing !== v) { drawing = v; tell() } },
  listen(f: () => void) { all.add(f); return () => { all.delete(f) } },
}
export const useDrawn = () => useSyncExternalStore(stage.listen, () => drawing)
/** The square inside a box that a shape fills. */
export const square = (w: number, h: number) => Math.min(w * 1.02, h * 1.1)
