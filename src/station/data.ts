/** The network: which work is on which line, and what each station looks like. */

export type LineId = 'trading' | 'data' | 'ml' | 'agents' | 'sim' | 'airport'

export interface Line {
  id: LineId
  en: string
  zh: string
  color: string
}

export const LINES: Record<LineId, Line> = {
  trading: { id: 'trading', en: 'Trading Line', zh: '交易綫', color: '#d23a2e' },
  data: { id: 'data', en: 'Data Line', zh: '數據綫', color: '#e39a1c' },
  ml: { id: 'ml', en: 'Machine Learning Line', zh: '機器學習綫', color: '#2470c2' },
  agents: { id: 'agents', en: 'AI Agents Line', zh: '智能代理綫', color: '#84479b' },
  sim: { id: 'sim', en: 'Simulation Line', zh: '模擬綫', color: '#138a5c' },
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
  { id: 'tickforge', en: 'tickforge', zh: '交易所', line: 'trading', tile: '#a8231d', ink: WHITE, kind: 'project' },
  { id: 'tradepulse', en: 'TradePulse', zh: '即市', line: 'trading', also: 'data', tile: '#d56a1f', ink: WHITE, kind: 'project' },
  { id: 'urbanflow', en: 'UrbanFlow', zh: '的士站', line: 'data', tile: '#dba51c', ink: INK, kind: 'project' },
  { id: 'fraudguard', en: 'FraudGuard', zh: '防騙', line: 'ml', also: 'data', tile: '#1f4a86', ink: WHITE, kind: 'project' },
  { id: 'newsrec', en: 'NewsRec', zh: '報攤', line: 'ml', tile: '#4f9cc9', ink: WHITE, kind: 'project' },
  { id: 'proteinbind', en: 'ProteinBind', zh: '蛋白質', line: 'ml', tile: '#8fc4bd', ink: INK, kind: 'project' },
  { id: 'scholarlens', en: 'ScholarLens', zh: '論文', line: 'agents', also: 'ml', tile: '#6d3a86', ink: WHITE, kind: 'project' },
  { id: 'jobhunt', en: 'jobhunt', zh: '搵工', line: 'agents', tile: '#c2577f', ink: WHITE, kind: 'project' },
  { id: 'pokersim', en: 'PokerSim', zh: '牌局', line: 'agents', also: 'sim', tile: '#17613f', ink: WHITE, kind: 'project' },
  { id: 'splatforge', en: 'splatforge', zh: '立體影像', line: 'sim', tile: '#7d8a92', ink: WHITE, kind: 'project' },
  { id: 'highwater', en: 'highwater', zh: '水位', line: 'sim', tile: '#0f7f95', ink: WHITE, kind: 'project' },
  { id: 'hongkong', en: 'Hong Kong', zh: '香港', line: 'airport', tile: '#e9e4d6', ink: INK, kind: 'city' },
  { id: 'hyderabad', en: 'Hyderabad', zh: '海得拉巴', line: 'airport', tile: '#d98b4a', ink: WHITE, kind: 'city' },
  { id: 'tampa', en: 'Tampa', zh: '坦帕', line: 'airport', tile: '#2f9e8f', ink: WHITE, kind: 'city' },
]

export const byId = (id: string) => STATIONS.find((s) => s.id === id)
