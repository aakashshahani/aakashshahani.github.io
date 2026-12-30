import { useSyncExternalStore } from 'react'

/**
 * The opening: the planet turns to four real places, and beside it runs what was made about each.
 * No three.js here, because the page's text imports this. The page picks the stop, the camera
 * (rig.ts) turns to it and Pin.tsx says where on the screen it is.
 */
export interface FilmStop { id: string; name: string; place: string; lat: number; lng: number }

export const FILM: FilmStop[] = [
  { id: 'highwater', name: 'highwater', place: 'Tampa Bay', lat: 27.7, lng: -82.6 },
  { id: 'tickforge', name: 'tickforge', place: 'Nasdaq, New York', lat: 40.757, lng: -73.986 },
  { id: 'urbanflow', name: 'UrbanFlow', place: 'New York', lat: 40.73, lng: -73.94 },
  { id: 'hongkong', name: 'Hong Kong', place: 'Hong Kong', lat: 22.294, lng: 114.17 },
]

let at = 0
const heard = new Set<() => void>()
export const film = {
  get: () => at,
  show(i: number) { at = (i + FILM.length) % FILM.length; heard.forEach((f) => f()) },
  subscribe(f: () => void) { heard.add(f); return () => { heard.delete(f) } },
}
export const useFilm = () => useSyncExternalStore(film.subscribe, film.get)

/** Where the place is on the screen, in CSS pixels; `seen` goes to 0 as it turns out of sight. Written every frame. */
export const pin = { x: 0, y: 0, seen: 0 }
