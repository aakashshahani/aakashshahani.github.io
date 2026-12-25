import { LOT, MOST } from '../data.ts'
import type { SimModule } from './sim.js'

/** One minute of trading that can be sent to somebody else. The market comes from a seed and moves in steps of a
 * tenth of a second, so the same orders at the same steps always end in the same profit: a link holds the seed and
 * the orders, never a score. It has an engine of its own, and the floor's market goes on undisturbed.
 *
 * The bots draw their luck from the seed, and an order changes who trades next. What the stock is worth follows a
 * seed of its own (tf_init_paired), so it takes the same path whoever is trading, as in tickforge's bot lab. */

/** To be raised when anything changes what a round comes to: the engine, the steps, the size of an order. */
export const VERSION = 1
export const STEP = 100, STEPS = 600, ORDERS = 200
const MAKERS = 3, HALF = 1 // as many market makers, and as close to each other, as in the floor's own market

export interface Order { at: number; sell: boolean }
export interface Challenge { seed: number; orders: Order[] }

/** An engine for one player. Nothing else holds on to it: let go of it and its memory goes too. */
export const engine = async (): Promise<SimModule> => (await import('./sim.js')).default()

export class Round {
  /** steps gone */
  n = 0
  orders: Order[] = []
  position = 0
  /** after each step, the start included: the price in dollars, and the profit in cents */
  price = new Float64Array(STEPS + 1)
  profit = new Int32Array(STEPS + 1)
  private m: SimModule

  /** Starts the market anew: whatever this engine ran before is gone. */
  constructor(m: SimModule, seed: number) {
    this.m = m
    m._tf_init_paired(seed, MAKERS, HALF)
    this.look()
  }
  get over() { return this.n >= STEPS }
  /** Whether one more order this way is allowed. */
  may(sell: boolean) { return !this.over && this.orders.length < ORDERS && Math.abs(this.position + (sell ? -LOT : LOT)) <= MOST }
  /** An order at the market price, filled there and then. */
  trade(sell: boolean) {
    if (!this.may(sell)) return false
    this.orders.push({ at: this.n, sell })
    this.m._tf_market(sell ? 1 : 0, LOT)
    this.look()
    return true
  }
  step() {
    if (this.over) return
    this.m._tf_step(STEP)
    this.n++
    this.look()
  }
  /** Plays somebody's orders again, as far as a step. */
  follow(orders: Order[], to = STEPS) {
    let k = this.orders.length
    for (;;) {
      while (k < orders.length && orders[k].at === this.n && !this.over) { if (!this.trade(orders[k].sell)) this.orders.push(orders[k]); k++ }
      if (this.n >= Math.min(to, STEPS)) return this
      this.step()
    }
  }
  private look() {
    const { m, n } = this
    m._tf_player_state(); m._tf_quote()
    const p = m._tf_player() / 8, q = m._tf_ladder() / 8, bid = m.HEAPF64[q], ask = m.HEAPF64[q + 20]
    this.position = m.HEAPF64[p]
    this.profit[n] = Math.round(m.HEAPF64[p + 2] * 100)
    this.price[n] = bid && ask ? (bid + ask) / 2 : this.price[Math.max(0, n - 1)]
  }
}

// ---------------------------------------------------------------- the link
// Letters and digits only, so that no chat program breaks it. An order is the steps since the one before, times two,
// plus one for a sale: a small number is one sign, a large one two. Three more at the end show if part of it is missing.
const SIGNS = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz', ONE = 42
export const SEEDS = 62 ** 5
const digits = (x: number, least = 1): string => (x >= 62 || least > 1 ? digits(Math.floor(x / 62), least - 1) : '') + SIGNS[x % 62]
const number = (s: string) => [...s].reduce((n, c) => n * 62 + SIGNS.indexOf(c), 0)
const check = (s: string) => { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193) >>> 0; return digits(h % 62 ** 3, 3) }

export function write({ seed, orders }: Challenge) {
  let s = `${VERSION}.${digits(seed)}.`, was = 0
  for (const { at, sell } of orders) { const v = (at - was) * 2 + (sell ? 1 : 0); s += v < ONE ? SIGNS[v] : SIGNS[ONE + Math.floor((v - ONE) / 62)] + SIGNS[(v - ONE) % 62]; was = at }
  return `trade=${s}${check(s)}`
}

/** Whether an address asks for a round at all: '#trade=...', and not '#trading' or '#tradepulse'. */
export const isTrade = (hash: string) => /^#?trade(=|%3d|$)/i.test(hash)

/** What a link holds, or what is wrong with it: 'old' when it was made for another version of the market. */
export function parse(hash: string): Challenge | 'old' | 'broken' {
  if (hash.length > 600) return 'broken'
  const all = /^#?trade(?:=|%3d)(\d{1,3})\.([0-9A-Za-z]{1,5})\.([0-9A-Za-z]{3,})[^0-9A-Za-z]{0,3}$/i.exec(hash) // a full stop or a bracket after it belongs to the message it came in
  if (!all) return 'broken'
  const [, version, from, rest] = all, body = rest.slice(0, -3), seed = number(from)
  if (Number(version) !== VERSION) return 'old'
  if (check(`${version}.${from}.${body}`) !== rest.slice(-3) || seed < 1 || digits(seed) !== from) return 'broken'
  const orders: Order[] = []
  let at = 0
  for (let i = 0; i < body.length; i++) {
    let v = SIGNS.indexOf(body[i])
    if (v >= ONE) { if (++i >= body.length) return 'broken'; v = ONE + (v - ONE) * 62 + SIGNS.indexOf(body[i]) }
    at += v >> 1
    if (at >= STEPS || orders.length >= ORDERS) return 'broken'
    orders.push({ at, sell: v % 2 === 1 })
  }
  return { seed, orders }
}
