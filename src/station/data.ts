/** Where each project lives: a real stop on the MTR that suits it, on its real line. */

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
  en: string
  zh: string
  line: LineId
  /** the end of the line a train there is heading for, from Tsim Sha Tsui */
  toward: { zh: string; en: string }
  /** the colour of the station's walls */
  tile: string
  ink: string
  /** the station before and after it on the line */
  near: [string, string, string, string]
}

const WHITE = '#fbfaf5'
const INK = '#1d2023'

/** You start here. */
export const START: Station = { id: 'tsimshatsui', project: '', en: 'Tsim Sha Tsui', zh: '尖沙咀', line: 'tsuenwan', toward: { zh: '中環', en: 'Central' }, tile: '#d8d2c4', ink: INK, near: ['金鐘', 'Admiralty', '佐敦', 'Jordan'] }

export const STATIONS: Station[] = [
  { id: 'tickforge', project: 'tickforge', en: 'Central', zh: '中環', line: 'tsuenwan', toward: { zh: '荃灣', en: 'Tsuen Wan' }, tile: '#a5211c', ink: WHITE, near: ['', '', '金鐘', 'Admiralty'] },
  { id: 'pokersim', project: 'PokerSim', en: 'Jordan', zh: '佐敦', line: 'tsuenwan', toward: { zh: '荃灣', en: 'Tsuen Wan' }, tile: '#3f8f57', ink: WHITE, near: ['尖沙咀', 'Tsim Sha Tsui', '油麻地', 'Yau Ma Tei'] },
  { id: 'urbanflow', project: 'UrbanFlow', en: 'Mong Kok', zh: '旺角', line: 'tsuenwan', toward: { zh: '荃灣', en: 'Tsuen Wan' }, tile: '#b52a22', ink: WHITE, near: ['油麻地', 'Yau Ma Tei', '太子', 'Prince Edward'] },
  { id: 'splatforge', project: 'splatforge', en: 'Sham Shui Po', zh: '深水埗', line: 'tsuenwan', toward: { zh: '荃灣', en: 'Tsuen Wan' }, tile: '#14573c', ink: WHITE, near: ['太子', 'Prince Edward', '長沙灣', 'Cheung Sha Wan'] },
  { id: 'scholarlens', project: 'ScholarLens', en: 'HKU', zh: '香港大學', line: 'island', toward: { zh: '堅尼地城', en: 'Kennedy Town' }, tile: '#8fcab0', ink: INK, near: ['堅尼地城', 'Kennedy Town', '西營盤', 'Sai Ying Pun'] },
  { id: 'highwater', project: 'highwater', en: 'Heng Fa Chuen', zh: '杏花邨', line: 'island', toward: { zh: '柴灣', en: 'Chai Wan' }, tile: '#c63f26', ink: WHITE, near: ['筲箕灣', 'Shau Kei Wan', '柴灣', 'Chai Wan'] },
]

export const byId = (id: string) => STATIONS.find((s) => s.id === id)
