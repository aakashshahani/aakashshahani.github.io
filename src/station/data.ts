/** Where each project lives: a real stop on the MTR that suits it, on its real line. Everything written
 * calls the stop by its project; only the spoken announcements use the real name. */

export type LineId = 'tsuenwan' | 'island'

export interface Line {
  id: LineId
  en: string
  zh: string
  color: string
}

export const LINES: Record<LineId, Line> = {
  tsuenwan: { id: 'tsuenwan', en: 'Tsuen Wan Line', zh: '荃灣綫', color: '#d7262b' },
  island: { id: 'island', en: 'Island Line', zh: '港島綫', color: '#0a74bf' },
}

export interface Station {
  id: string
  /** the project that lives here, or nothing for the stop you start from */
  project: string
  /** what it is, in a few words anyone understands */
  what: string
  en: string
  zh: string
  line: LineId
  /** the end of the line a train there is heading for, from Tsim Sha Tsui */
  toward: { zh: string; en: string }
  /** the colour of the station's walls */
  tile: string
  ink: string
  /** where the next train goes, when that is not simply the next stop */
  bound?: string
}

const WHITE = '#fbfaf5'
const INK = '#1d2023'

/** You start here. */
export const START: Station = { id: 'tsimshatsui', project: '', what: '', en: 'Tsim Sha Tsui', zh: '尖沙咀', line: 'tsuenwan', toward: { zh: '中環', en: 'Central' }, tile: '#d8d2c4', ink: INK }

export const STATIONS: Station[] = [
  { id: 'tickforge', project: 'tickforge', what: 'Trading exchange engine in C++', en: 'Central', zh: '中環', line: 'tsuenwan', toward: { zh: '荃灣', en: 'Tsuen Wan' }, tile: '#a5211c', ink: WHITE },
  { id: 'pokersim', project: 'PokerSim', what: 'AI agents that play poker', en: 'Jordan', zh: '佐敦', line: 'tsuenwan', toward: { zh: '荃灣', en: 'Tsuen Wan' }, tile: '#3f8f57', ink: WHITE },
  { id: 'urbanflow', project: 'UrbanFlow', what: 'New York taxi data pipeline', en: 'Mong Kok', zh: '旺角', line: 'tsuenwan', toward: { zh: '荃灣', en: 'Tsuen Wan' }, tile: '#b52a22', ink: WHITE },
  { id: 'splatforge', project: 'splatforge', what: '3D scenes from photos', en: 'Sham Shui Po', zh: '深水埗', line: 'tsuenwan', toward: { zh: '荃灣', en: 'Tsuen Wan' }, tile: '#14573c', ink: WHITE },
  { id: 'scholarlens', project: 'ScholarLens', what: 'Finds papers that disagree', en: 'HKU', zh: '香港大學', line: 'island', toward: { zh: '堅尼地城', en: 'Kennedy Town' }, tile: '#8fcab0', ink: INK },
  { id: 'highwater', project: 'highwater', what: 'Hurricane flood simulator', en: 'Heng Fa Chuen', zh: '杏花邨', line: 'island', toward: { zh: '柴灣', en: 'Chai Wan' }, tile: '#c63f26', ink: WHITE },
]

/** The stop after this one, going round all six. */
export const after = (s: Station) => STATIONS[(STATIONS.indexOf(s) + 1) % STATIONS.length]
/** What a sign calls the place the next train goes. */
export const bound = (s: Station) => s.bound ?? after(s).project

/** Stops with a place of their own upstairs, built out of the project. */
export const WORLDS: Record<string, { far: 'floor'; act: string }> = { tickforge: { far: 'floor', act: 'Walk onto the trading floor' } }

/** On the trading floor: shares in one order, and the most a visitor may hold or owe. */
export const LOT = 100, MOST = 1000

/** Projects without a stop: each has a shop window on the neon street. */
export const SHOPS = ['tradepulse', 'fraudguard', 'newsrec', 'jobhunt']
/** A picture of a project: out of its film, or its own where nothing was filmed. */
export const picture = (p: { id: string; image?: string }) => (SHOPS.includes(p.id) || STATIONS.some((s) => s.id === p.id) ? `/station/live/${p.id}.webp` : p.image ?? '')

export const byId = (id: string) => STATIONS.find((s) => s.id === id)
