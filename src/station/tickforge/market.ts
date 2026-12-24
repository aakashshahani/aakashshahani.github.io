import * as THREE from 'three'
import { LOT, MOST } from '../data'
import createModule, { type SimModule } from './sim.js'

/** The market on the trading floor. sim.js is tickforge's C++ matching engine and its trading bots, compiled to
 * WebAssembly, copied unchanged from tickforge/web/src/wasm. Every order, trade and price here comes out of it.
 * The book is sampled into two small pictures that the graphics card reads: the last frames of it, and the best
 * prices of each. */

export const FRAMES = 96, WINDOW = 200, EVERY = 0.25 // seconds of the market between two frames
export const MARKS = 192
export interface Trade { price: number; qty: number; sell: boolean; maker: number; taker: number }
export const KINDS = ['YOU', 'MARKET MAKER', 'NOISE', 'MOMENTUM', 'INFORMED']

export class Market {
  bins = new Uint8Array(WINDOW * FRAMES)
  tops = new Float32Array(4 * FRAMES)
  book = new THREE.DataTexture(this.bins, WINDOW, FRAMES, THREE.RedFormat)
  row = new THREE.DataTexture(this.tops, 1, FRAMES, THREE.RGBAFormat, THREE.FloatType)
  head = 0
  /** how far on towards the next frame, 0 to 1 */
  part = 0
  now = 0
  bid = 0; ask = 0; open = 0
  /** the ten best levels a side: price and size */
  ladder = new Float64Array(40)
  position = 0; pnl = 0
  trades = 0
  /** trades as marks on the landscape: when, price in cents, size, and 1 for a sale, plus 2 for one of the visitor's */
  marks = new THREE.InstancedBufferAttribute(new Float32Array(MARKS * 4).fill(-1e4), 4)
  private mark = 0
  recent: Trade[] = []
  onTrade: (q: Trade) => void = () => {}
  private m!: SimModule
  private left = 0

  async start(seed: number) {
    this.m = await createModule()
    this.m._tf_init(seed)
    this.book.unpackAlignment = 1
    this.m._tf_frame()
    this.open = (this.m.HEAPF64[this.m._tf_head() / 8] + this.m.HEAPF64[this.m._tf_head() / 8 + 1]) / 2
    for (let i = 0; i < FRAMES; i++) { this.left = EVERY; this.step(0) } // the floor opens full
  }

  step(dt: number) {
    this.left += Math.min(dt, 0.5)
    while (this.left >= EVERY) { this.left -= EVERY; this.m._tf_advance(EVERY * 1000); this.now += EVERY; this.sample(); this.take() }
    this.part = this.left / EVERY
  }
  private sample() {
    const { m } = this
    m._tf_frame()
    const h = m._tf_head() / 8, f = this.head = (this.head + 1) % FRAMES
    if (m.HEAPF64[h]) this.bid = m.HEAPF64[h]
    if (m.HEAPF64[h + 1]) this.ask = m.HEAPF64[h + 1]
    this.bins.set(m.HEAPU8.subarray(m._tf_rows(), m._tf_rows() + WINDOW), f * WINDOW)
    this.tops.set([m.HEAPF64[h + 2], Math.round(this.bid * 100), Math.round(this.ask * 100), 0], f * 4)
    this.ladder.set(m.HEAPF64.subarray(m._tf_ladder() / 8, m._tf_ladder() / 8 + 40))
    this.book.needsUpdate = this.row.needsUpdate = true
    this.mine()
  }
  private mine() { const { m } = this; m._tf_player_state(); const p = m._tf_player() / 8; this.position = m.HEAPF64[p]; this.pnl = m.HEAPF64[p + 2] }
  private take() {
    const { m } = this
    for (;;) {
      const n = m._tf_take_prints(), p = m._tf_prints() / 8
      for (let k = 0; k < n; k++) {
        const o = p + 6 * k, H = m.HEAPF64, q: Trade = { price: H[o + 1], qty: H[o + 2], sell: H[o + 3] === 1, maker: H[o + 4], taker: H[o + 5] }, you = q.maker === 0 || q.taker === 0
        this.trades++
        this.marks.setXYZW(this.mark, this.now - EVERY * (1 - (k + 0.5) / n), Math.round(q.price * 100), q.qty, (q.sell ? 1 : 0) + (you ? 2 : 0))
        this.mark = (this.mark + 1) % MARKS
        this.recent.unshift(q)
        this.onTrade(q)
      }
      if (n) this.marks.needsUpdate = true
      if (this.recent.length > 12) this.recent.length = 12
      if (n < 4096) return
    }
  }
  /** The visitor's order, matched there and then. */
  trade(sell: boolean) {
    if (Math.abs(this.position + (sell ? -LOT : LOT)) > MOST) return
    this.m._tf_market(sell ? 1 : 0, LOT)
    this.take(); this.mine()
  }
  /** Profit and loss of each kind of trader. */
  board() {
    const { m } = this
    m._tf_scoreboard()
    const b = m._tf_board() / 8
    return KINDS.map((name, k) => ({ name, pnl: k ? m.HEAPF64[b + 3 * k] : this.pnl }))
  }
}
