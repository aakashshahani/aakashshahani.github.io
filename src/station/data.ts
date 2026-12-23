/** The network: which work is on which line, and what each station looks like. */

export type LineId = 'city' | 'ai' | 'solid' | 'airport'

export interface Line {
  id: LineId
  en: string
  zh: string
  color: string
}

export const LINES: Record<LineId, Line> = {
  city: { id: 'city', en: 'City Line', zh: '城市綫', color: '#d23a2e' },
  ai: { id: 'ai', en: 'AI Line', zh: '人工智能綫', color: '#84479b' },
  solid: { id: 'solid', en: '3D Line', zh: '立體綫', color: '#138a5c' },
  airport: { id: 'airport', en: 'Airport Line', zh: '機場綫', color: '#0d8690' },
}

export interface Station {
  id: string
  en: string
  zh: string
  line: LineId
  also?: LineId
  /** the colour of the station's mosaic */
  tile: string
  ink: string
  /** a project from content.ts, or one of the personal stops */
  kind: 'project' | 'city'
}

const WHITE = '#fbfaf5'
const INK = '#1d2023'

export const STATIONS: Station[] = [
  { id: 'tickforge', en: 'tickforge', zh: '交易所', line: 'city', tile: '#a8231d', ink: WHITE, kind: 'project' },
  { id: 'urbanflow', en: 'UrbanFlow', zh: '的士站', line: 'city', tile: '#dba51c', ink: INK, kind: 'project' },
  { id: 'scholarlens', en: 'ScholarLens', zh: '論文', line: 'ai', also: 'city', tile: '#6d3a86', ink: WHITE, kind: 'project' },
  { id: 'pokersim', en: 'PokerSim', zh: '牌局', line: 'ai', tile: '#17613f', ink: WHITE, kind: 'project' },
  { id: 'splatforge', en: 'splatforge', zh: '立體影像', line: 'solid', also: 'ai', tile: '#7d8a92', ink: WHITE, kind: 'project' },
  { id: 'highwater', en: 'highwater', zh: '水位', line: 'solid', tile: '#0f7f95', ink: WHITE, kind: 'project' },
  { id: 'hongkong', en: 'Hong Kong', zh: '香港', line: 'airport', tile: '#e9e4d6', ink: INK, kind: 'city' },
  { id: 'hyderabad', en: 'Hyderabad', zh: '海得拉巴', line: 'airport', tile: '#d98b4a', ink: WHITE, kind: 'city' },
  { id: 'tampa', en: 'Tampa', zh: '坦帕', line: 'airport', tile: '#2f9e8f', ink: WHITE, kind: 'city' },
]

export const byId = (id: string) => STATIONS.find((s) => s.id === id)
