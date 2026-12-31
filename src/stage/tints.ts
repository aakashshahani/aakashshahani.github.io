import type { Theme } from './settings'

/** The ground of each page, dark and light: nearly the same everywhere, with a little of the project's own color. */
export const TINTS: Record<string, readonly [dark: string, light: string]> = {
  globe: ['#15060a', '#f9f0eb'],
  tickforge: ['#17060a', '#f9eeea'],
  highwater: ['#0b0b11', '#ebf2f4'],
  splatforge: ['#0c0d10', '#eff2f2'],
  hongkong: ['#1a060b', '#f9ece8'],
  scholarlens: ['#140a0c', '#f6f0ea'],
  proteinbind: ['#0c0c12', '#ecf2f5'],
  jobhunt: ['#18080a', '#f9efe8'],
  pokersim: ['#190810', '#f8eced'],
  tradepulse: ['#0f0a0f', '#f2eff1'],
  urbanflow: ['#150a08', '#f8f0e9'],
  newsrec: ['#120a13', '#f3eff4'],
  fraudguard: ['#170a07', '#f9efe7'],
  'agent-review-skills': ['#120b0b', '#f5f0eb'],
}
export const tint = (id: string, theme: Theme) => TINTS[id][theme === 'dark' ? 0 : 1]
export const numbers = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as [number, number, number]
/** What bars that do not matter just now fade to. The page's ground, kept here because the controls run outside React. */
export const ground = { now: numbers(TINTS.globe[0]) }
