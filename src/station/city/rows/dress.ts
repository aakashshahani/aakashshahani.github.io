import { bit, type Hue, type Parts, type Place, type Stuff, type V3 } from '../parts.ts'
import { bills, board, goods, MADE, MORE, PAPERS, POSTER, round, SMALL, TALL, tall, WIDE, wide } from '../sheet.ts'
import { highOf } from './high.ts'
import { JUT, type Pane } from './cut.ts'
import { KIND, TRADES, type Front } from './who.ts'

/** What sticks out of the houses away from the harbour front: boards and signs that can be told from far off, and, for close by, what stands on the
 * pavement and hangs under the windows. Everything is drawn by lot from the number of the spot, so that it is there again the next time. */

const UNDER = 3.06, DARK: Hue = [0.17, 0.17, 0.18], STEEL: Hue = [0.55, 0.56, 0.57], IRON: Hue = [0.33, 0.33, 0.33]
const CLOTH: Hue[] = [[0.10, 0.36, 0.26, 1], [0.66, 0.13, 0.12, 1], [0.13, 0.25, 0.47, 1], [0.80, 0.60, 0.15, 0], [0.48, 0.12, 0.14, 0], [0.12, 0.33, 0.30, 0]]
const PLASTIC: Hue[] = [[0.80, 0.16, 0.13], [0.14, 0.34, 0.62], [0.10, 0.50, 0.33], [0.86, 0.66, 0.14], [0.86, 0.86, 0.82], [0.88, 0.45, 0.16]], CARD: Hue[] = [[0.66, 0.53, 0.38], [0.60, 0.47, 0.33], [0.90, 0.92, 0.91], [0.70, 0.58, 0.44]]
const SHIRT: Hue[] = [[0.92, 0.92, 0.90], [0.62, 0.74, 0.86], [0.24, 0.30, 0.46], [0.84, 0.56, 0.58], [0.90, 0.82, 0.56], [0.30, 0.30, 0.32], [0.55, 0.72, 0.60], [0.78, 0.26, 0.24]]
type Sheet = [Place, Stuff]
const pick = (f: { seed: number }, i: number) => bit((f.seed & 0xffff) + i * 17 + 3, ((f.seed >>> 16) & 0xffff) + i * 11 + 5)
const of = <T,>(l: readonly T[], k: number) => l[Math.min(l.length - 1, Math.floor(k * l.length))]
/** the ones that hang from either sheet, by one number */
const long = (k: number): Sheet => { const i = Math.floor(k * (TALL + MORE.TALL)); return i < TALL ? [tall(i), 'sheet'] : [MORE.tall(i - TALL), 'more'] }
const broad = (k: number): Sheet => { const i = Math.floor(k * (WIDE + MORE.WIDE)); return i < WIDE ? [wide(i), 'sheet'] : [MORE.wide(i - WIDE), 'more'] }
const little = (i: number): Sheet => (i < 8 ? [round(i), 'sheet'] : [MORE.round(i - 8), 'more'])

/** a flat sign that stands out from the wall, seen from both sides */
function blade(p: Parts, r: number, a: number, b: number, y0: number, y1: number, thick: number, [place, stuff]: Sheet, lit: number) {
  const h = thick / 2
  p.print([[r + h, y0, b], [r + h, y0, a], [r + h, y1, a], [r + h, y1, b]], place, lit, 1, stuff).print([[r - h, y0, a], [r - h, y0, b], [r - h, y1, b], [r - h, y1, a]], place, lit, 1, stuff)
  p.quad([[r - h, y0, b], [r + h, y0, b], [r + h, y1, b], [r - h, y1, b]], DARK).quad([[r - h, y0, a], [r + h, y0, a], [r + h, y0, b], [r - h, y0, b]], DARK).quad([[r - h, y1, b], [r + h, y1, b], [r + h, y1, a], [r - h, y1, a]], DARK)
}
const flat = (p: Parts, x0: number, x1: number, y0: number, y1: number, out: number, [place, stuff]: Sheet, lit: number, from = -0.05) => p.print([[x0, y0, out], [x1, y0, out], [x1, y1, out], [x0, y1, out]], place, lit, 1, stuff).box([x0 - 0.04, y0 - 0.04, from], [x1 + 0.04, y1 + 0.04, out - 0.005], DARK, 'plain', 'lrtb')
/** has this house slabs of concrete over its pavement? */
const roofed = (f: Front) => f.up > 10 && f.up < 46 && (f.sort === 'narrow' || f.sort === 'middle') && !(f.flags & (JUT.board | JUT.first)) && f.walk > 1.7 && bit(f.dice * 3 + Math.round(f.turn * 9), 77) < 0.42

/** What one still sees from a hundred metres: the boards, slabs, awnings, and the signs on their arms. */
export function boards(p: Parts, f: Front) {
  const k = (i: number) => pick(f, i), half = f.wide / 2, w = half - 0.04, low = !!(f.flags & JUT.board), eave = f.eave > 2.7 ? 0 : f.eave, over = Math.max(f.over, eave), arms = over < 3.6 && f.up > 9, slab = roofed(f); p.at(f.x, f.y, f.z, f.turn)
  if (slab) p.box([-half - (f.first ? 0.1 : 0), 4.32, 0], [half + (f.last ? 0.1 : 0), 4.50, Math.min(1.75, f.walk - 0.35)], [0.52, 0.51, 0.48], 'plain', `ftb${f.first ? 'l' : ''}${f.last ? 'r' : ''}`).box([-half, 4.24, Math.min(1.75, f.walk - 0.35) - 0.10], [half, 4.32, Math.min(1.75, f.walk - 0.35)], [0.42, 0.41, 0.39], 'plain', 'kb')
  if (f.kind === KIND.hall) {
    const high = highOf(f), l = Math.min(w, 2.6); p.box([-half, high - 0.06, 0], [half, high + 0.1, 0.35], [0.30, 0.29, 0.27], 'metal', 'flrtb')
    if (f.wide > 3 && !low) { const d = Math.min(1.9, f.walk - 0.3), c = Math.min(w, 2.4); if (d > 0.7) p.box([-c, 3.02, 0.08], [c, 3.16, d], [0.32, 0.30, 0.27], 'metal', 'flrtb').quad([[-c + 0.15, 3.01, 0.2], [c - 0.15, 3.01, 0.2], [c - 0.15, 3.01, d - 0.15], [-c + 0.15, 3.01, d - 0.15]], [1, 0.90, 0.72, 1], 'lamp') }
    flat(p, -l, l, 3.5, 3.5 + l / 2, 0.12, [MORE.house(Math.floor(k(5) * 16)), 'more'], 1); return
  }
  if (f.kind === KIND.stairs) { const h = 0.46; flat(p, -h * 2 - 0.2, h * 2 + 0.2, 3.1, 3.1 + h * 1.2, 0.12, [MORE.house(Math.floor(k(5) * 16)), 'more'], 0.9) }
  if (f.kind === KIND.lorry && f.road > 7 && k(6) < 0.6 && !low) { p.at(f.x, f.y, f.z, f.turn); blade(p, half - 0.4, 0.2, 0.95, 3.2, 3.95, 0.16, [MORE.PARK, 'more'], 1) }
  if (f.kind === KIND.shop) {
    const t = f.trade, more = t > 15, how = more ? MORE.MADE[t - 16][f.name] : MADE[t][f.name], stuff: Stuff = more ? 'more' : 'sheet', q = more ? MORE.board(t, f.name) : board(t, f.name), top = low && !eave ? 0.74 : slab ? 1.12 : 0.92 + 0.42 * k(1), out = eave ? eave + 0.12 : low ? 0.09 : how === 'L' ? 0.11 + 0.06 * k(2) : how === 'G' ? 0.12 : 0.18 + 0.26 * k(2), y1 = UNDER + top, lit = f.shut ? 0.05 : how === 'P' ? 1 : how === 'L' ? 1.25 : 0.5, edge: Hue = how === 'G' ? [0.30, 0.20, 0.12] : DARK
    // a board is never pulled wider than its letters bear: what is left at the ends has the colour of its rim
    const c = Math.min(w, top * 2.5); p.print([[-c, UNDER, out], [c, UNDER, out], [c, y1, out], [-c, y1, out]], q, lit, 1, stuff)
    if (c < w) for (const e of [-1, 1]) p.print([[Math.min(e * w, e * c), UNDER, out], [Math.max(e * w, e * c), UNDER, out], [Math.max(e * w, e * c), y1, out], [Math.min(e * w, e * c), y1, out]], [q[0] + (e < 0 ? 6 : 500), q[1] + (how === 'G' ? 30 : 0), 6, how === 'G' ? 68 : 128], lit, 1, stuff)
    p.box([-w, UNDER, -0.1], [w, y1, out], edge, 'plain', 'lrtb'); if (eave && !f.shut) p.box([-w * 0.8, UNDER - 0.05, eave * 0.5 - 0.06], [w * 0.8, UNDER, eave * 0.5 + 0.06], [0.95, 0.96, 0.92, 1], 'lamp', 'flrb')
    if (!f.shut && !low && !slab && [0, 1, 4, 5, 6, 14, 15, 16, 17, 18, 20, 21, 22, 29].includes(t) && k(4) < 0.42 && f.walk > 1.6) {
      const z = CLOTH[Math.floor(k(5) * CLOTH.length)], d = Math.min(1.0 + 0.6 * k(6), f.walk - 0.4), l = -w + 0.08, r = w - 0.08, u = UNDER - 0.04, e = 2.42, tin = k(7) < 0.35, s: Stuff = tin ? 'metal' : 'canvas', hue: Hue = tin ? [0.42, 0.46, 0.44] : z, reach = Math.min(1, f.bays / 2)
      p.quad([[l, e, d], [r, e, d], [r, u, 0.05], [l, u, 0.05]], hue, s, [0, 0, reach, 1]); if (!tin) p.quad([[l, e - 0.24, d + 0.01], [r, e - 0.24, d + 0.01], [r, e, d], [l, e, d]], hue, s, [0, 0, reach, 1]); for (const x of [l, r]) p.quad([[x, e, 0.05], [x, e, d], [x, u, 0.05], [x, u, 0.05]], hue, s, [0, 0, 0.01, 1])
    }
  }
  if (!arms || f.kind === KIND.plain || f.kind === KIND.lorry) return
  // upstairs has something to say too: a second board on the wall over the first
  // where the floors above stand out over the shops, everything hangs from them
  const base = slab ? 4.75 : 4.55, a = k(7), r = half - 0.35, o_ = over ? over - 0.1 : 0; let from = 0.28
  if (f.kind === KIND.shop && f.up > 12 && k(16) < (f.sort === 'wide' ? 0.30 : 0.20)) { const h = 1.1 + 0.7 * k(17), l = Math.min(w, h); flat(p, -l, l, base + 0.1, base + 0.1 + l, o_ + 0.22, broad(k(18)), 0.9, o_ - 0.4) }
  if (f.kind === KIND.shop && a < 0.34 && f.walk > 1.4) { const i = f.trade < 16 ? SMALL[f.trade] : TRADES[f.trade].small, y = base + 0.4 * k(9); blade(p, r, o_ + 0.28, o_ + 1.14, y, y + 0.86, 0.17, little(i >= 0 && k(8) < 0.8 ? i : Math.floor(k(8) * 24)), 1); p.tube([r, y + 0.98, o_ - 0.4], [r, y + 0.98, o_ + 1.0], 0.025, DARK, 'metal', 4); from = 1.0 }
  // the long ones, one house's under the other's
  if ((f.kind === KIND.stairs ? a < 0.70 : a > 0.24 && a < 0.54) && f.up > 12) { const h = 3.8 + 2.2 * k(12), y = base + 0.7 + from + 2.2 * k(11), d = h / 6, x = r - 0.2; if (y + h < f.up) { blade(p, x, o_ + 0.42, o_ + 0.42 + d, y, y + h, 0.2, long(k(10)), 1); for (const t of [0.1, 0.9]) p.tube([x, y + h * t, o_ - 0.4], [x, y + h * t, o_ + 0.44], 0.03, DARK, 'metal', 4) } }
  // and the broad ones that reach out over the road
  if (a > 0.56 && a < (f.sort === 'narrow' ? 0.74 : 0.84) && f.up > 13) {
    const d = Math.min(3.2 + 2.0 * k(12), f.walk + f.road * 0.45 - o_), h = d / 2, y = base + 1.4 + 4.6 * k(11), x = r - 0.6, o = o_ + 0.5; if (d > 1.8 && y + h + 1.5 < f.up) {
      blade(p, x, o, o + d, y, y + h, 0.3, broad(k(10)), 1); for (const t of [-0.05, h + 0.05]) p.tube([x, y + t, o_ - 0.4], [x, y + t, o + d], 0.045, DARK, 'metal', 4); for (const e of [-1.5, 1.5]) p.tube([x, y + h, o + d * 0.8], [x + e, y + h + 1.6, o_], 0.012, DARK, 'metal', 3)
    }
  }
}

/** What one only sees from close by: the stone between the shops, goods on the pavement, lamps, papers on the wall. */
export function clutter(p: Parts, f: Front) {
  const k = (i: number) => pick(f, i + 40), half = f.wide / 2, t = f.trade, low = !!(f.flags & JUT.board), deep = f.walk > 2.1; p.at(f.x, f.y, f.z, f.turn)
  const stone: Hue = bit(f.dice, 3) < 0.5 ? [0.60, 0.56, 0.51] : [0.45, 0.45, 0.47], post = (r: number, d: number) => p.box([r - d, -0.6, -0.05], [r + d, UNDER, 0.15], stone, 'plain', 'flr'), side = k(1) < 0.5 ? 1 : -1
  if (f.kind !== KIND.hall) { post(-half, 0.17); if (f.last) post(half, 0.17) }
  // the light of the shop on the pavement
  if (f.kind === KIND.shop && !f.shut) p.quad([[-half, 0.05, 0.2], [half, 0.05, 0.2], [half, 0.05, 4.2], [-half, 0.05, 4.2]].reverse() as [V3, V3, V3, V3], f.trade % 3 ? [1, 0.88, 0.66] : [0.92, 0.98, 1], 'pool', [0, 0, 1, 1])
  if (f.kind === KIND.hall && f.walk > 2) p.quad([[-half, 0.05, 0.2], [half, 0.05, 0.2], [half, 0.05, 5.2], [-half, 0.05, 5.2]].reverse() as [V3, V3, V3, V3], [1, 0.90, 0.72], 'pool', [0, 0, 1, 1])
  if (roofed(f)) { p.box([-0.62, 4.20, 0.9], [0.62, 4.24, 1.0], [0.92, 0.98, 1, 1], 'lamp', 'flrb'); if (k(2) < 0.5) p.tube([half - 0.4, 4.32, 0.12], [half - 0.4, -0.2, 0.12], 0.05, [0.45, 0.43, 0.38], 'plain', 5) }
  const paper = (r: number, y: number, s: number, place: Place, stuff: Stuff = 'sheet', out = 0.165, lit = 0) => p.print([[r - s, y, out], [r + s, y, out], [r + s, y + s * 2, out], [r - s, y + s * 2, out]], place, lit, 1, stuff)
  const pile = (r: number, from: number, list: Hue[], many: number, d = 0.12) => { let y = from; for (let i = 0; i < many; i++) { const a = 0.19 + 0.10 * k(50 + i), h = 0.20 + 0.16 * k(54 + i), o = (k(58 + i) - 0.5) * 0.12; p.box([r - a + o, y, d], [r + a + o, y + h, d + a * 1.7], of(list, k(62 + i)), 'plain', 'flrt'); y += h } }
  if (f.kind === KIND.stairs) {
    paper(-half + 0.55, 2.15, 0.2, MORE.number(Math.floor(k(3) * 16)), 'more', 0.09); if (k(4) < 0.7) { const r = half - 0.62; p.box([r - 0.42, 0.95, 0.05], [r + 0.42, 1.79, 0.20], [0.45, 0.47, 0.48], 'metal', 'flrtb'); paper(r, 0.95, 0.42, MORE.LETTERS, 'more', 0.205) }
    if (k(5) < 0.6) paper(-half + 0.62, 0.9 + 0.5 * k(6), 0.24, bills(Math.floor(k(7) * 3)), 'sheet', 0.09); p.box([-0.3, 2.72, 0.05], [0.3, 2.80, 0.22], [0.92, 1, 0.94, 1], 'lamp', 'flrtb'); return
  }
  if (f.kind === KIND.plain || f.kind === KIND.lorry) {
    if (k(3) < 0.55) paper(half - 0.52, 1.3, 0.24, f.kind === KIND.plain && k(4) < 0.5 ? MORE.DANGER : MORE.KEEP, 'more', 0.09); if (k(5) < 0.6) paper(-half + 0.5, 1.0 + 0.5 * k(6), 0.26, bills(Math.floor(k(7) * 3)), 'sheet', 0.09)
    if (k(8) < 0.7) for (let i = 0; i < 2 + Math.floor(k(9) * 3); i++) p.tube([half - 0.2 - i * 0.13, -0.1, 0.14], [half - 0.2 - i * 0.13, 4.6, 0.14], 0.03 + 0.02 * k(10 + i), i % 2 ? [0.58, 0.56, 0.50] : [0.42, 0.44, 0.44], 'plain', 5); if (deep && k(12) < 0.45) pile(-half * 0.4, 0, CARD, 2 + Math.floor(k(13) * 2)); return
  }
  if (f.kind === KIND.hall) { if (deep) for (const e of [-1, 1]) { const r = e * Math.min(half - 0.5, 2.2); p.box([r - 0.26, 0, 0.35], [r + 0.26, 0.52, 0.87], [0.22, 0.21, 0.20], 'plain', 'flrt'); for (let i = 0; i < 5; i++) { const a = i * 1.256 + k(3), x = Math.cos(a), z = Math.sin(a); p.quad([[r, 0.5, 0.61], [r + x * 0.10 - z * 0.10, 0.9, 0.61 + z * 0.10 + x * 0.10], [r + x * 0.42, 1.35 + 0.2 * k(4 + i), 0.61 + z * 0.42], [r + x * 0.10 + z * 0.10, 0.9, 0.61 + z * 0.10 - x * 0.10]], [0.16, 0.36, 0.17]) } } return }
  if (k(20) < 0.3) paper(-half, 1.0 + 0.6 * k(22), 0.16, bills(Math.floor(k(21) * 3)))
  if (f.shut) { if (k(23) < 0.5) paper(side * 0.5, 1.0, 0.22, k(24) < 0.6 ? MORE.KEEP : bills(1), k(24) < 0.6 ? 'more' : 'sheet', 0.085); if (deep && k(25) < 0.5) pile(side * (half - 0.7), 0, CARD, 1 + Math.floor(k(26) * 3)); return }
  // gilt boards have their lamps on bent arms
  if ((t > 15 ? MORE.MADE[t - 16][f.name] : MADE[t][f.name]) === 'G' && !low && !roofed(f)) for (let i = 0; i < f.bays * 2; i++) { const r = -half + ((i + 0.5) / (f.bays * 2)) * f.wide, y = UNDER + 1.36; p.tube([r, y, 0.1], [r, y + 0.2, 0.5], 0.014, DARK, 'metal', 4).box([r - 0.13, y + 0.13, 0.42], [r + 0.13, y + 0.19, 0.58], [1, 0.85, 0.62, 1], 'lamp') }
  if ([4, 16, 17, 22].includes(t) && k(27) < 0.75) paper(side * (half - 0.42), 1.15, 0.27, MORE.menu(Math.floor(k(28) * 4)), 'more', 0.10, 0.7)
  if (!deep) return
  const c = side * (f.bays > 1 ? half * 0.45 : 0.62), trays = (kind: number, rows: number) => {
    p.box([c - 0.92, 0, 0.12], [c + 0.92, 0.34, 0.94], [0.30, 0.27, 0.23], 'plain', 'flr').box([c - 0.92, 0.34, 0.12], [c + 0.92, 0.66, 0.52], [0.33, 0.29, 0.24], 'plain', 'flr')
    for (let row = 0; row < rows; row++) for (let i = 0; i < 3; i++) { const l = c - 0.9 + i * 0.61, y = row ? 0.68 : 0.36, d = row ? 0.12 : 0.52, g = (kind + ((i + row * 2 + Math.floor(k(24) * 4)) % 3 === 0 ? 1 : 0)) % 4; p.box([l, y - 0.02, d], [l + 0.57, y + 0.10, d + 0.42], [0.62, 0.50, 0.36], 'plain', 'flr').print([[l + 0.02, y + 0.09, d + 0.41], [l + 0.55, y + 0.09, d + 0.41], [l + 0.55, y + 0.20, d], [l + 0.02, y + 0.20, d]], goods(g), 0) }
  }, q = k(29)
  if ((t === 20 || t === 14 || t === 15 || t === 0 || t === 1 || t === 5) && q < (t === 20 ? 1 : 0.6)) { trays(t === 14 ? 2 : t === 15 || t === 0 ? 1 : 0, 2); if (t === 20) for (const r of [-0.6, 0, 0.6]) p.tube([c + r, 3.0, 0.75], [c + r, 2.28, 0.75], 0.008, DARK, 'plain', 3).quad([[c + r - 0.17, 2.12, 0.92], [c + r + 0.17, 2.12, 0.92], [c + r + 0.06, 2.28, 0.75], [c + r - 0.06, 2.28, 0.75]], [0.85, 0.12, 0.10, 1], 'canvas').box([c + r - 0.05, 2.08, 0.70], [c + r + 0.05, 2.14, 0.80], [1, 0.88, 0.62, 1], 'lamp') }
  else if (t === 18) { // tools: brooms and ladders against the wall, buckets one in the other, coils of hose
    for (let i = 0; i < 4; i++) p.tube([c - 0.8 + i * 0.12, 0.02, 0.5 - i * 0.04], [c - 0.9 + i * 0.14, 1.65 + 0.3 * k(30 + i), 0.10], 0.016, of(PLASTIC, k(34 + i)), 'plain', 4); for (const r of [0.05, 0.5]) p.tube([c + r, 0, 0.62], [c + r, 2.3, 0.14], 0.03, [0.70, 0.71, 0.72], 'metal', 4); for (let i = 1; i < 8; i++) p.tube([c + 0.05, i * 0.29, 0.62 - i * 0.06], [c + 0.5, i * 0.29, 0.62 - i * 0.06], 0.016, [0.70, 0.71, 0.72], 'metal', 4)
    for (let i = 0; i < 3; i++) p.tube([c + 0.86, i * 0.12, 0.42], [c + 0.86, 0.26 + i * 0.12, 0.42], 0.15 + 0.01 * i, of(PLASTIC, k(38)), 'plain', 9); for (let i = 0; i < 5; i++) p.tube([c - 0.5 + i * 0.26, 2.98, 0.26], [c - 0.5 + i * 0.26, 2.3 + 0.3 * k(39 + i), 0.26], 0.05, of(PLASTIC, k(44 + i)), 'plain', 5)
  } else if (t === 21) for (let i = 0; i < 4; i++) { const r = c - 0.72 + i * 0.46, m = 3 + Math.floor(k(30 + i) * 6); for (let j = 0; j < m; j++) p.tube([r, 0.30 + j * 0.085, 0.42], [r, 0.36 + j * 0.085, 0.42], 0.19 - 0.02 * (i % 2), i % 3 === 2 ? [0.80, 0.80, 0.76] : [0.66, 0.67, 0.68], 'metal', 9); p.box([r - 0.21, 0, 0.2], [r + 0.21, 0.3, 0.64], of(PLASTIC, k(36 + i)), 'plain', 'flrt') }
  else if ([4, 16, 17].includes(t) && q < 0.5 && f.walk > 3) { // a folding table and stools
    const z = 1.2; p.tube([c, 0.72, z], [c, 0.75, z], 0.42, [0.78, 0.76, 0.70], 'plain', 12).tube([c, 0, z], [c, 0.72, z], 0.03, STEEL, 'metal', 5); p.quad([[c - 0.30, 0.755, z + 0.30], [c + 0.30, 0.755, z + 0.30], [c + 0.30, 0.755, z - 0.30], [c - 0.30, 0.755, z - 0.30]], [0.78, 0.76, 0.70]); for (const [a, b] of [[-0.7, 0.1], [0.68, 0.2], [0.1, -0.65]]) p.tube([c + a, 0, z + b], [c + a, 0.45, z + b], 0.15, of(PLASTIC, k(31)), 'plain', 8).quad([[c + a - 0.12, 0.452, z + b + 0.12], [c + a + 0.12, 0.452, z + b + 0.12], [c + a + 0.12, 0.452, z + b - 0.12], [c + a - 0.12, 0.452, z + b - 0.12]], of(PLASTIC, k(31)))
  } else if ([1, 6].includes(t)) p.box([c - 0.86, 0, 0.14], [c + 0.86, 0.45, 0.64], [0.26, 0.24, 0.22], 'plain', 'flrt').print([[c - 0.84, 0.46, 0.62], [c + 0.84, 0.46, 0.62], [c + 0.84, 1.32, 0.18], [c - 0.84, 1.32, 0.18]], PAPERS, 0.12)
  else if (t === 19) { p.tube([c - 0.8, 1.7, 0.6], [c + 0.8, 1.7, 0.6], 0.018, STEEL, 'metal', 4); for (const e of [-0.8, 0.8]) p.tube([c + e, 0, 0.6], [c + e, 1.7, 0.6], 0.018, STEEL, 'metal', 4); for (let i = 0; i < 9; i++) { const r = c - 0.72 + i * 0.18, h = 0.7 + 0.35 * k(30 + i); p.quad([[r, 1.66 - h, 0.36], [r + 0.02, 1.66 - h, 0.84], [r + 0.02, 1.64, 0.80], [r, 1.64, 0.40]], of(SHIRT, k(32 + i))) } }
  else if (t === 29) for (let i = 0; i < 6; i++) { const r = -half + 0.5 + (i * (f.wide - 1)) / 5, y = 2.72 - 0.25 * (i % 2); p.tube([r, 3.0, 0.42], [r, y + 0.15, 0.42], 0.006, DARK, 'plain', 3).tube([r, y - 0.16, 0.42], [r, y + 0.16, 0.42], 0.15, [0.85, 0.12, 0.08, 1], 'lamp', 8) }
  else if (t === 27 && q < 0.9) { for (let i = 0; i < 4 * f.bays; i++) for (const y of [1.0, 1.62]) { const r = -half + 0.5 + i * ((f.wide - 1) / (4 * f.bays - 0.99)); if (bit(i, Math.round(y * 9)) < 0.8) p.box([r - 0.15, y, 0.085], [r + 0.15, y + 0.42, 0.095], [0.95, 0.95, 0.92, 0], 'plain', 'f').box([r - 0.13, y + 0.2, 0.096], [r + 0.13, y + 0.4, 0.098], of([[0.5, 0.62, 0.70], [0.62, 0.55, 0.45], [0.42, 0.52, 0.42]] as Hue[], bit(i, 5 + Math.round(y * 9))), 'plain', 'f') } }
  else if ([8, 10, 11, 12, 23, 25, 28, 31].includes(t) && q < 0.6) { const i = q < 0.3 ? 0 : 1, z = 1.0; for (const e of [1, -1]) { const a: V3[] = [[c - 0.28, 0.03, z + 0.26 * e], [c + 0.28, 0.03, z + 0.26 * e], [c + 0.28, 1.12, z + 0.03 * e], [c - 0.28, 1.12, z + 0.03 * e]]; p.print((e > 0 ? a : [a[1], a[0], a[3], a[2]]) as [V3, V3, V3, V3], POSTER[i], 0.05); const b = a.map(([x, y, u]) => [x, y, u - 0.025 * e] as V3); p.quad((e > 0 ? [b[1], b[0], b[3], b[2]] : b) as [V3, V3, V3, V3], [0.20, 0.16, 0.12]) } }
  if (f.sort === 'narrow' ? k(25) < 0.42 : f.sort === 'middle' && k(25) < 0.24) pile(-side * (half - 0.5), 0, k(26) < 0.6 ? CARD : PLASTIC, 1 + Math.floor(k(27) * 3), 0.16)
  if ([4, 16, 17].includes(t) && f.sort === 'narrow' && k(33) < 0.4) for (let i = 0; i < 2; i++) { const r = -side * (half - 0.35) - side * i * 0.36; p.tube([r, 0, 0.42], [r, 1.05, 0.42], 0.155, [0.55, 0.56, 0.55], 'metal', 8).tube([r, 1.05, 0.42], [r, 1.2, 0.42], 0.05, IRON, 'metal', 5) }
}

/** What hangs about a window. `old` is how much of it the house has: none for the glass towers, all of it for the old tenements. */
export function sill(p: Parts, w: Pane, old: number) {
  const a = Math.round(w.x * 8) + w.j * 31, b = Math.round(w.z * 8) + w.i * 7, k = (i: number) => bit(a + i * 13, b + i * 29), house = (i: number) => bit(w.dice * 7 + i, i + 90), half = (0.29 + 0.08 * wideOf(w.dice)) * w.w, lo = 0.27 * w.h, hi = 0.77 * w.h, stone: Hue = house(1) < 0.5 ? [0.60, 0.58, 0.54] : house(1) < 0.8 ? [0.50, 0.44, 0.40] : [0.44, 0.47, 0.47]
  p.at(w.x, w.y, w.z, w.turn)
  // a sill, a lintel, and a frame round the glass that is painted on the wall behind
  p.box([-half - 0.09, lo - 0.10, 0], [half + 0.09, lo - 0.01, 0.17], stone, 'plain', 'flrtb'); if (house(2) < 0.7) p.box([-half - 0.09, hi + 0.01, 0], [half + 0.09, hi + 0.09, house(2) < 0.3 ? 0.34 : 0.12], stone, 'plain', 'flrtb')
  const bar: Hue = house(3) < 0.55 ? [0.62, 0.63, 0.63] : house(3) < 0.8 ? [0.20, 0.20, 0.21] : [0.42, 0.34, 0.26]; for (const x of [-half, half, 0]) p.box([x - 0.028, lo, 0.01], [x + 0.028, hi, 0.075], bar, 'metal', 'flr')
  p.box([-half, lo + (hi - lo) * 0.68, 0.01], [half, lo + (hi - lo) * 0.68 + 0.045, 0.07], bar, 'metal', 'ftb')
  if (k(1) > old) return
  const c = k(2), one = 0.36 + 0.06 * k(3)
  if (c < 0.46) { // a cooler, its drip, its two irons
    const r = (k(4) - 0.5) * (half * 2 - one * 2) * 0.9, y = lo - 0.60, d = 0.40 + 0.08 * k(5), hue: Hue = k(6) < 0.7 ? [0.76, 0.75, 0.70] : [0.62, 0.62, 0.60]
    p.quad([[r - one, y, d], [r + one, y, d], [r + one, y + 0.48, d], [r - one, y + 0.48, d]], hue, 'cooler').box([r - one, y, 0], [r + one, y + 0.48, d], hue, 'plain', 'lrtb'); for (const e of [-0.7, 0.7]) p.box([r + e * one - 0.02, y - 0.05, 0], [r + e * one + 0.02, y, d + 0.04], [0.35, 0.30, 0.26], 'plain', 'fb'); p.tube([r + one + 0.05, y + 0.1, 0.05], [r + one + 0.05, y - 0.8 - k(7) * 1.4, 0.05], 0.018, [0.70, 0.69, 0.66], 'plain', 4)
  } else if (c < 0.64 && old > 0.4) { // a cage of bars, with a tin roof and what people keep in it
    const d = 0.55 + 0.2 * k(5), l = -half - 0.08, r = half + 0.08, y = lo - 0.12, t = hi + 0.16, hue: Hue = k(6) < 0.6 ? [0.46, 0.47, 0.46] : [0.34, 0.26, 0.20]
    p.quad([[l, y, d], [r, y, d], [r, t, d], [l, t, d]], hue, 'bars').quad([[l, y, 0], [l, y, d], [l, t, d], [l, t, 0]], hue, 'bars', [0, 0, 0.4, 1]).quad([[r, y, d], [r, y, 0], [r, t, 0], [r, t, d]], hue, 'bars', [0, 0, 0.4, 1]).box([l, y - 0.05, 0], [r, y, d], hue, 'plain', 'fltrb').quad([[l - 0.05, t, d + 0.12], [r + 0.05, t, d + 0.12], [r + 0.05, t + 0.16, 0], [l - 0.05, t + 0.16, 0]], [0.45, 0.50, 0.47], 'metal'); for (const m of [y + 0.02, (y + t) / 2]) p.tube([l, m, d], [r, m, d], 0.014, hue, 'metal', 4)
    for (let i = 0; i < 2; i++) if (k(8 + i) < 0.6) { const x = l + 0.25 + (r - l - 0.5) * k(10 + i); p.box([x - 0.13, y, 0.16], [x + 0.13, y + 0.16 + 0.12 * k(12 + i), 0.40], of([...PLASTIC, [0.42, 0.27, 0.19]] as Hue[], k(14 + i)), 'plain', 'flrt'); if (k(16 + i) < 0.5) p.quad([[x - 0.18, y + 0.2, 0.30], [x + 0.18, y + 0.2, 0.26], [x + 0.14, y + 0.62, 0.30], [x - 0.16, y + 0.58, 0.24]], [0.20, 0.42, 0.18]) }
  } else if (c < 0.80 && old > 0.4) { // washing on poles
    const m = 2 + Math.floor(k(5) * 2); for (let i = 0; i < m; i++) { const x = -half + 0.15 + (i + 0.5) * ((half * 2 - 0.3) / m), y = lo + 0.12 + 0.1 * i, l = 1.3 + 0.5 * k(6 + i); p.tube([x, y, 0], [x, y + 0.12, l], 0.014, [0.62, 0.56, 0.40], 'plain', 3); for (let j = 0; j < 3; j++) { if (k(20 + i * 4 + j) < 0.25) continue; const z = 0.28 + j * 0.42, h = 0.45 + 0.4 * k(24 + i * 4 + j), hue = of(SHIRT, k(30 + i * 4 + j)), v = y + 0.12 * (z / l) - 0.02; p.quad([[x, v - h, z], [x + 0.03, v - h, z + 0.34], [x, v, z + 0.36], [x, v, z - 0.02]], hue) } }
  } else if (c < 0.92) { const y = hi + 0.05, d = 0.7, hue = of([[0.20, 0.38, 0.32, 0], [0.50, 0.52, 0.50, 0], [0.56, 0.24, 0.18, 0]] as Hue[], k(6)); p.quad([[-half - 0.1, y - 0.28, d], [half + 0.1, y - 0.28, d], [half + 0.1, y + 0.08, 0], [-half - 0.1, y + 0.08, 0]], hue, 'metal') }
}
/** how wide the windows of a house are, 0 to 1: the number `H.y` in the walls' shader */
export const wideOf = (dice: number) => { const v = dice * 0.7549 + 0.11; return v - Math.floor(v) }

/** The pipes of a house, at one end of its wall, from the first floor to where nobody looks. */
export function pipes(p: Parts, x: number, y: number, z: number, turn: number, dice: number, up: number) {
  const hue: Hue = bit(dice, 7) < 0.6 ? [0.62, 0.60, 0.55] : [0.42, 0.36, 0.31]; p.at(x, y, z, turn).tube([0, 0, 0.1], [0, up, 0.1], 0.06, hue, 'plain', 5); if (bit(dice, 11) < 0.7) p.tube([0.2, 1.5, 0.08], [0.2, up, 0.08], 0.036, hue, 'plain', 4); if (bit(dice, 13) < 0.4) p.tube([0.36, 0, 0.08], [0.36, up, 0.08], 0.045, [0.50, 0.51, 0.52], 'metal', 4)
}
