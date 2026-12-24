/** A hand of poker that PokerSim recorded, turned into moments: who has what in front of them after each move. */

export interface Hand { seed: number; names: string[]; stacks: number[]; acts: [string, number, string, number | null][]; board: string[]; show: Record<string, string[]>; payoffs: number[] }
export interface Moment { say: string; street: string; pot: number; stacks: number[]; bets: number[]; out: boolean[]; board: number; who: number; end: boolean; wait: number }
const CARDS: Record<string, number> = { preflop: 0, flop: 3, turn: 4, river: 5 }

export function moments(h: Hand): Moment[] {
  const n = h.names.length, put = h.names.map(() => 0), bet = h.names.map(() => 0), out = h.names.map(() => false), all: Moment[] = []
  let street = 'preflop', board = 0
  const left = (i: number) => h.stacks[i] - put[i], mark = (say: string, who: number, wait: number, end = false) => all.push({ say, street, pot: put.reduce((a, b) => a + b, 0), stacks: h.stacks.map((s, i) => s - put[i] - bet[i]), bets: [...bet], out: [...out], board, who, end, wait })
  const sweep = () => bet.forEach((b, i) => { put[i] += b; bet[i] = 0 })
  const deal = (to: number) => { for (const s of ['flop', 'turn', 'river']) if (CARDS[s] > board && CARDS[s] <= to) { sweep(); street = s; board = CARDS[s]; mark(`The ${s}`, -1, 1.5) } }
  mark('A new hand', -1, 1.4)
  // two players: the one with the button posts the small blind
  const [sb, bb] = n > 2 ? [0, 1] : [1, 0]
  bet[sb] = Math.min(1, h.stacks[sb]); bet[bb] = Math.min(2, h.stacks[bb]); mark('Blinds of 1 and 2', -1, 1.2)
  for (const [s, i, what, amount] of h.acts) {
    if (s !== street) deal(CARDS[s])
    const top = Math.max(...bet), was = bet[i], name = h.names[i]
    if (what === 'fold') { out[i] = true; mark(`${name} folds`, i, 1.5) }
    else if (what === 'raise') { bet[i] = Math.min(amount!, left(i)); mark(`${name} ${top ? 'raises to' : 'bets'} ${bet[i]}${bet[i] === left(i) ? ', all in' : ''}`, i, 1.9) }
    else { bet[i] = Math.min(top, left(i)); mark(bet[i] === was ? `${name} checks` : `${name} calls ${bet[i]}${bet[i] === left(i) ? ', all in' : ''}`, i, 1.5) }
  }
  // what nobody could call goes back
  const total = put.map((p, i) => p + bet[i]), over = [...total].sort((a, b) => a - b)[n - 2]
  total.forEach((t, i) => { if (t > over) bet[i] -= t - over })
  sweep(); deal(h.board.length); sweep()
  const won = h.payoffs.findIndex((p) => p > 0), pot = put.reduce((a, b) => a + b, 0)
  mark(`${h.names[won]} wins ${pot}`, won, 6, true)
  const last = all[all.length - 1]; last.pot = 0; last.stacks = h.stacks.map((s, i) => s + h.payoffs[i])
  return all
}
