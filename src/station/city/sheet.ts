import type { Place } from './parts.ts'

/** Where everything written in the streets is on its sheet (station/city/boards.py). */
export const TALL = 16, WIDE = 8, ROUND = 8
/** the board of shop `trade`, one of eight */
export const board = (trade: number, v: number): Place => [v * 512, trade * 128, 512, 128]
/** the big advertisements for bare walls */
export const ADS = 8
export const ad = (i: number): Place => [2048 + (i % 4) * 512, 2048 + ((i >> 2) % 2) * 1024, 512, 1024]
export const tall = (i: number): Place => [(i % TALL) * 128, 2048, 128, 768]
export const wide = (i: number): Place => [(i % 4) * 512, 2816 + ((i >> 2) % 2) * 256, 512, 256]
export const round = (i: number): Place => [(i % ROUND) * 256, 3328, 256, 256]
export const POSTER: Place[] = [[0, 3584, 256, 512], [256, 3584, 256, 512]]
export const FLAG: Place = [512, 3584, 128, 256], TIMES: Place = [640, 3584, 128, 256], PAPERS: Place = [768, 3584, 512, 256]
export const goods = (i: number): Place => [1280 + (i % 4) * 128, 3584, 128, 256]
export const LOOK: Record<'right' | 'left', Place> = { right: [1792, 3584, 256, 256], left: [1792, 3840, 256, 256] }
export const bills = (i: number): Place => [512 + (i % 3) * 256, 3840, 256, 256]
/** How each board is made: a lit box of plastic, single letters that light up, or gilt under a lamp; eight for each trade. */
export const MADE = ['PPGPPGPG', 'PPGPPLGP', 'LLPPLPLL', 'LLGLLLLG', 'GPPPPGPP', 'PLPLPPLG', 'GLGLLPPL', 'LLLPLLLP', 'LPPLLPGL', 'LLLPLPLL', 'LLLLLLLL', 'PPLPPLPL', 'LLGPPLPL', 'PPPPPPPP', 'LLPGLPLP', 'PPGPGGPP']
/** which of the round ones goes with a trade, or -1 */
export const SMALL = [0, -1, -1, -1, 1, -1, -1, -1, -1, -1, 4, -1, 2, 5, 7, -1]

/** The second sheet (station/city/boards2.py), for the streets away from the harbour front: trades 16 to 31 and the rest of it. */
export const MORE = {
  TALL: 32, WIDE: 16, ROUND: 16, HOUSES: 16,
  board: (trade: number, v: number): Place => [v * 512, (trade - 16) * 128, 512, 128],
  tall: (i: number): Place => [i * 128, 2048, 128, 768], wide: (i: number): Place => [(i % 8) * 512, 2816 + (i >> 3) * 256, 512, 256], round: (i: number): Place => [i * 256, 3328, 256, 256],
  house: (i: number): Place => [(i % 8) * 512, 3584 + (i >> 3) * 128, 512, 128], menu: (i: number): Place => [i * 256, 3840, 256, 256], number: (i: number): Place => [2048 + (i % 8) * 128, 3840 + (i >> 3) * 128, 128, 128],
  LETTERS: [1024, 3840, 256, 256] as Place, KEEP: [1280, 3840, 256, 256] as Place, DANGER: [1536, 3840, 256, 256] as Place, PARK: [1792, 3840, 256, 256] as Place,
  /** as MADE, trades 16 to 31 */
  MADE: ['PGPPGPLP', 'PPGGPLPG', 'PPPPPPLG', 'PPLPLPPP', 'PPPGPPGP', 'LPPGPGGP', 'GGPGLPLL', 'PLPPLPGP', 'PGPGPGPG', 'LPPPPLLG', 'PPLLLPPG', 'PPPPPPPP', 'PPPGPPPL', 'GPGGPLPG', 'LPLPLLLL', 'LLLPGLPL'],
}
