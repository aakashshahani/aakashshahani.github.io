import { bit, type Hue, type Parts, type V3 } from './parts.ts'
import { ad, ADS, bills, board, goods, MADE, PAPERS, POSTER, round, SMALL, TALL, tall, WIDE, wide } from './sheet.ts'
import { shop } from './shop.ts'

/** What sticks out of the houses: the boards over the shops, awnings, ledges, signs on arms, what is for sale on the pavement, and
 * further up the coolers and the pipes. Where a wall really is was found out beforehand (station/city/fronts.mjs). */

/** x, z of its middle, which way it looks, how high the ground is there, which house, and its number along the wall */
export type Bay = [number, number, number, number, number, number]
/** x, z, way, floor and house of a place under a window */
export type Spot = [number, number, number, number, number]
export interface Town { tall(x: number, z: number): number; level(x: number, z: number): number; paved(x: number, z: number): boolean; free(x: number, z: number): boolean }
export interface Glow { x: number; z: number; nx: number; nz: number; hue: V3; wide: number }
/** where somebody would keep shop at the door, looking out */
export interface Door { x: number; z: number; turn: number; trade: number }

export const BAY = 3.6, UNDER = 3.06
const DARK: Hue = [0.17, 0.17, 0.18], STEEL: Hue = [0.55, 0.56, 0.57], CARD: Hue[] = [[0.66, 0.53, 0.38], [0.60, 0.47, 0.33], [0.90, 0.92, 0.91], [0.70, 0.58, 0.44]]
const CLOTH: Hue[] = [[0.10, 0.36, 0.26, 1], [0.66, 0.13, 0.12, 1], [0.13, 0.25, 0.47, 1], [0.80, 0.60, 0.15, 0], [0.48, 0.12, 0.14, 0], [0.12, 0.33, 0.30, 0]]
/** the walls that curve or keep their own stone; no shop is painted there */
const kept = (x: number, z: number) => x > -186 && x < -106 && z > -96 && z < -28

/** a flat sign that stands out from the wall, seen from both sides: from `a` to `b` metres out, `y0` to `y1` up, at `r` along the wall */
function blade(p: Parts, r: number, a: number, b: number, y0: number, y1: number, thick: number, place: ReturnType<typeof wide>, edge: Hue, lit: number) {
  const h = thick / 2
  p.print([[r + h, y0, b], [r + h, y0, a], [r + h, y1, a], [r + h, y1, b]], place, lit).print([[r - h, y0, a], [r - h, y0, b], [r - h, y1, b], [r - h, y1, a]], place, lit)
  p.quad([[r - h, y0, b], [r + h, y0, b], [r + h, y1, b], [r - h, y1, b]], edge).quad([[r - h, y0, a], [r + h, y0, a], [r + h, y0, b], [r - h, y0, b]], edge).quad([[r - h, y1, b], [r + h, y1, b], [r + h, y1, a], [r - h, y1, a]], edge)
}

export function fronts(at: (x: number, z: number) => Parts, bays: Bay[], town: Town) {
  const key = (b: Bay, k = b[5]) => `${b[4]} ${b[2]} ${k}`, by = new Map(bays.map((b) => [key(b), b])), glows: Glow[] = [], solid: [number, number, number][] = [], doors: Door[] = [], big: { x: number; z: number; y0: number; y1: number }[] = []
  for (const b of bays) {
    const [x, z, turn, g, dice, k] = b; if (kept(x, z)) continue
    const s = shop(k, dice, x, z), sn = Math.sin(turn), cs = Math.cos(turn), rnd = (i: number) => bit(k * 7 + i, dice * 31 + 5), next = by.get(key(b, k + 1)), before = by.get(key(b, k - 1)); if (k < -500) continue
    const whole = s.pair && (s.id === k ? !!next && Math.abs(next[3] - g) < 0.35 : !!before && Math.abs(before[3] - g) < 0.35), p = at(x, z).at(x, g, z, turn)
    // is there room: nothing juts out of the wall already, and a wall goes on above
    const over = town.tall(x + sn * 1.2, z + cs * 1.2) - g, up = town.tall(x - sn * 1.6, z - cs * 1.6) - g, bare = over < 3.6, deep = [1.2, 2, 2.8, 3.6].every((d) => !town.paved(x + sn * d, z + cs * d))
    if (!s.shut) glows.push({ x, z, nx: sn, nz: cs, hue: [1, 0.86, 0.66], wide: BAY })
    if (!whole || s.id === k) {
      const id = whole ? k : k + (s.pair ? 0.5 : 0), pick = (i: number) => bit(Math.round(id * 2) * 3 + i, dice * 17 + 9); let v = (Math.floor(bit(dice, s.trade + 60) * 8) + Math.floor(id) * 3) & 7; // never the same name twice side by side
      if (s.dear) for (let i = 0; i < 7 && MADE[s.trade][v] === 'P'; i++) v = (v + 1) & 7
      const how = MADE[s.trade][v], h = how === 'L' ? 0.98 : 0.94 + 0.34 * pick(1), out = how === 'L' ? 0.10 + 0.06 * pick(2) : how === 'G' ? 0.10 : 0.16 + 0.22 * pick(2), mid = whole ? BAY / 2 : 0, half = whole ? BAY - 0.05 : BAY / 2 - 0.05, y0 = UNDER, y1 = UNDER + h, q = board(s.trade, v), lit = s.shut ? 0.05 : how === 'P' ? 1 : how === 'L' ? 1.25 : 0.5
      const edge: Hue = how === 'G' ? [0.30, 0.20, 0.12] : DARK, w = whole ? Math.min(half, h * 2.35) : half
      p.print([[mid - w, y0, out], [mid + w, y0, out], [mid + w, y1, out], [mid - w, y1, out]], q, lit)
      if (w < half) for (const e of [-1, 1]) { const a = Math.min(e * w, e * half) + mid, c = Math.max(e * w, e * half) + mid; p.print([[a, y0, out], [c, y0, out], [c, y1, out], [a, y1, out]], [q[0] + (e < 0 ? 6 : 500), q[1] + (how === 'G' ? 30 : 0), 6, how === 'G' ? 68 : 128], lit) }
      p.box([mid - half, y0, -0.1], [mid + half, y1, out], edge, 'plain', 'lrtb')
      if (how === 'G' && !s.shut) for (let i = 0; i < (whole ? 4 : 2); i++) { const r = mid - half + ((i + 0.5) / (whole ? 4 : 2)) * half * 2; p.tube([r, y1 + 0.02, out - 0.04], [r, y1 + 0.24, out + 0.32], 0.014, DARK, 'metal', 4).box([r - 0.13, y1 + 0.17, out + 0.24], [r + 0.13, y1 + 0.23, out + 0.40], [1, 0.85, 0.62, 1], 'lamp') }
      // an awning over what is eaten or drunk or wilts
      if (!s.dear && !s.shut && bare && deep && [0, 1, 4, 5, 6, 14, 15].includes(s.trade) && pick(4) < 0.5) {
        const c = CLOTH[Math.floor(pick(5) * CLOTH.length)], d = 1.05 + 0.45 * pick(6), l = mid - half + 0.1, r = mid + half - 0.1, t = y0 - 0.04, e = 2.42
        p.quad([[l, e, d], [r, e, d], [r, t, 0.05], [l, t, 0.05]], c, 'canvas', [0, 0, whole ? 1 : 0.5, 1]).quad([[l, e - 0.24, d + 0.01], [r, e - 0.24, d + 0.01], [r, e, d], [l, e, d]], c, 'canvas', [0, 0, whole ? 1 : 0.5, 1])
        for (const r_ of [l, r]) p.quad([[r_, e, 0.05], [r_, e, d], [r_, t, 0.05], [r_, t, 0.05]], c, 'canvas', [0, 0, 0.01, 1]).tube([r_, e, d], [r_, e - 0.1, 0.05], 0.018, STEEL, 'metal', 4)
      }
      // an advertisement as high as two or three floors, where the wall is blank
      if (dice === 150 && up > 9.5 && (Math.floor(id) & 1) === 0) p.print([[-1.16, 4.36, 0.24], [1.16, 4.36, 0.24], [1.16, 9.0, 0.24], [-1.16, 9.0, 0.24]], ad((((Math.floor(id / 2) * 3) % ADS) + ADS) % ADS), 0.75).box([-1.24, 4.28, 0], [1.24, 9.08, 0.23], DARK, 'plain', 'flrtb')
      if (dice === 234 && up > 15 && Math.floor(id) % 3 === 0) {
        const w_ = 2.3 + 0.7 * pick(13), h_ = w_ * 4, y = 6.9 + 1.5 * pick(14), i = (((Math.floor(id / 3) * 5 + 2) % ADS) + ADS) % ADS; p.print([[-w_, y, 0.34], [w_, y, 0.34], [w_, y + h_, 0.34], [-w_, y + h_, 0.34]], ad(i), 0.8).box([-w_ - 0.1, y - 0.1, 0], [w_ + 0.1, y + h_ + 0.1, 0.33], DARK, 'plain', 'flrtb'); big.push({ x, z, y0: g + y, y1: g + y + h_ })
      }
      // signs on arms, where the wall goes up far enough to hold them
      if (bare && up > 9) {
        const q_ = pick(7), r = mid + half - 0.35
        if (q_ < 0.30) { const i = SMALL[s.trade] >= 0 && pick(8) < 0.8 ? SMALL[s.trade] : Math.floor(pick(8) * 8), y = 4.34 + 0.4 * pick(9); blade(p, r, 0.28, 1.14, y, y + 0.86, 0.17, round(i), DARK, 1); p.tube([r, y + 0.98, -0.05], [r, y + 0.98, 1.0], 0.025, DARK, 'metal', 4) }
        if (q_ > 0.24 && q_ < 0.52 && up > 12) { const i = Math.floor(pick(10) * TALL), y = 5.3 + 1.6 * pick(11), h_ = 4.2 + 1.2 * pick(12), w_ = h_ / 6; blade(p, r - 0.2, 0.42, 0.42 + w_, y, y + h_, 0.2, tall(i), DARK, 1); for (const t of [0.1, 0.9]) p.tube([r - 0.2, y + h_ * t, -0.05], [r - 0.2, y + h_ * t, 0.44], 0.03, DARK, 'metal', 4) }
        if (q_ > 0.60 && q_ < 0.80 && up > 13) {
          const i = Math.floor(pick(10) * WIDE), y = 6.4 + 4.4 * pick(11), w_ = 3.2 + 1.3 * pick(12), h_ = w_ / 2, a = 0.55; blade(p, r - 0.6, a, a + w_, y, y + h_, 0.3, wide(i), DARK, 1)
          for (const t of [-0.05, h_ + 0.05]) p.tube([r - 0.6, y + t, -0.05], [r - 0.6, y + t, a + w_], 0.045, DARK, 'metal', 4); for (const e of [-1.5, 1.5]) p.tube([r - 0.6, y + h_, a + w_ * 0.8], [r - 0.6 + e, y + h_ + 1.6, 0], 0.012, DARK, 'metal', 3); p.tube([r - 0.6, y + h_, a + w_ * 0.85], [r - 0.6, y + h_ + 2.0, 0], 0.012, DARK, 'metal', 3)
        }
      }
    }
    // over the arcade of the old hotel big panes in stone, a bay each
    if (dice === 137 && up > 9 && Math.abs(Math.cos(turn)) < 0.3) { const q = Math.floor(rnd(40) * 8), u = Math.floor(rnd(41) * 8); p.box([-1.8, 4.2, -0.1], [1.8, 7.9, 0.16], [0.74, 0.69, 0.60], 'plain', 'flrtb').quad([[-1.45, 4.6, 0.165], [1.45, 4.6, 0.165], [1.45, 7.5, 0.165], [-1.45, 7.5, 0.165]], [0.30, 0.27, 0.22], 'pane', [q / 8, u / 8, (q + 1) / 8 - 0.0005, (u + 1) / 8 - 0.0005]); big.push({ x, z, y0: g + 4.2, y1: g + 7.9 }) }
    // the stone between two shops stands out a little, with what people stick on it
    const stone: Hue = bit(dice, 3) < 0.5 ? [0.60, 0.56, 0.51] : [0.45, 0.45, 0.47], post = (r: number, w: number) => { p.box([r - w, -0.5, -0.05], [r + w, UNDER, 0.075], stone, 'plain', 'flr') }
    if (!(whole && s.id !== k)) post(-BAY / 2, 0.21); if (!next) post(BAY / 2, 0.21)
    if (!s.dear && rnd(20) < 0.22) { const i = Math.floor(rnd(21) * 3), y = 0.9 + 0.7 * rnd(22); p.print([[-1.98, y, 0.08], [-1.62, y, 0.08], [-1.62, y + 0.42, 0.08], [-1.98, y + 0.42, 0.08]], bills(i), 0) }
    const side = s.right ? -1 : 1 // away from the door
    if (!s.shut) { const r = -side * 0.92; doors.push({ x: x + r * cs + sn * 0.75, z: z - r * sn + cs * 0.75, turn, trade: s.trade }) }
    if (!deep) continue
    const q = rnd(23), c = side * 0.62, stand = (w: number, d: number) => { for (let r = -w; r <= w; r += 0.5) solid.push([x + (c + r) * cs + sn * d, z - (c + r) * sn + cs * d, 0.35]) }
    if (!s.shut && !s.dear && [0, 1, 5, 14, 15].includes(s.trade) && q < 0.75) {
      // trays on two steps, tilted to whoever comes by
      const kind = s.trade === 14 ? 2 : s.trade === 15 || s.trade === 0 ? 1 : 0; stand(0.8, 0.5); p.box([c - 0.92, 0, 0.1], [c + 0.92, 0.34, 0.92], [0.30, 0.27, 0.23], 'plain', 'flr').box([c - 0.92, 0.34, 0.1], [c + 0.92, 0.66, 0.5], [0.33, 0.29, 0.24], 'plain', 'flr')
      for (let row = 0; row < 2; row++) for (let i = 0; i < 3; i++) { const l = c - 0.9 + i * 0.61, y = row ? 0.68 : 0.36, d0 = row ? 0.10 : 0.50, t = (kind + ((i + row * 2 + Math.floor(rnd(24) * 4)) % 3 === 0 ? 1 : 0)) % 4; p.box([l, y - 0.02, d0], [l + 0.57, y + 0.10, d0 + 0.42], [0.62, 0.50, 0.36], 'plain', 'flr').print([[l + 0.02, y + 0.09, d0 + 0.41], [l + 0.55, y + 0.09, d0 + 0.41], [l + 0.55, y + 0.20, d0], [l + 0.02, y + 0.20, d0]], goods(t), 0) }
    } else if (!s.shut && [1, 6].includes(s.trade)) { stand(0.7, 0.4); p.box([c - 0.86, 0, 0.12], [c + 0.86, 0.45, 0.62], [0.26, 0.24, 0.22], 'plain', 'flrt').print([[c - 0.84, 0.46, 0.60], [c + 0.84, 0.46, 0.60], [c + 0.84, 1.32, 0.16], [c - 0.84, 1.32, 0.16]], PAPERS, 0.12).box([c - 0.86, 0.45, 0.10], [c + 0.86, 1.34, 0.15], [0.26, 0.24, 0.22], 'plain', 'lrt') }
    else if (!s.shut && [4, 8, 10, 11].includes(s.trade) && q < 0.6) { solid.push([x + c * cs + sn * 1.0, z - c * sn + cs * 1.0, 0.35]); const i = q < 0.3 ? 0 : 1; for (const e of [1, -1]) { const a: V3[] = [[c - 0.28, 0.03, 1.0 + 0.26 * e], [c + 0.28, 0.03, 1.0 + 0.26 * e], [c + 0.28, 1.12, 1.0 + 0.03 * e], [c - 0.28, 1.12, 1.0 + 0.03 * e]]; p.print((e > 0 ? a : [a[1], a[0], a[3], a[2]]) as [V3, V3, V3, V3], POSTER[i], 0.05); const w: Hue = [0.62, 0.60, 0.56], b = a.map(([px, py, pz]) => [px, py, pz - 0.025 * e] as V3); p.quad((e > 0 ? [b[1], b[0], b[3], b[2]] : b) as [V3, V3, V3, V3], [0.20, 0.16, 0.12]); for (const [m, n] of [[0, 3], [2, 1]]) { const l: V3[] = [b[m], a[m], a[n], b[n]]; p.quad((e > 0 ? l : [l[1], l[0], l[3], l[2]]) as [V3, V3, V3, V3], w) } } }
    // boxes that came this morning or go tonight
    if (rnd(25) < (s.shut ? 0.55 : s.dear ? 0.04 : 0.24)) { let y = 0; const r = side * 1.62; for (let i = 0; i < 1 + Math.floor(rnd(26) * 3); i++) { const w = 0.20 + 0.10 * rnd(27 + i), h = 0.24 + 0.16 * rnd(30 + i), o = (rnd(33 + i) - 0.5) * 0.12; p.box([r - w + o, y, 0.10], [r + w + o, y + h, 0.10 + w * 1.7], CARD[Math.floor(rnd(36 + i) * CARD.length)], 'plain', 'flrt'); y += h } solid.push([x + r * cs + sn * 0.3, z - r * sn + cs * 0.3, 0.3]) }
  }
  return { glows, solid, doors, big }
}

/** Under the windows: coolers with their drip, and pipes down the wall. `plain` says which houses have them: not the grand ones. */
export function walls(at: (x: number, z: number) => Parts, spots: Spot[], plain: (dice: number) => number) {
  const runs = new Map<string, Spot[]>()
  for (const s of spots) {
    const [x, z, turn, y, dice] = s, many = plain(dice); if (!many) continue
    const k = Math.round((x * Math.cos(turn) - z * Math.sin(turn)) / 2.7 - 0.5), f = Math.round(y / 3.3), rnd = (i: number) => bit(k * 5 + i, f * 37 + dice * 3), id = `${dice} ${turn} ${k}`; const run = runs.get(id); if (run) run.push(s); else runs.set(id, [s])
    if (rnd(0) > many) continue
    const p = at(x, z).at(x, y, z, turn), r = (rnd(1) - 0.5) * 1.1, two = rnd(2) < 0.22, w = 0.41 + 0.05 * rnd(3), lo = 0.10, hi = lo + 0.52, d = 0.40 + 0.08 * rnd(4), c: Hue = rnd(5) < 0.7 ? [0.76, 0.75, 0.70] : [0.62, 0.62, 0.60]
    for (let i = 0; i < (two ? 2 : 1); i++) { const e = r + i * (w * 2 + 0.14); p.quad([[e - w, lo, d], [e + w, lo, d], [e + w, hi, d], [e - w, hi, d]], c, 'cooler').box([e - w, lo, 0], [e + w, hi, d], c, 'plain', 'lrtb'); for (const q of [-0.7, 0.7]) p.box([e + q * w - 0.02, lo - 0.05, 0], [e + q * w + 0.02, lo, d + 0.04], [0.35, 0.30, 0.26], 'plain', 'flrb') }
    p.tube([r + w + 0.05, lo + 0.1, 0.05], [r + w + 0.05, lo - 0.9 - rnd(6) * 1.4, 0.05], 0.018, [0.70, 0.69, 0.66], 'plain', 4)
  }
  for (const run of runs.values()) {
    const [x, z, turn, , dice] = run[0], k = Math.round((x * Math.cos(turn) - z * Math.sin(turn)) / 2.7 - 0.5); if (run.length < 3 || bit(k + 91, dice) > 0.16) continue
    const ys = run.map((s) => s[3]).sort((a, b) => a - b), p = at(x, z).at(x, 0, z, turn), c: Hue = bit(k, dice + 7) < 0.6 ? [0.62, 0.60, 0.55] : [0.42, 0.36, 0.31]; p.tube([1.35, ys[0] - 0.2, 0.09], [1.35, ys[ys.length - 1] + 3.2, 0.09], 0.055, c, 'plain', 5); if (bit(k + 5, dice) < 0.5) p.tube([1.54, ys[0] + 1.6, 0.07], [1.54, ys[ys.length - 1] + 3.2, 0.07], 0.035, c, 'plain', 4)
  }
}

/** Windows with a frame and a sill of their own, where the photograph has only a blur: they sit on the same grid as the lit ones behind them. */
export function panes(at: (x: number, z: number) => Parts, spots: Spot[], style: (dice: number) => [Hue, Hue] | undefined, taken: { x: number; z: number; y0: number; y1: number }[]) {
  for (const [x, z, turn, y, dice] of spots) {
    const s = style(dice); if (!s || taken.some((q) => Math.hypot(q.x - x, q.z - z) < 4.6 && y + 3 > q.y0 && y + 0.5 < q.y1)) continue
    const [stone, frame] = s, p = at(x, z).at(x, y, z, turn), h = 1.14, lo = 0.72, hi = 2.86, i = Math.floor(bit(Math.round(x * 3), Math.round(y * 2)) * 8), j = Math.floor(bit(Math.round(z * 3), Math.round(y)) * 8)
    p.box([-h - 0.13, lo - 0.12, -0.05], [h + 0.13, hi + 0.13, 0.10], stone, 'plain', 'flrtb').quad([[-h, lo, 0.105], [h, lo, 0.105], [h, hi, 0.105], [-h, hi, 0.105]], frame, 'pane', [i / 8, j / 8, (i + 1) / 8 - 0.0005, (j + 1) / 8 - 0.0005]).box([-h - 0.22, lo - 0.20, 0], [h + 0.22, lo - 0.10, 0.22], stone, 'plain', 'flrtb')
  }
}

/** Bamboo tied into a cage in front of a wall that is being mended, green netting over it, and a slanting roof of planks over the pavement. */
export function scaffold(p: Parts, wide: number, from: number, to: number) {
  const pole = (i: number): Hue => [0.62 + 0.12 * bit(i, 1), 0.50 + 0.08 * bit(i, 2), 0.28 + 0.08 * bit(i, 3)], h = wide / 2; let n = 0
  for (const d of [0.45, 1.25]) {
    for (let r = -h; r <= h + 0.01; r += 1.5) for (let y = from; y < to; y += 6) p.tube([r + (bit(n, 4) - 0.5) * 0.1, y - 0.3, d], [r + (bit(n, 5) - 0.5) * 0.1, Math.min(to, y + 6), d], 0.045, pole(n++), 'bamboo', 5)
    for (let y = from + 0.4; y < to; y += 1.8) for (let r = -h; r < h; r += 6) p.tube([r - 0.3, y + (bit(n, 6) - 0.5) * 0.08, d + 0.06], [Math.min(h, r + 6) + 0.3, y + (bit(n, 7) - 0.5) * 0.08, d + 0.06], 0.036, pole(n++), 'bamboo', 5)
  }
  for (let r = -h; r <= h + 0.01; r += 3) for (let y = from + 0.4; y < to; y += 1.8) p.tube([r, y, 0], [r, y, 1.4], 0.03, pole(n++), 'bamboo', 4)
  for (let r = -h; r < h - 2; r += 5) p.tube([r, from, 1.36], [r + 4.5, Math.min(to, from + 9), 1.36], 0.04, pole(n++), 'bamboo', 4)
  for (let r = -h; r < h; r += 3) for (let y = from + 0.8; y < to; y += 3.6) if (bit(Math.round(r * 3), Math.round(y)) < 0.9) p.quad([[r, y, 1.42], [r + 3, y, 1.42], [r + 3, Math.min(to, y + 3.6), 1.42], [r, Math.min(to, y + 3.6), 1.42]], [0.16, 0.42, 0.25], 'net', [0, 0, 1, (Math.min(to, y + 3.6) - y) / 3.6])
  // the roof that catches what falls
  p.quad([[-h - 0.4, from - 0.2, 0.2], [h + 0.4, from - 0.2, 0.2], [h + 0.4, from + 0.7, 2.7], [-h - 0.4, from + 0.7, 2.7]].reverse() as [V3, V3, V3, V3], [0.52, 0.42, 0.29], 'bamboo'); for (let r = -h; r <= h; r += 3) p.tube([r, from - 0.25, 0], [r, from + 0.68, 2.75], 0.04, pole(n++), 'bamboo', 4); p.tube([-h - 0.4, from + 0.72, 2.7], [h + 0.4, from + 0.72, 2.7], 0.05, pole(n++), 'bamboo', 5)
}

/** Plain boards over the names of real houses that the photographs still show: on the three roofs over the old hotel's doors, and in an arch
 * of the western road. Each: the middle, which way it looks, from what height to what height, half as wide, and its colour. */
const PLATES: [number, number, number, number, number, number, Hue][] = [
  [13.16, -24.10, 0.079, 8.05, 9.07, 3.06, [0.55, 0.51, 0.45]], [78.14, -29.58, 0.079, 7.66, 8.68, 3.06, [0.55, 0.51, 0.45]], [44.25, -43.25, 0.080, 8.74, 9.77, 7.45, [0.085, 0.075, 0.075]], [-188.38, -69.26, -1.40, 9.70, 10.26, 1.35, [0.05, 0.045, 0.04]],
]
export function plates(at: (x: number, z: number) => Parts) {
  for (const [x, z, turn, y0, y1, h, hue] of PLATES) { const p = at(x, z).at(x, 0, z, turn).box([-h, y0, -0.05], [h, y1, 0.07], hue, 'plain', 'flrtb'); if (h > 2) p.box([-h, y0, 0.07], [h, y0 + 0.05, 0.09], [0.62, 0.47, 0.20], 'metal', 'ftb').box([-h, y1 - 0.05, 0.07], [h, y1, 0.09], [0.62, 0.47, 0.20], 'metal', 'ftb') }
}
