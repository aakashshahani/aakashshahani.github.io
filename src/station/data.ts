import type { Far } from './abroad'

/** The stops of the subway. Everything written calls a stop by the landmark above it; only the spoken
 * announcements use the names of the real stations. */

export type LineId = 'cross' | 'island'

export interface Line {
  id: LineId
  en: string
  zh: string
  color: string
}

export const LINES: Record<LineId, Line> = {
  cross: { id: 'cross', en: 'Cross-Harbour Line', zh: '過海綫', color: '#d7262b' },
  island: { id: 'island', en: 'Island Line', zh: '港島綫', color: '#0a74bf' },
}

export interface Station {
  id: string
  /** the landmark above it */
  name: string
  zh: string
  /** what there is, in a few words */
  what: string
  line: LineId
  /** which way the trains at its platform run: to the harbour's south side, or away from it */
  south: boolean
  /** the colour of the station's walls */
  tile: string
  ink: string
  /** the place above it, and what goes there is called on a button */
  far?: Far
  act?: string
  /** what is shown on the platform's big screen and on the one in the train */
  reel?: ReelId
  /** its picture on posters */
  pic?: string
  /** where the next train goes, when that is not simply the next stop */
  bound?: string
}

const WHITE = '#fbfaf5'
const INK = '#1d2023'

/** You start here. */
export const START: Station = { id: 'clocktower', name: 'Clock Tower', zh: '鐘樓', what: '', line: 'cross', south: true, tile: '#d8d2c4', ink: INK }

/** What the big walls, the screens and the television show, drawn as it is watched (reels.ts). */
export type ReelId = 'chess' | 'prices' | 'tides' | 'oldfilm' | 'racing' | 'lesson'
export const REELS: Record<ReelId, { name: string; short: string; zh: string; what: string }> = {
  chess: { name: 'Chinese Chess', short: 'Chess', zh: '象棋', what: 'The game on the table, live' },
  prices: { name: 'Stock Prices', short: 'Shares', zh: '股價', what: 'Straight from the old exchange' },
  tides: { name: 'Tides Today', short: 'Tides', zh: '潮汐', what: 'The harbour, hour by hour' },
  oldfilm: { name: 'Old Film', short: 'Old film', zh: '舊片', what: 'The harbour in black and white' },
  racing: { name: 'Racing Live', short: 'Racing', zh: '賽馬', what: 'Ten horses, one winner' },
  lesson: { name: 'Speak Cantonese', short: 'Cantonese', zh: '廣東話', what: 'One line at a time' },
}
export const WALLS = Object.keys(REELS) as ReelId[]

export const STATIONS: Station[] = [
  { id: 'exchange', name: 'Old Stock Exchange', zh: '舊交易所', what: 'Red jackets and open outcry', line: 'cross', south: false, tile: '#a5211c', ink: WHITE, far: 'floor', act: 'Walk onto the trading floor', reel: 'prices', pic: 'floor' },
  { id: 'stalls', name: 'Night Market', zh: '夜市', what: 'Hot food and a temple', line: 'cross', south: false, tile: '#3f8f57', ink: WHITE, far: 'market', act: 'Go up to the night market', reel: 'lesson', pic: 'market' },
  { id: 'neon', name: 'Neon Street', zh: '霓虹街', what: 'Signs, shops and trams', line: 'cross', south: false, tile: '#b52a22', ink: WHITE, far: 'night', act: 'Go up to the neon street', reel: 'oldfilm', pic: 'night' },
  { id: 'teahouse', name: 'Tea Café', zh: '茶餐廳', what: 'Milk tea and pineapple buns', line: 'cross', south: false, tile: '#14573c', ink: WHITE, far: 'cafe', act: 'Go up to the tea café', reel: 'chess', pic: 'cafe' },
  { id: 'summit', name: 'The Peak', zh: '山頂', what: 'The city from above', line: 'island', south: false, tile: '#8fcab0', ink: INK, far: 'peak', act: 'Go up to the Peak', reel: 'racing', pic: 'peak' },
  { id: 'seawall', name: 'Sea Wall', zh: '海堤', what: 'Where typhoons come ashore', line: 'island', south: true, tile: '#c63f26', ink: WHITE, far: 'city', act: 'Sit out a typhoon', reel: 'tides', pic: 'city' },
]

/** The stop after this one, going round all six. */
export const after = (s: Station) => STATIONS[(STATIONS.indexOf(s) + 1) % STATIONS.length]
/** What a sign calls the place the next train goes. */
export const bound = (s: Station) => s.bound ?? after(s).name
export const byId = (id: string) => STATIONS.find((s) => s.id === id)

/** On the trading floor: shares in one order, and the most a visitor may hold or owe. */
export const LOT = 100, MOST = 1000

/** The four shops on the neon street that have something in the window. */
export const SHOPS = ['changer', 'locksmith', 'newsstand', 'herbal']
