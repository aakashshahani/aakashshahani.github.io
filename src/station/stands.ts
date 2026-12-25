/** The one thing to stop at in the tea café: the counter, under a menu of what he works with. */
export const COUNTER = { id: 'bun', zh: '今日餐牌', en: 'Today\u2019s menu', act: 'Order a pineapple bun' }
/** What there is to stop at. */
export const STOPS: { id: string; x: number; z: number; zh: string; en: string; note: string; act?: string }[] = [
  { id: 'waffle', x: -13, z: 1.9, zh: '雞蛋仔', en: 'Egg waffles', note: 'Batter cooked between two irons full of small round hollows, then folded hot into a paper bag.', act: 'Order one' },
  { id: 'tea', x: -7.5, z: -1.9, zh: '港式奶茶', en: 'Milk tea', note: 'Strong black tea, poured again and again through a cloth bag, then over evaporated milk. Had hot, or over ice.', act: 'Order one' },
  { id: 'dimsum', x: -7.7, z: 1.9, zh: '點心', en: 'Dim sum', note: 'Prawn dumplings, pork dumplings and buns, steamed in bamboo baskets and shared.', act: 'Order one' },
  { id: 'fish', x: -2.4, z: 1.9, zh: '金魚', en: 'Goldfish', note: 'Sold in bags of water, hung up on the wall. People keep them for luck.' },
  { id: 'fruit', x: 2.8, z: 1.9, zh: '生果', en: 'Fruit', note: 'Mangoes, dragon fruit and durian. The red lampshades make everything look riper, and markets all over the city use them.', act: 'Get a cup of mango' },
  { id: 'wok', x: 3.6, z: -1.9, zh: '大牌檔', en: 'Dai pai dong', note: 'A kitchen in the open air: folding tables, plastic stools and a very hot wok.', act: 'Get a box of noodles' },
  { id: 'mahjong', x: 7.6, z: 1.9, zh: '麻雀', en: 'Mahjong', note: 'Four players and 144 tiles. Hong Kong lists the carving of the tiles among its traditions.' },
  { id: 'lion', x: 7.9, z: -1.5, zh: '舞獅', en: 'Lion dance', note: 'Two dancers under one lion. The drum tells them what to do, and the lion brings luck.' },
  { id: 'temple', x: 12.4, z: 0, zh: '求籤', en: 'Fortune sticks', note: 'Shake the cup until one stick falls out. The number on it is your answer.', act: 'Shake the cup' },
]

/** What else the tea caf\u00e9 will bring him. `eat`: what of it he carries away in his hand. */
export const CAFE_ORDERS: { id: 'tea' | 'lemon' | 'toast'; zh: string; en: string; act: string; eat: 'tea' | 'lemon' | 'toast' }[] = [
  { id: 'tea', zh: '\u7d72\u896a\u5976\u8336', en: 'Milk tea', act: 'Order milk tea', eat: 'tea' },
  { id: 'lemon', zh: '\u51cd\u6ab8\u8336', en: 'Iced lemon tea', act: 'Order lemon tea', eat: 'lemon' },
  { id: 'toast', zh: '\u897f\u591a\u58eb', en: 'French toast', act: 'Order French toast', eat: 'toast' },
]

/** Somewhere for him to sit. He is put at x, z, turned to `heading` (0 looks along +z), on a seat `height` up; `in` is where
 * he stands to get in, and gets out to. These are the ones no guest is given. */
export interface Seat { x: number; z: number; heading: number; height: number; in: [number, number] }
const E = Math.PI / 2
const seat = (x: number, z: number, heading: number, height: number, ix: number, iz: number): Seat => ({ x, z, heading, height, in: [ix, iz] })
export const SEATS: Record<'cafe' | 'market' | 'ferry' | 'peak' | 'promenade', Seat[]> = {
  // the second booth on each side of the caf\u00e9, both benches
  cafe: [-1, 1].flatMap((s) => [seat(-2.61, s * 1.48, E, 0.5, -2.61, s * 0.45), seat(-1.29, s * 1.48, -E, 0.5, -1.29, s * 0.45)]),
  // two stools of the first folding table by the wok
  market: [seat(1.21, -3.08, 2.96, 0.446, 1.21, -2.3), seat(2.12, -3.73, -1.72, 0.446, 2.25, -2.3)],
  // by the middle way on the two front benches, facing the bow. ferry.ts turns them round with their backs
  ferry: [-6.5, -5.2].flatMap((z) => [-1, 1].map((s) => seat(s * 1.07, z, Math.PI, 0.43, s * 0.6, z))),
  peak: [-1.35, -0.45].map((x) => seat(x, 3.62, Math.PI, 0.48, x, 2.9)),
  // the two benches of the promenade that nobody else has, facing the water
  promenade: [-8.4, -7.6, -2.9, -2.1].map((x) => seat(x, 7.72, Math.PI, 0.48, x, 7.1)),
}
/** Where he can walk out of a room: past this, he has gone through the door. */
export const EXITS = { cafe: { x: -5.85, z: 0 }, floor: { x: 0, z: 11.05 } }

/** The time in Hong Kong, as hours and minutes. */
const HK = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Hong_Kong', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
export function hkTime(at: Date): [number, number] {
  const [h, m] = HK.format(at).split(':').map(Number)
  return [h, m]
}
/** How far round each hand is, clockwise from twelve, in radians. */
export function hands(at: Date): { hour: number; minute: number } {
  const [h, m] = hkTime(at)
  return { hour: (((h % 12) + m / 60) / 12) * Math.PI * 2, minute: (m / 60) * Math.PI * 2 }
}

/** A ferry bench back going over, k from 0 to 1: where the middle of the back is from the middle of the seat (up, towards
 * the stern), and how it leans. It goes over on its arms, so it ends leaning the other way. */
export function benchBack(k: number): { y: number; z: number; lean: number } {
  const up = 0.26, back = 0.258, r = Math.hypot(up, back), a = Math.atan2(back, up) * (1 - 2 * k)
  return { y: 0.44 + r * Math.cos(a), z: r * Math.sin(a), lean: 0.17 * (1 - 2 * k) }
}

/** Whether a place that was last stepped at `last` has been away: he left and came back. A tab that was only hidden does not count. */
let shown = 0
if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => { shown = performance.now() })
export const beenAway = (last: number, now: number) => now - last > 1500 && shown <= last
/** Somebody who has asked for less movement. */
export const still = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
