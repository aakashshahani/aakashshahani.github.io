import type { Shape } from './load'
import { ground } from './tints.ts'
import N from './numbers.json' with { type: 'json' }

type Color = readonly [number, number, number]
const RED: Color = [240, 81, 47], BONE: Color = [237, 217, 210], ROSE: Color = [217, 160, 152], SEA: Color = [47, 126, 150]

/** The one control on a project's page. It changes the bars by what each of them stands for (its group, see scripts/shapes.py). */
export interface Play {
  /** what the control sets */
  ask: string
  /** a slider from, to and in steps of, or a few choices */
  range?: [from: number, to: number, step: number]; picks?: string[]
  /** where it stands before anybody has touched it: the shape is then as it is everywhere else */
  start: number
  /** the setting in a word or two, and then what is seen, in full sentences */
  at: (v: number) => string; says: (v: number) => string
  /** worth watching from one end to the other */
  runs?: boolean
  bars: (v: number, b: Bars) => void
  /** what has to be fetched before the control can work */
  needs?: () => Promise<unknown>
}

/** A shape's bars, to be changed one by one. */
class Bars {
  s: Shape; g: Uint8Array; n: number
  constructor(s: Shape) { this.s = { ...s, pos: s.pos.slice(), half: s.half.slice(), rgb: s.rgb.slice() }; this.g = s.group; this.n = s.count }
  gone(i: number) { const { pos, half } = this.s; for (let k = 0; k < 3; k++) half[i * 3 + k] = 0; pos[i * 3 + 1] = 0.004 }
  /** a bar that stands on the ground gets another height */
  tall(i: number, h: number) { this.s.half[i * 3 + 1] = h / 2; this.s.pos[i * 3 + 1] = h / 2 }
  paint(i: number, c: Color, share = 1) { for (let k = 0; k < 3; k++) this.s.rgb[i * 3 + k] = Math.round(this.s.rgb[i * 3 + k] * (1 - share) + c[k] * share) }
  /** still there, but nearly the colour of the ground */
  dim(i: number) { this.paint(i, ground.now, 0.66) }
}
export const alter = (p: Play, v: number) => (s: Shape) => { const b = new Bars(s); p.bars(v, b); return b.s }

const clock = (ms: number) => { const s = Math.floor(ms / 1000), h = Math.floor(s / 3600); return `${h}:${String(Math.floor(s / 60) % 60).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}` }
const minute = (v: number) => { const [h, m] = N.tradepulse.start.slice(11).split(':').map(Number), t = h * 60 + m + v; return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}` }
const pct = (x: number) => (x < 0.0095 ? `${(x * 100).toFixed(2)}%` : x < 0.095 ? `${(x * 100).toFixed(1)}%` : `${Math.round(x * 100)}%`)
const hour = (h: number) => `${h % 12 || 12} ${h < 12 ? 'am' : 'pm'}`
const LENSES = ['correctness', 'tests', 'security and privacy', 'performance and reliability', 'claims against reality', 'code quality', 'build and packaging', 'its method']
const NAMES: Record<string, string> = { news: 'News', sports: 'Sports', finance: 'Finance', foodanddrink: 'Food', lifestyle: 'Lifestyle', travel: 'Travel', health: 'Health' }
const SECTIONS = N.newsrec.sections.slice(0, 6) as [string, number][]

let cabs: Record<string, { wd: number[] }> | null = null, busiest = 1
const pickups = (h: number) => Object.values(cabs ?? {}).reduce((n, z) => n + z.wd[h], 0)

export const PLAYS: Record<string, Play> = {
  tickforge: {
    ask: 'Time', range: [0, N.tickforge.bid.length - 1, 1], start: N.tickforge.bid.length - 1, runs: true,
    at: (v) => clock(N.tickforge.start + v * N.tickforge.step),
    says: (v) => `New York time, just after the market opened. The best offer to buy was $${N.tickforge.bid[v].toFixed(2)} and the best offer to sell $${N.tickforge.ask[v].toFixed(2)}.`,
    bars: (v, b) => { for (let i = 0; i < b.n; i++) if (b.g[i] > v) b.gone(i) },
  },
  highwater: {
    ask: 'Tampa Bay', picks: ['In the storm', 'Without the storm', 'Flooded land'], start: 0,
    at: (v) => ['In the storm', 'Without the storm', 'Flooded land'][v],
    says: (v) => [`The highest water of the storm in each place, up to ${N.highwater.top.toFixed(1)} m in the model. Flooded land is red.`, 'The sea at rest, and the land that the storm flooded is dry again.', 'Only the land that the storm put under water in the model.'][v],
    bars: (v, b) => { if (v === 2) { for (let i = 0; i < b.n; i++) if (b.g[i] !== 2) b.dim(i); return } if (v) for (let i = 0; i < b.n; i++) if (b.g[i]) { b.tall(i, b.g[i] === 1 ? 0.05 : 0.105); b.paint(i, b.g[i] === 1 ? SEA : BONE) } },
  },
  splatforge: {
    ask: 'Splats', range: [1, 100, 1], start: 100, runs: true,
    at: (v) => (v * 400).toLocaleString('en-US'),
    says: (v) => `The truck from its ${v === 100 ? '40,000 splats' : `${(v * 400).toLocaleString('en-US')} largest splats`}. The whole trained scene has 1.9 million of them.`,
    bars: (v, b) => { for (let i = 0; i < b.n; i++) if (b.g[i] >= v) b.gone(i) },
  },
  scholarlens: {
    ask: 'Pairs of claims', picks: ['All', 'Contradict', 'Support'], start: 0,
    at: (v) => ['All', 'Contradict', 'Support'][v],
    says: (v) => [`${N.scholarlens.contradiction + N.scholarlens.support + N.scholarlens.nuance} pairs that have to do with each other, among ${N.scholarlens.claims} claims from ${N.scholarlens.papers} papers.`, `The ${N.scholarlens.contradiction} pairs of claims that contradict each other.`, `The ${N.scholarlens.support} pairs in which one claim supports the other.`][v],
    bars: (v, b) => { if (v) for (let i = 0; i < b.n; i++) if (b.g[i] && b.g[i] !== v) b.gone(i) },
  },
  proteinbind: {
    ask: 'Mark a place from', range: [5, 90, 1], start: 36,
    at: (v) => `${v}% sure`,
    says: (v) => { const on = N.proteinbind.probs.map((p) => Math.round(p * 100) >= v), real = [...N.proteinbind.real]; return `The model marks ${on.filter(Boolean).length} of the ${on.length} places along the protein. It finds ${on.filter((x, i) => x && real[i] === '1').length} of the ${real.filter((x) => x === '1').length} where a molecule really attaches.` },
    bars: (v, b) => { for (let i = 0; i < b.n; i++) if (b.g[i] <= 100) b.paint(i, b.g[i] >= v ? RED : BONE) },
  },
  jobhunt: {
    ask: 'Postings', picks: ['All 4,770', 'After the filters', 'At the end'], start: 0,
    at: (v) => ['4,770', '97', '54'][v],
    says: (v) => ['Every posting that one run brought in.', '97 were left by the filters for place, age and job title.', '54 were left after the check for red flags, which quotes the sentence that rules a posting out.'][v],
    bars: (v, b) => { for (let i = 0; i < b.n; i++) if (b.g[i] < v) b.gone(i) },
  },
  pokersim: {
    ask: 'Hands that win at least', range: [30, 80, 1], start: 30, runs: true,
    at: (v) => `${v}% of the time`,
    says: (v) => { const n = N.pokersim.win.filter((w) => w >= v).length; return `${n === 169 ? 'All' : `${n} of the`} 169 starting hands ${n === 1 ? 'does' : 'do'}, against one random hand. Pairs are red.` },
    bars: (v, b) => { for (let i = 0; i < b.n; i++) if (b.g[i] < v) b.gone(i) },
  },
  hongkong: {
    ask: 'Roofs from', range: [0, 260, 10], start: 0, runs: true,
    at: (v) => `${v} m`,
    says: (v) => (v ? `Only what is at least ${v} m high still stands.` : 'Every roof of the government’s map in this part of the city.'),
    bars: (v, b) => { for (let i = 0; i < b.n; i++) if (b.g[i] !== 255 && b.g[i] * 2 < v) { b.tall(i, 0.03); b.paint(i, ROSE) } },
  },
  urbanflow: {
    ask: 'Hour', range: [0, 23, 1], start: 17, runs: true,
    at: hour,
    says: (v) => `An average weekday in January 2024: ${Math.round(pickups(v)).toLocaleString('en-US')} yellow cab pickups in the hour from ${hour(v)}.`,
    needs: async () => {
      cabs ??= await fetch('/demos/urbanflow/zone_hours.json').then((r) => r.json())
      busiest = Math.max(...N.urbanflow.zones.slice(0, 60).flatMap((z, k) => (cabs![z]?.wd ?? [0]).map((n) => n / N.urbanflow.area[k]))) * 0.8
    },
    bars: (v, b) => {
      const { zones, area, foot, tall } = N.urbanflow, now = zones.map((z, k) => (cabs?.[z]?.wd[v] ?? 0) / area[k] / busiest)
      for (let i = 0; i < b.n; i++) { const t = Math.min(1.1, now[b.g[i]]); b.tall(i, foot + tall * t ** 0.62); b.paint(i, ROSE); b.paint(i, BONE, Math.min(1, t * 6)); b.paint(i, RED, Math.max(0, Math.min(1, t * 1.25 - 0.12))) }
    },
  },
  tradepulse: {
    ask: 'Minute', range: [0, N.tradepulse.close.length - 1, 1], start: N.tradepulse.close.length - 1, runs: true,
    at: (v) => `${minute(v)} UTC`,
    says: (v) => `At the end of this minute one bitcoin cost $${Math.round(N.tradepulse.close[v]).toLocaleString('en-US')}. The rose bars behind are how much was traded.`,
    bars: (v, b) => { for (let i = 0; i < b.n; i++) if (b.g[i] > v) b.gone(i) },
  },
  fraudguard: {
    ask: 'Stop a payment from a score of', range: [0, N.fraudguard.at.length - 1, 1], start: 30, runs: true,
    at: (v) => N.fraudguard.at[v].toFixed(N.fraudguard.at[v] < 0.1 ? 3 : 2),
    says: (v) => `On the validation payments this catches ${pct(N.fraudguard.caught[v])} of the fraud (red) and also stops ${pct(N.fraudguard.stopped[v])} of the honest payments (blue).`,
    bars: (v, b) => { for (let i = 0; i < b.n; i++) if (b.g[i] !== v) b.dim(i) },
  },
  newsrec: {
    ask: 'Section', picks: ['All', ...SECTIONS.map(([k]) => NAMES[k])], start: 0,
    at: (v) => (v ? NAMES[SECTIONS[v - 1][0]] : 'All'),
    says: (v) => (v ? `${SECTIONS[v - 1][1]} articles. Where they stand together, the model has learned the section from the words alone.` : '644 articles. The closer two are, the more alike the model finds them.'),
    bars: (v, b) => { if (v) for (let i = 0; i < b.n; i++) if (b.g[i] !== v - 1) b.dim(i) },
  },
  'agent-review-skills': {
    ask: 'Lens', range: [1, 8, 1], start: 8,
    at: (v) => `${v} of 8`,
    says: (v) => `Every file is read for ${LENSES[v - 1]}. The first pass did this for 9 of 12 repositories; the empty frames are the other three.`,
    bars: (v, b) => { for (let i = 0; i < b.n; i++) if (b.g[i] < 8) { if (b.g[i] === v - 1) b.paint(i, RED); else { b.paint(i, BONE); b.dim(i) } } },
  },
}
