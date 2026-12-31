import type { Look } from './load'

export interface Told { look: Look; /** how large it stands in a page's top, where it is a long one */ open?: number; /** what is to be seen, in one or two sentences: scripts/shapes.py makes it from the file named there */ says: string }
const look = (yaw: number, pitch: number, r: number, mid: number, spin = 0): Look => ({ yaw, pitch, r, mid, spin })

/** Every shape that the bars take. The words say which real data it is. */
export const LOOKS: Record<string, Told> = {
  globe: { look: look(-0.35, 0.32, 1.14, 1.0, 0.07), open: 0.96, says: 'The Earth, made of 40,000 bars. The higher a bar, the more light that place gives off at night.' },
  tickforge: { look: look(-1.0, 0.62, 1.34, 0.08), open: 0.84, says: 'Two minutes of AMD on Nasdaq, January 30, 2019. Every bar is shares waiting at one price: buyers in blue, sellers in red.' },
  highwater: { look: look(0.55, 0.72, 1.3, 0.08), open: 0.94, says: 'Tampa Bay in Hurricane Idalia, 2023. The height of the water is the highest it got in the model; flooded land is red.' },
  splatforge: { look: look(0.62, 0.2, 1.22, 0.42), open: 0.84, says: 'A truck learned from photos: 40,000 of the 1.9 million splats of the trained scene.' },
  scholarlens: { look: look(0.3, 0.42, 1.36, 0.5), says: 'A library of 12 papers. Dark lines are its 110 claims; the red arcs join claims that contradict each other.' },
  proteinbind: { look: look(0.25, 0.12, 1.2, 0.98, 0.16), says: 'A human enzyme, PNPO. The redder, the surer the model is that a small molecule attaches there. The real ones are blue.' },
  jobhunt: { look: look(-0.42, 0.62, 1.4, 0.1), open: 0.92, says: 'One card for each of the 4,770 postings of one run, in no order. The 54 red ones were left at the end.' },
  pokersim: { look: look(0.72, 0.62, 1.34, 0.25), open: 0.8, says: 'All 169 starting hands. The higher the stack, the better the chance of winning against one random hand.' },
  urbanflow: { look: look(-0.4, 0.8, 1.34, 0.05), open: 0.94, says: 'New York City, January 2024. The higher a zone, the more yellow cab pickups it had for its size.' },
  tradepulse: { look: look(-0.32, 0.16, 1.5, 0.75), says: '51 minutes of bitcoin, December 4, 2026: one candle a minute, made from recorded Coinbase trades.' },
  fraudguard: { look: look(-0.62, 0.3, 1.48, 0.6), says: '88,581 payments. The further right, the higher the score has to be to stop one: fraud caught in red, honest ones stopped in blue.' },
  newsrec: { look: look(0.3, 0.12, 1.3, 0.96, 0.12), says: '644 news articles. The closer two are, the more alike the model finds them; a color is a section.' },
  'agent-review-skills': { look: look(0.62, 0.62, 1.42, 0.35), open: 0.88, says: 'The first pass of the audit: 12 repositories, eight lenses each, 9 finished.' },
  hongkong: { look: look(-0.5, 0.6, 1.3, 0.1), open: 0.9, says: 'Tsim Sha Tsui, with the roof heights of the government’s 3D map.' },
}
