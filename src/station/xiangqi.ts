/** Chinese chess: the rules, how moves are written down, and a player. Only numbers here, so that it runs in a test and in a worker.
 *
 * The board is 9 files by 10 ranks, a square is rank * 9 + file, and rank 0 is Black's own. Pieces are 1 to 7 for Red and
 * -1 to -7 for Black: general, advisor, elephant, horse, chariot, cannon, soldier. */

export type Board = Int8Array
export interface Move { from: number; to: number }
export const K = 1, A = 2, E = 3, H = 4, R = 5, C = 6, P = 7
/** What is written on the discs. */
export const FACE: Record<number, string> = { 1: '帥', 2: '仕', 3: '相', 4: '傌', 5: '俥', 6: '炮', 7: '兵', [-1]: '將', [-2]: '士', [-3]: '象', [-4]: '馬', [-5]: '車', [-6]: '砲', [-7]: '卒' }
export const NAME: Record<number, string> = { 1: 'general', 2: 'advisor', 3: 'elephant', 4: 'horse', 5: 'chariot', 6: 'cannon', 7: 'soldier' }

const BACK = [R, H, E, A, K, A, E, H, R]
export function start(): Board {
  const b = new Int8Array(90)
  for (let f = 0; f < 9; f++) { b[f] = -BACK[f]; b[81 + f] = BACK[f]; if (f % 2 === 0) { b[27 + f] = -P; b[54 + f] = P } }
  b[19] = b[25] = -C; b[64] = b[70] = C
  return b
}

/** Every move a side's pieces can make, not yet asking whether the general is left open. */
export function pseudo(b: Board, red: boolean, onlyTakes = false): Move[] {
  const out: Move[] = [], s = red ? 1 : -1
  const add = (from: number, to: number) => { const v = b[to]; if (v * s > 0 || (onlyTakes && !v)) return; out.push({ from, to }) }
  for (let q = 0; q < 90; q++) {
    const v = b[q] * s; if (v <= 0) continue
    const f = q % 9, r = (q - f) / 9
    if (v === K || v === A) {
      const lo = red ? 7 : 0, hi = red ? 9 : 2
      for (const [df, dr] of v === K ? LINE : DIAG) { const x = f + df, y = r + dr; if (x >= 3 && x <= 5 && y >= lo && y <= hi) add(q, y * 9 + x) }
      if (v === K) for (let y = r - s; y >= 0 && y < 10; y -= s) { const w = b[y * 9 + f]; if (!w) continue; if (w === -K * s) add(q, y * 9 + f); break } // two generals may not see each other
    } else if (v === E) {
      for (const [df, dr] of DIAG) { const x = f + 2 * df, y = r + 2 * dr; if (x >= 0 && x < 9 && (red ? y >= 5 && y <= 9 : y >= 0 && y <= 4) && !b[(r + dr) * 9 + f + df]) add(q, y * 9 + x) } // not over the river, nor past a piece in its eye
    } else if (v === H) {
      for (const [df, dr] of LINE) {
        const lx = f + df, ly = r + dr; if (lx < 0 || lx > 8 || ly < 0 || ly > 9 || b[ly * 9 + lx]) continue // its leg is blocked
        for (const k of [-1, 1]) { const x = f + 2 * df + (dr ? k : 0), y = r + 2 * dr + (df ? k : 0); if (x >= 0 && x < 9 && y >= 0 && y < 10) add(q, y * 9 + x) }
      }
    } else if (v === R || v === C) {
      for (const [df, dr] of LINE) {
        let x = f + df, y = r + dr, over = false
        for (; x >= 0 && x < 9 && y >= 0 && y < 10; x += df, y += dr) {
          const w = b[y * 9 + x]
          if (!over) { if (!w) { add(q, y * 9 + x); continue } if (v === R) { add(q, y * 9 + x); break } over = true } // a cannon takes over one piece between
          else if (w) { add(q, y * 9 + x); break }
        }
      }
    } else {
      const y = r - s; if (y >= 0 && y < 10) add(q, y * 9 + f)
      if (red ? r <= 4 : r >= 5) for (const k of [-1, 1]) if (f + k >= 0 && f + k < 9) add(q, r * 9 + f + k) // over the river it also goes sideways
    }
  }
  return out
}
const LINE = [[1, 0], [-1, 0], [0, 1], [0, -1]], DIAG = [[1, 1], [1, -1], [-1, 1], [-1, -1]]

/** Could the other side take this side's general now? */
export function checked(b: Board, red: boolean): boolean {
  const s = red ? 1 : -1; let q = -1
  for (let i = red ? 63 : 0, n = red ? 90 : 27; i < n; i++) if (b[i] === K * s) { q = i; break }
  if (q < 0) return true
  const f = q % 9, r = (q - f) / 9
  for (const [df, dr] of LINE) {
    let x = f + df, y = r + dr, seen = 0
    for (; x >= 0 && x < 9 && y >= 0 && y < 10; x += df, y += dr) {
      const w = b[y * 9 + x] * -s; if (!w) continue
      if (!seen) { if (w === R || (df === 0 && w === K)) return true } else { if (w === C) return true; break }
      seen++
    }
  }
  for (const [df, dr] of DIAG) { // a horse, and its leg, which is the square beside itself
    const lx = f + df, ly = r + dr; if (lx < 0 || lx > 8 || ly < 0 || ly > 9 || b[ly * 9 + lx]) continue
    for (const [x, y] of [[f + 2 * df, r + dr], [f + df, r + 2 * dr]]) if (x >= 0 && x < 9 && y >= 0 && y < 10 && b[y * 9 + x] * -s === H) return true
  }
  const ahead = r - s
  if (ahead >= 0 && ahead < 10 && b[ahead * 9 + f] * -s === P) return true
  for (const k of [-1, 1]) if (f + k >= 0 && f + k < 9 && b[r * 9 + f + k] * -s === P) return true
  return false
}
/** What a side may play. When there is nothing it has lost, in check or not. */
export function legal(b: Board, red: boolean): Move[] {
  return pseudo(b, red).filter((m) => { const t = b[m.to]; b[m.to] = b[m.from]; b[m.from] = 0; const bad = checked(b, red); b[m.from] = b[m.to]; b[m.to] = t; return !bad })
}
/** The board after a move; the one before it is left as it was. */
export function after(b: Board, m: Move): Board { const n = b.slice() as Board; n[m.to] = n[m.from]; n[m.from] = 0; return n }

const HAN = '一二三四五六七八九'
/** The move as players write it, 炮二平五: the piece, its file, then forward, back or across, and how far or to which file.
 * Files count from each player's own right hand; Red's in Chinese numerals, Black's in Arabic ones. */
export function written(b: Board, m: Move): string {
  const v = b[m.from], red = v > 0, k = Math.abs(v), n = (x: number) => (red ? HAN[x - 1] : String(x)), file = (q: number) => (red ? 9 - (q % 9) : (q % 9) + 1), rank = (q: number) => Math.floor(q / 9)
  const f = file(m.from), t = file(m.to), up = (rank(m.from) - rank(m.to)) * (red ? 1 : -1)
  let head = FACE[v] + n(f)
  if (k !== A && k !== E) { // two or more of a kind on one file are told apart by which stands in front
    const same: number[] = []; for (let r = 0; r < 10; r++) { const q = r * 9 + (m.from % 9); if (b[q] === v) same.push(q) }
    if (!red) same.reverse()
    if (same.length === 2) head = (same[0] === m.from ? '前' : '後') + FACE[v]
    else if (same.length === 3) head = '前中後'[same.indexOf(m.from)] + FACE[v]
    else if (same.length > 3) head = HAN[same.indexOf(m.from)] + FACE[v]
  }
  if (!up) return head + '平' + n(t)
  return head + (up > 0 ? '進' : '退') + n(k === H || k === E || k === A ? t : Math.abs(up))
}

// ---------------------------------------------------------------- a player
const WORTH = [0, 10000, 20, 20, 42, 92, 46, 10]
/** What a piece is worth more or less for where it stands, from Red's side. */
function place(v: number, f: number, r: number): number {
  const c = 4 - Math.abs(f - 4)
  switch (v) {
    case P: return r <= 4 ? 10 + c * 2 + (r === 0 ? -8 : r <= 2 ? 6 : r === 3 ? 4 : 0) : f % 2 === 0 && f === 4 ? 2 : 0
    case H: return c * 1.6 + (r < 9 ? 3 : 0) + (r >= 1 && r <= 5 ? 5 : 0) - (r === 0 ? 4 : 0)
    case R: return c * 0.8 + (r < 9 ? 3 : 0) + (r <= 4 ? 3 : 0)
    case C: return f === 4 ? 6 : c * 0.4 + (r <= 2 ? 2 : 0)
    case K: return (9 - r) * -8 + (f === 4 ? 3 : 0)
    case A: return f === 4 ? 3 : 0
    case E: return f === 4 ? 4 : 0
  }
  return 0
}
/** How good the board is for the side to move. */
export function value(b: Board, red: boolean): number {
  let s = 0
  for (let q = 0; q < 90; q++) { const v = b[q]; if (!v) continue; const f = q % 9, r = (q - f) / 9; s += v > 0 ? WORTH[v] + place(v, f, r) : -WORTH[-v] - place(-v, f, 9 - r) }
  return red ? s : -s
}
const LOST = 5000
/** The best move within a number of positions looked at. `dice` between 0 and 1 picks among moves that are about as good.
 * `seen`: how often each position has been on the board, so that a winning side does not go round in circles. */
export function think(b: Board, red: boolean, { nodes = 30000, dice = 0, slack = 0, seen = new Map<string, number>(), ms = 1500 }: { nodes?: number; dice?: number; slack?: number; seen?: Map<string, number>; ms?: number } = {}): Move | null {
  let left = nodes, stop = false; const w = b.slice() as Board, end = Date.now() + ms
  const order = (l: Move[]) => l.map((m) => ({ m, k: w[m.to] ? WORTH[Math.abs(w[m.to])] * 10 - WORTH[Math.abs(w[m.from])] + 1000 : 0 })).sort((p, q) => q.k - p.k).map((q) => q.m)
  const quiet = (side: boolean, a: number, z: number): number => { // only takes, until nothing hangs any more
    let best = value(w, side); if (best >= z) return best; if (best > a) a = best
    for (const m of order(pseudo(w, side, true))) {
      if (--left < 0) return best
      const t = w[m.to]; if (Math.abs(t) === K) return LOST
      w[m.to] = w[m.from]; w[m.from] = 0; const s = -quiet(!side, -z, -a); w[m.from] = w[m.to]; w[m.to] = t
      if (s > best) { best = s; if (s >= z) return s; if (s > a) a = s }
    }
    return best
  }
  const search = (side: boolean, d: number, a: number, z: number): number => {
    if (--left < 0 || (left % 512 === 0 && Date.now() > end)) { stop = true; return 0 }
    if (d <= 0) return quiet(side, a, z)
    let best = -LOST - d, any = false
    for (const m of order(pseudo(w, side))) {
      const t = w[m.to]; if (Math.abs(t) === K) return LOST + d
      w[m.to] = w[m.from]; w[m.from] = 0
      if (checked(w, side)) { w[m.from] = w[m.to]; w[m.to] = t; continue }
      any = true; const s = -search(!side, d - 1, -z, -a); w[m.from] = w[m.to]; w[m.to] = t; if (stop) return 0
      if (s > best) { best = s; if (s >= z) return s; if (s > a) a = s }
    }
    return any ? best : -LOST - d
  }
  let moves = legal(b, red).map((m) => ({ m, s: 0 })), found = moves
  if (!moves.length) return null
  for (let d = 1; d <= 8 && !stop; d++) {
    const round: typeof moves = []; let a = -1e9
    for (const { m } of moves) {
      const t = w[m.to]; w[m.to] = w[m.from]; w[m.from] = 0
      let s = -search(!red, d - 1, -1e9, -a + slack + 0.01); if (stop) break
      s -= 40 * (seen.get(key(w, !red)) ?? 0); w[m.from] = w[m.to]; w[m.to] = t
      round.push({ m, s }); if (s > a) a = s
    }
    if (stop) { w.set(b); break }
    round.sort((p, q) => q.s - p.s); moves = found = round; if (round[0].s > LOST - 1) break
  }
  const good = found.filter((q) => q.s >= found[0].s - slack); return good[Math.floor(dice * good.length * 0.999)].m
}
export const key = (b: Board, red: boolean) => `${red ? 'r' : 'b'}${b.join('')}`

/** A game under way: whose turn it is, what has been played, and how it ended. */
export class Game {
  board = start()
  red = true
  moves: { m: Move; text: string; took: number }[] = []
  /** how the game ended, and for whom; nothing while it goes on */
  over: '' | 'red' | 'black' | 'draw' = ''
  check = false
  seen = new Map<string, number>([[key(start(), true), 1]])
  private quietly = 0
  play(m: Move) {
    const took = this.board[m.to]; this.moves.push({ m, text: written(this.board, m), took })
    this.board = after(this.board, m); this.red = !this.red; this.quietly = took ? 0 : this.quietly + 1
    const k = key(this.board, this.red), n = (this.seen.get(k) ?? 0) + 1; this.seen.set(k, n)
    this.check = checked(this.board, this.red)
    if (!legal(this.board, this.red).length) this.over = this.red ? 'black' : 'red'
    else if (n > 2 || this.quietly >= 100) this.over = 'draw' // the same position three times, or fifty quiet moves each
  }
  can(from: number) { return legal(this.board, this.red).filter((m) => m.from === from).map((m) => m.to) }
}
