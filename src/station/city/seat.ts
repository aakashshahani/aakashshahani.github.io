import type { Moment } from './hand'
import type { CardTable } from './table'

/** A seat at the card table: the visitor against three of PokerSim's bots, played by PokerSim's own Python engine in a worker. */

export const YOU = 'You'
export const STACK = 200 // what everybody sits down with: STACK in public/station/poker/desk.py
export interface Turn { to_call: number; can_fold: boolean; can_check_call: boolean; can_raise: boolean; min_raise: number | null; max_raise: number | null }
export interface Move { action: 'fold' | 'check_call' | 'raise'; amount?: number }
export type Event =
  | { type: 'hand_start'; hand: number; names: string[]; cards: string[]; blinds: [number, number] }
  | { type: 'street'; street: string; board: string[] }
  | ({ type: 'your_turn' } & Turn)
  | { type: 'action'; name: string; action: { type: Move['action']; amount: number | null }; pot: number; stacks: number[]; bets: number[] }
  | { type: 'showdown'; board: string[]; shown: Record<string, string[]> }
  | { type: 'result'; payoffs: number[]; winners: string[]; hand: string | null; stacks: number[] }
export interface Batch { events: Event[]; waiting: 'tick' | 'human' | 'done' }

/** The hand as everybody at the table sees it, with the visitor's own two cards. The pot is without the bets in front of the players. */
export interface Round {
  names: string[]; cards: string[]; start: number[]; stacks: number[]; bets: number[]; pot: number; out: boolean[]
  street: string; board: string[]; shown: Record<string, string[]>
  say: string; who: number; to: number; turn: Turn | null; end: boolean; wait: number
}

const BOARD: Record<string, number> = { flop: 3, turn: 4, river: 5 }
const MADE: Record<string, string> = { 'High Card': 'a high card', Pair: 'a pair', 'Two Pair': 'two pair', 'Three of a Kind': 'three of a kind', Straight: 'a straight', Flush: 'a flush', 'Full House': 'a full house', 'Four of a Kind': 'four of a kind', 'Straight Flush': 'a straight flush', 'Royal Flush': 'a royal flush' }
/** "The Rock folds", "You fold" */
const does = (name: string, verb: string) => `${name} ${name === YOU ? verb : `${verb}s`}`
const swept = (r: Round): Round => ({ ...r, pot: r.pot + r.bets.reduce((a, b) => a + b, 0), bets: r.bets.map(() => 0) })

/** What an event of the engine changes, as the steps to show one after the other. */
export function follow(was: Round | null, e: Event): Round[] {
  if (e.type === 'hand_start') {
    const start = e.names.map((n) => (was ? was.stacks[was.names.indexOf(n)] : STACK)), n = e.names.length, bets = e.names.map(() => 0)
    // two players: the one with the button posts the small blind
    const [sb, bb] = n > 2 ? [0, 1] : [1, 0]
    bets[sb] = Math.min(e.blinds[0], start[sb]); bets[bb] = Math.min(e.blinds[1], start[bb])
    return [{ names: e.names, cards: e.cards, start, stacks: start.map((s, i) => s - bets[i]), bets, pot: 0, out: bets.map(() => false), street: 'preflop', board: [], shown: {}, say: `A new hand, blinds of ${e.blinds[0]} and ${e.blinds[1]}`, who: -1, to: -1, turn: null, end: false, wait: 2 }]
  }
  const r: Round = { ...was!, who: -1, to: -1, turn: null }, me = r.names.indexOf(YOU)
  if (e.type === 'street') return e.street in BOARD ? [{ ...swept(r), street: e.street, board: e.board, say: `The ${e.street}`, wait: 1.2 }] : []
  if (e.type === 'your_turn') return [{ ...r, to: me, turn: { to_call: e.to_call, can_fold: e.can_fold, can_check_call: e.can_check_call, can_raise: e.can_raise, min_raise: e.min_raise, max_raise: e.max_raise }, wait: 0 }]
  if (e.type === 'action') {
    const i = r.names.indexOf(e.name), top = Math.max(...r.bets), had = r.bets[i], most = had + r.stacks[i], bets = [...r.bets], stacks = [...r.stacks], out = [...r.out]
    let say = does(e.name, 'fold')
    if (e.action.type === 'fold') out[i] = true
    else {
      bets[i] = Math.min(most, e.action.type === 'raise' ? e.action.amount! : top); stacks[i] = most - bets[i]
      say = e.action.type === 'raise' ? `${does(e.name, top ? 'raise' : 'bet')} ${top ? 'to ' : ''}${bets[i]}` : bets[i] === had ? does(e.name, 'check') : `${does(e.name, 'call')} ${bets[i] - had}`
      if (bets[i] > had && !stacks[i]) say += ', all in'
    }
    const done = { ...r, bets, stacks, out, say, who: i, wait: e.name === YOU ? 0.7 : 1.1 }
    return e.name === YOU ? [done] : [{ ...r, to: i, wait: 0.5 }, done]
  }
  if (e.type === 'showdown') {
    // what nobody could call goes back
    const put = r.start.map((s, i) => s - r.stacks[i]), over = [...put].sort((a, b) => a - b)[put.length - 2], stacks = r.stacks.map((s, i) => s + Math.max(0, put[i] - over)), bets = r.bets.map((b, i) => b - Math.max(0, put[i] - over))
    let now = swept({ ...r, stacks, bets })
    const all: Round[] = [], shown = Object.keys(e.shown).length ? { shown: e.shown } : {}
    // everybody is all in: the rest of the board comes without a word, with the cards that are shown already face up
    for (const s in BOARD) if (BOARD[s] > now.board.length && BOARD[s] <= e.board.length) all.push(now = { ...now, street: s, board: e.board.slice(0, BOARD[s]), say: `The ${s}`, wait: 1.4 })
    if (shown.shown) all.push(now = { ...now, ...shown, say: 'Showdown', wait: 1.6 })
    return all.length ? all : [{ ...now, wait: 0.3 }]
  }
  const took = e.stacks.map((s, i) => s - r.stacks[i]), who = took.indexOf(Math.max(...took)), some = r.names.filter((_, i) => took[i] > 0)
  const say = some.length > 1 ? some.map((n) => `${does(n, 'take')} ${took[r.names.indexOf(n)]}`).join(', ') : `${does(r.names[who], 'win')} ${took[who]}${e.hand && MADE[e.hand] ? ` with ${MADE[e.hand]}` : ''}`
  return [{ ...r, stacks: e.stacks, pot: 0, say, who, end: true, wait: 0 }]
}

export interface Choice { name: string; move: Move }
/** The buttons for a turn: the engine says what is allowed and how much, this only picks a few sizes between its limits. */
export function choices(r: Round): Choice[] {
  const t = r.turn, all: Choice[] = []
  if (!t) return all
  const i = r.names.indexOf(YOU), top = Math.max(...r.bets), pot = r.pot + r.bets.reduce((a, b) => a + b, 0)
  if (t.can_fold) all.push({ name: 'Fold', move: { action: 'fold' } })
  if (t.can_check_call) all.push({ name: t.to_call ? `Call ${t.to_call}${t.to_call === r.stacks[i] ? ', all in' : ''}` : 'Check', move: { action: 'check_call' } })
  if (t.can_raise && t.min_raise !== null && t.max_raise !== null) {
    const lo = t.min_raise, hi = t.max_raise, full = top + pot + t.to_call // a raise of the size of the pot
    for (const n of new Set([lo, full].map((x) => Math.max(lo, Math.min(hi, x))))) if (n < hi) all.push({ name: `${top ? 'Raise to' : 'Bet'} ${n}`, move: { action: 'raise', amount: n } })
    all.push({ name: 'All in', move: { action: 'raise', amount: hi } })
  }
  return all
}

export interface View { phase: 'python' | 'engine' | 'play' | 'failed' | 'stopped'; r: Round | null; ready: boolean; over: '' | 'lost' | 'won' }
const wait = (s: number) => new Promise((r) => setTimeout(r, s * 1000))
const SLOW = 120 // seconds after which the loading has failed

/** One visit to the table, from the first download until he gets up. */
export class Sitting {
  view: View = { phase: 'python', r: null, ready: false, over: '' }
  private worker: Worker | null = null
  private asked = new Map<number, { yes: (v: string) => void; no: () => void }>()
  private n = 0
  private gone = false
  private table: CardTable
  private change: (v: View) => void
  constructor(table: CardTable, change: (v: View) => void) { this.table = table; this.change = change }
  private set(v: Partial<View>) { if (!this.gone) this.change(this.view = { ...this.view, ...v }) }
  private ask(move: string) { return new Promise<string>((yes, no) => { this.asked.set(++this.n, { yes, no: () => no(new Error('the engine stopped')) }); this.worker!.postMessage({ id: this.n, move }) }) }
  private stop() { this.worker?.terminate(); this.worker = null; for (const a of this.asked.values()) a.no(); this.asked.clear() }
  private fail() { if (this.gone) return; this.stop(); this.table.rise(); this.set({ phase: this.view.phase === 'play' ? 'stopped' : 'failed', r: null, ready: false }) }
  /** Download the engine, then deal. The recorded hand goes on until then. */
  async start() {
    this.set({ phase: 'python', r: null, ready: false, over: '' })
    const late = setTimeout(() => this.fail(), SLOW * 1000)
    try {
      const w = this.worker = new Worker('/station/poker/worker.js', { type: 'module' })
      w.onerror = (ev) => { ev.preventDefault(); this.fail() }
      w.onmessage = ({ data }) => {
        if (data.step) { this.set({ phase: data.step }); return }
        const a = this.asked.get(data.id); this.asked.delete(data.id)
        if (data.failed) a?.no(); else a?.yes(data.value)
      }
      await this.ask('sit')
      clearTimeout(late); this.set({ phase: 'play' }); await this.on()
    } catch { this.fail() } finally { clearTimeout(late) }
  }
  /** Let the engine play up to the visitor's next turn, or to the end of the hand. */
  private async on(move?: Move) {
    for (let say = move ? JSON.stringify(move) : ''; !this.gone; say = '') {
      const { events, waiting } = JSON.parse(await this.ask(say)) as Batch
      for (const e of events) for (const r of follow(this.view.r, e)) {
        if (this.gone) return
        const me = r.names.indexOf(YOU)
        this.show(e, r)
        // out of the hand there is nothing to do but watch: quicker, then
        await wait(r.wait * (r.out[me] && !r.end ? 0.55 : 1))
        if (r.end) { this.set({ ready: true, over: !r.stacks[me] ? 'lost' : r.stacks.every((s, i) => i === me || !s) ? 'won' : '' }); return }
      }
      if (waiting !== 'tick') return
    }
  }
  private show(e: Event, r: Round) {
    if (e.type === 'hand_start') this.table.sit(r.names, r.start, r.cards)
    const m: Moment = { say: r.say, street: r.street, pot: r.pot, stacks: r.stacks, bets: r.bets, out: r.out, board: r.board.length, who: r.who, end: r.end, wait: 0 }
    this.table.play(m, r.board, r.shown); this.set({ r })
  }
  act(move: Move) { const { r } = this.view; if (!r?.turn) return; this.set({ r: { ...r, turn: null, to: -1 } }); this.on(move).catch(() => this.fail()) }
  /** The next hand, or a new game when the last one is over. */
  next() {
    if (!this.view.ready) return
    const { over } = this.view; this.set({ ready: false, over: '' })
    if (over) { this.set({ r: null }); this.ask('sit').then(() => this.on()).catch(() => this.fail()) } else this.on().catch(() => this.fail())
  }
  /** He gets up: the engine goes, and the recorded hands come back. */
  leave() { if (this.gone) return; this.gone = true; this.stop(); this.table.rise() }
}
