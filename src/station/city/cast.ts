/** Who lives here: the bodies everybody but him and his two friends is made of, what they may wear, and how one person is told
 * from another of the same body. Only numbers and lists, so that it can be tested without a picture. */

export type RGB = readonly [number, number, number]
/** `young` and `old` say how they walk, `child` that they go with a grown-up. */
export interface Body { file: string; woman: boolean; age: 'child' | 'young' | 'grown' | 'old'; tops: Cut; hair: 'dark' | 'grey' | 'white'; often: number; /** how pale the cloth on its sheet is above and below the waist: the middle of all of it */ cloth: [number, number]; /** pieces that begin below this part of the height are trousers */ waist?: number; /** stripes of its own, and so no others on top */ striped?: true }
/** what kind of garment the upper one is, which says what may be printed on it */
export type Cut = 'suit' | 'tee' | 'shirt' | 'knit' | 'hood'

export const BODIES: Body[] = [
  { file: 'c0', woman: false, age: 'grown', tops: 'suit', hair: 'dark', often: 1.1, cloth: [0.027, 0.018] },
  { file: 'c1', woman: false, age: 'young', tops: 'tee', hair: 'dark', often: 1.1, cloth: [0.4392, 0.2542], striped: true },
  { file: 'c2', woman: false, age: 'old', tops: 'shirt', hair: 'grey', often: 0.8, cloth: [0.1582, 0.2346] },
  { file: 'c3', woman: true, age: 'young', tops: 'tee', hair: 'dark', often: 1.3, cloth: [0.2057, 0.0518] },
  { file: 'c4', woman: true, age: 'young', tops: 'tee', hair: 'dark', often: 1.1, cloth: [0.2423, 0.0096], waist: 0.53 },
  { file: 'c5', woman: true, age: 'old', tops: 'suit', hair: 'grey', often: 0.8, cloth: [0.0313, 0.0082] },
  { file: 'c6', woman: true, age: 'grown', tops: 'knit', hair: 'dark', often: 1.1, cloth: [0.0746, 0.0071] },
  { file: 'c7', woman: false, age: 'child', tops: 'tee', hair: 'dark', often: 0.35, cloth: [0.091, 0.1607] },
  { file: 'c8', woman: true, age: 'child', tops: 'tee', hair: 'dark', often: 0.35, cloth: [0.1959, 0.3564] },
  { file: 'c9', woman: false, age: 'young', tops: 'tee', hair: 'dark', often: 1, cloth: [0.1305, 0.0225] },
  { file: 'c10', woman: true, age: 'young', tops: 'tee', hair: 'dark', often: 1.1, cloth: [0.2545, 0.2966] },
  { file: 'c11', woman: false, age: 'old', tops: 'suit', hair: 'white', often: 0.6, cloth: [0.0653, 0.0091] },
  { file: 'c12', woman: true, age: 'grown', tops: 'suit', hair: 'dark', often: 1, cloth: [0.0195, 0.0117], striped: true },
  { file: 'c13', woman: false, age: 'grown', tops: 'shirt', hair: 'dark', often: 1.2, cloth: [0.3374, 0.022] },
]

const hex = (h: string): RGB => { const n = parseInt(h, 16), f = (v: number) => { const c = v / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4 }; return [f(n >> 16), f((n >> 8) & 255), f(n & 255)] }
/** Most people here wear black, white, grey, navy and beige, and a few of them something bright. */
const QUIET = ['1b1b1d', '26272b', 'e9e6df', 'f1efea', '8d9095', '5c6067', '1d2538', '2c3c57', 'cdbfa6', 'a89a82', '3f4a3c', '6f7f92'].map(hex)
const BRIGHT = ['a8322e', 'c9a13b', '3d6f8f', '5b7d5a', 'd98f86', '7f5a86', 'c06a3a', '9fc3d6'].map(hex)
const FORMAL = ['1c1d21', '23283a', '3a3d44', '2b2a2c', '6d6a66', '4b4238'].map(hex), SOFT = ['e4d9c8', 'b9a68c', '6b6f78', '32384a', 'c9b3ae', '7d8b7a', '20222a'].map(hex)
const SHIRTS = ['eceae6', 'c9d8e8', '9db4cc', '2a3247', 'dfd3c2', '8f9aa3', '1f2024', 'b7c2ae'].map(hex)
const LEGS = ['17181b', '23262e', '2a3a58', '41587d', '6f8bab', '8c8474', 'b3a68c', '55575c', '1c2333', '2f2c2a'].map(hex)
export const TOPS: Record<Cut, RGB[]> = { suit: FORMAL, tee: [...QUIET, ...QUIET.slice(0, 6), ...BRIGHT], shirt: SHIRTS, knit: SOFT, hood: QUIET }

/** What may be on a top: plain, stripes round the body, thin stripes down it, a check, something printed on the chest, shoulders of another colour, small dots, ribs. */
export const PATTERN = { plain: 0, hoops: 1, pins: 2, check: 3, print: 4, yoke: 5, dots: 6, ribs: 7 } as const
const WHICH: Record<Cut, number[]> = { suit: [0, 0, 0, 2], tee: [0, 0, 0, 1, 4, 4, 4, 5, 6], shirt: [0, 0, 2, 3, 3, 0], knit: [7, 7, 0], hood: [0, 4, 5] }

export interface Look { top: RGB; legs: RGB; /** the pattern, and after the comma what makes this one of its kind */ pattern: number; seed: number; /** -1 thin to 1 stout */ build: number; /** -1 pale to 1 brown */ skin: number; tall: number; hair: number; /** bits of THING */ things: number }

/** A row of numbers that is the same every time. */
export const dice = (seed: number) => { let s = (Math.imul(seed + 1, 2654435761) >>> 0) || 1; const r = () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296 }; r(); r(); return r }
const pick = <T,>(l: readonly T[], r: () => number) => l[Math.floor(r() * l.length)]

/** What they have with them, one bit each. */
export const THING = { glasses: 1, sling: 2, pack: 4, tote: 8, paper: 16, case: 32, phone: 64, cup: 128, brolly: 256 } as const
export type Thing = keyof typeof THING
/** how many of each age have it */
const GOES: Record<Body['age'], Partial<Record<Thing, number>>> = {
  child: { pack: 0.6 },
  young: { glasses: 0.3, pack: 0.3, tote: 0.16, sling: 0.2, phone: 0.34, cup: 0.12, paper: 0.12, brolly: 0.04 },
  grown: { glasses: 0.4, pack: 0.1, tote: 0.24, sling: 0.14, phone: 0.26, cup: 0.12, paper: 0.16, case: 0.3, brolly: 0.08 },
  old: { glasses: 0.45, sling: 0.16, paper: 0.36, tote: 0.12, brolly: 0.22 },
}
/** only one of each of these at a time: on the shoulder, and in the right hand */
const EITHER: Thing[][] = [['pack', 'tote', 'sling'], ['paper', 'cup', 'case', 'phone']]
function things(body: Body, r: () => number) {
  let has = 0
  for (const [name, much] of Object.entries(GOES[body.age]) as [Thing, number][]) if (r() < much) has |= THING[name]
  if (body.tops !== 'suit' || body.woman) has &= ~THING.case
  for (const l of EITHER) { const both = l.filter((n) => has & THING[n]); if (both.length > 1) { const one = pick(both, r); for (const n of both) if (n !== one) has &= ~THING[n] } }
  return has
}

/** Somebody: with the same number always the same. */
export function look(body: Body, seed: number): Look {
  const r = dice(seed), tops = TOPS[body.tops]
  const top = pick(tops, r); let legs = pick(LEGS, r)
  if (body.tops === 'suit' && r() < 0.6) legs = top.map((c) => c * 0.92) as unknown as RGB // a suit is of one cloth
  if (legs.every((c, i) => Math.abs(c - top[i]) < 0.02) && body.tops !== 'suit') legs = LEGS[(LEGS.indexOf(legs) + 4) % LEGS.length]
  const bell = () => (r() + r() + r()) / 1.5 - 1 // most of them near the middle
  const child = body.age === 'child'
  return {
    top, legs, pattern: body.striped ? (pick(WHICH[body.tops], r), PATTERN.plain) : pick(WHICH[body.tops], r), seed: r() * 0.98 + 0.01, build: child ? bell() * 0.4 : body.age === 'old' ? bell() * 0.7 + 0.3 : bell() * 0.9, skin: bell(),
    tall: (child ? 0.92 : body.age === 'old' ? 0.955 : 0.985) + bell() * (child ? 0.09 : 0.055), hair: body.hair === 'dark' && !child && r() < (body.age === 'young' ? 0.3 : 0.12) ? 0.35 + r() * 0.65 : 0, things: things(body, r),
  }
}

/** The body with this name, if it is one of them. */
export const bodyOf = (file: string) => BODIES.findIndex((b) => b.file === file)
/** How many of each body, out of so many people: by how often each is met, and nobody left out. */
export function shares(bodies: readonly Body[], count: number) {
  const all = bodies.reduce((a, b) => a + b.often, 0), n = bodies.map((b) => Math.floor((b.often / all) * count)); let left = count - n.reduce((a, b) => a + b, 0)
  const by = bodies.map((b, i) => ({ i, rest: ((b.often / all) * count) % 1 })).sort((a, b) => b.rest - a.rest)
  for (let k = 0; left > 0; k = (k + 1) % by.length, left--) n[by[k].i]++
  return n
}
/** How alike two looks are from across the street: 0 not at all. Only the colours count at that distance. */
export const alike = (a: Look, b: Look) => { const d = (p: RGB, q: RGB) => Math.hypot(...p.map((v, i) => Math.sqrt(v) - Math.sqrt(q[i]))); return Math.max(0, 1 - d(a.top, b.top) / 0.45) * 0.7 + Math.max(0, 1 - d(a.legs, b.legs) / 0.45) * 0.3 }
