import { useSyncExternalStore } from 'react'

/** Which project is open (clicked in orbit or in the list), shared by the 3D scene and the page. */
let selected: string | null = null
let hovered: string | null = null
const listeners = new Set<() => void>()
const emit = () => listeners.forEach((f) => f())

export const selection = {
  get: () => selected,
  hovered: () => hovered,
  open(id: string | null) {
    selected = id
    emit()
  },
  hover(id: string | null) {
    if (hovered === id) return
    hovered = id
    document.body.style.cursor = id ? 'grab' : ''
    emit()
  },
  subscribe(f: () => void) {
    listeners.add(f)
    return () => listeners.delete(f)
  },
}

export function useSelected() {
  return useSyncExternalStore(selection.subscribe, selection.get)
}

export function useHovered() {
  return useSyncExternalStore(selection.subscribe, selection.hovered)
}

/** Satellite labels live in the page (SatelliteLabels); the 3D scene moves them each frame. */
export const labelEls = new Map<string, HTMLElement>()
