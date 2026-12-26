/** Every place there is, in the order of the line along the bottom of the picture. The id is its address. */
export interface Place { id: string; name: string; what: string; pic: string }
export const PLACES: Place[] = [
  { id: 'harbour', name: 'Waterfront', what: 'Where it all starts', pic: 'harbour' },
  { id: 'map', name: 'Subway', what: 'Every stop is a project', pic: 'map' },
  { id: 'city', name: 'The city', what: 'Drive, fly, or send a wave through it', pic: 'city' },
  { id: 'street', name: 'Neon street', what: 'Four more projects', pic: 'night' },
  { id: 'market', name: 'Night market', what: 'Things to eat, and a temple', pic: 'market' },
  { id: 'cafe', name: 'Tea café', what: 'Skills on the menu', pic: 'cafe' },
  { id: 'flat', name: 'The flat', what: 'Two bedrooms and a harbour view', pic: 'rooms' },
  { id: 'court', name: 'Basketball', what: 'Shoot some hoops', pic: 'court' },
  { id: 'ferry', name: 'Star Ferry', what: 'Across the harbour', pic: 'ferry' },
  { id: 'peak', name: 'The Peak', what: 'The whole city from above', pic: 'peak' },
  { id: 'buddha', name: 'Big Buddha', what: 'Climb the steps at sunrise', pic: 'dawn' },
  { id: 'races', name: 'Horse racing', what: 'Ten horses, pick one', pic: 'races' },
  { id: 'drive', name: 'Night race', what: 'Two laps in the rain', pic: 'drive' },
]
/** Which of them a stage of the page belongs to. The halls and trains under the ground are one place. */
const OF: Record<string, string> = { harbour: 'harbour', hall: 'map', map: 'map', train: 'map', city: 'city', floor: 'city', night: 'street', market: 'market', cafe: 'cafe', court: 'court', ferry: 'ferry', peak: 'peak', dawn: 'buddha', races: 'races', rooms: 'flat', landing: 'flat', drive: 'drive' }
export const placeOf = (stage: string) => OF[stage] ?? ''

/** Something to do in a place. `x`, `y`, `z` is where its sign hangs, if it has one. */
export interface Sight { id: string; name: string; x?: number; y?: number; z?: number; go: () => void }

/** The place to suggest: the next one along the line not seen yet, round to the start again. */
export function onward(now: string, been: ReadonlySet<string>): Place | null {
  const i = PLACES.findIndex((p) => p.id === now)
  for (let k = 1; k < PLACES.length; k++) { const p = PLACES[(Math.max(i, 0) + k) % PLACES.length]; if (!been.has(p.id)) return p }
  return null
}

/** Signs that would cover each other: the nearer one stays. Positions in pixels, sorted from near to far. */
export function apart<T extends { x: number; y: number }>(all: T[], wide = 190, tall = 40): T[] {
  const kept: T[] = []
  for (const q of all) if (!kept.some((k) => Math.abs(k.x - q.x) < wide && Math.abs(k.y - q.y) < tall)) kept.push(q)
  return kept
}
