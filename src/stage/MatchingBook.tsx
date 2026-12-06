import { useRef, useState } from 'react'
import { usePrefersReducedMotion } from '../lib/usePrefersReducedMotion'

// A toy order book that follows tickforge's matching rule, price-time priority:
// an incoming order trades against the best price first, and at the same price
// against whoever has been waiting longest. Whatever is left of a limit order rests.
interface Order {
  id: number
  qty: number
}
interface Level {
  price: number
  orders: Order[]
}
type Side = 'buy' | 'sell'
interface Fill {
  id: number
  price: number
  qty: number
}

const SEED_ASKS: Level[] = [
  { price: 101.0, orders: [{ id: 3, qty: 4 }, { id: 7, qty: 2 }] },
  { price: 101.5, orders: [{ id: 2, qty: 5 }] },
  { price: 102.0, orders: [{ id: 5, qty: 3 }, { id: 9, qty: 6 }] },
]
const SEED_BIDS: Level[] = [
  { price: 100.5, orders: [{ id: 4, qty: 3 }, { id: 8, qty: 1 }] },
  { price: 100.0, orders: [{ id: 1, qty: 6 }] },
  { price: 99.5, orders: [{ id: 6, qty: 4 }] },
]
const PRICES = [99.0, 99.5, 100.0, 100.5, 101.0, 101.5, 102.0, 102.5]
const clone = (ls: Level[]) => ls.map((l) => ({ price: l.price, orders: l.orders.map((o) => ({ ...o })) }))
const usd = (p: number) => p.toFixed(2)

/** Match an order against a copy of the book; returns the fills and the book afterwards. */
function match(asks: Level[], bids: Level[], side: Side, qty: number, limit: number | null, id: number) {
  const book = { asks: clone(asks), bids: clone(bids) }
  const against = side === 'buy' ? book.asks : book.bids
  const crosses = (p: number) => limit === null || (side === 'buy' ? p <= limit : p >= limit)
  const fills: Fill[] = []
  let left = qty
  while (left > 0 && against.length && crosses(against[0].price)) {
    const level = against[0]
    const maker = level.orders[0]
    const take = Math.min(left, maker.qty)
    fills.push({ id: maker.id, price: level.price, qty: take })
    maker.qty -= take
    left -= take
    if (maker.qty === 0) level.orders.shift()
    if (!level.orders.length) against.shift()
  }
  let rested: { price: number; qty: number } | null = null
  if (left > 0 && limit !== null) {
    const own = side === 'buy' ? book.bids : book.asks
    let level = own.find((l) => l.price === limit)
    if (!level) {
      level = { price: limit, orders: [] }
      own.push(level)
      own.sort((a, b) => (side === 'buy' ? b.price - a.price : a.price - b.price))
    }
    level.orders.push({ id, qty: left })
    rested = { price: limit, qty: left }
  }
  return { book, fills, rested, cancelled: limit === null ? left : 0 }
}

export default function MatchingBook() {
  const reduced = usePrefersReducedMotion()
  const [asks, setAsks] = useState(() => clone(SEED_ASKS))
  const [bids, setBids] = useState(() => clone(SEED_BIDS))
  const [side, setSide] = useState<Side>('buy')
  const [qty, setQty] = useState(8)
  const [market, setMarket] = useState(false)
  const [limit, setLimit] = useState(101.0)
  const [log, setLog] = useState<string[]>([])
  const [hot, setHot] = useState<Set<number>>(new Set())
  const [busy, setBusy] = useState(false)
  const nextId = useRef(10)
  const timers = useRef<number[]>([])

  const send = () => {
    const id = nextId.current++
    const r = match(asks, bids, side, qty, market ? null : limit, id)
    const verb = side === 'buy' ? 'Bought' : 'Sold'
    const lines = r.fills.map((f) => `${verb} ${f.qty} from order #${f.id} at $${usd(f.price)}`)
    if (!r.fills.length) lines.push(market ? 'Nothing to trade against.' : 'No resting order at a good enough price.')
    if (r.rested) lines.push(`The other ${r.rested.qty} wait in the book as order #${id} at $${usd(r.rested.price)}.`)
    if (r.cancelled) lines.push(`The other ${r.cancelled} are cancelled: a market order never rests.`)
    const finish = () => {
      setAsks(r.book.asks)
      setBids(r.book.bids)
      setHot(new Set())
      setLog(lines)
      setBusy(false)
    }
    if (reduced || !r.fills.length) return finish()
    // light up each resting order in the order the engine reaches it
    setBusy(true)
    setLog([])
    r.fills.forEach((f, i) => {
      timers.current.push(
        window.setTimeout(() => {
          setHot((h) => new Set(h).add(f.id))
          setLog(lines.slice(0, i + 1))
        }, 380 * i),
      )
    })
    timers.current.push(window.setTimeout(finish, 380 * r.fills.length + 350))
  }

  const reset = () => {
    timers.current.forEach(window.clearTimeout)
    timers.current = []
    setAsks(clone(SEED_ASKS))
    setBids(clone(SEED_BIDS))
    setLog([])
    setHot(new Set())
    setBusy(false)
    nextId.current = 10
  }

  const maxQty = 8
  const row = (l: Level, kind: 'ask' | 'bid') => (
    <div key={`${kind}${l.price}`} className="grid grid-cols-[64px_1fr] items-center gap-3 py-1">
      <span className={`tnum text-right text-[14px] font-semibold ${kind === 'ask' ? 'text-down' : 'text-up'}`}>
        {usd(l.price)}
      </span>
      <span className="flex flex-wrap gap-1.5">
        {l.orders.map((o) => (
          <span
            key={o.id}
            className={`tnum inline-flex h-7 items-center justify-between gap-2 rounded-md px-2 text-[12px] transition-colors duration-200 ${
              hot.has(o.id)
                ? 'bg-heat text-[#1a1200]'
                : kind === 'ask'
                  ? 'bg-down/15 text-screen-text'
                  : 'bg-up/15 text-screen-text'
            }`}
            style={{ minWidth: `${36 + (Math.min(o.qty, maxQty) / maxQty) * 64}px` }}
            title={`Order #${o.id}: ${o.qty}`}
          >
            <span className="text-screen-dim">#{o.id}</span>
            {o.qty}
          </span>
        ))}
      </span>
    </div>
  )

  return (
    <figure className="overflow-hidden rounded-2xl bg-screen text-screen-text">
      <div className="grid gap-0 md:grid-cols-[1.15fr_1fr]">
        <div className="border-b border-screen-line p-5 md:border-b-0 md:border-r">
          <p className="text-[13px] text-screen-dim">Sellers, cheapest at the bottom</p>
          <div className="mt-2">{[...asks].reverse().map((l) => row(l, 'ask'))}</div>
          <div className="my-2 border-t border-dashed border-screen-line" />
          <div>{bids.map((l) => row(l, 'bid'))}</div>
          <p className="mt-2 text-[13px] text-screen-dim">Buyers, highest at the top. Each box is one order, oldest on the left.</p>
        </div>
        <div className="flex flex-col p-5">
          <div className="flex overflow-hidden rounded-lg border border-screen-line text-[14px]" role="group" aria-label="Side">
            {(['buy', 'sell'] as const).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setSide(s)}
                aria-pressed={side === s}
                className={`flex-1 py-2 font-semibold ${side === s ? (s === 'buy' ? 'bg-up text-[#04140c]' : 'bg-down text-[#1d0805]') : 'text-screen-dim hover:text-screen-text'}`}
              >
                {s === 'buy' ? 'Buy' : 'Sell'}
              </button>
            ))}
          </div>
          <label className="mt-4 block text-[14px]">
            <span className="flex justify-between">
              How many <span className="tnum font-semibold">{qty}</span>
            </span>
            <input type="range" min={1} max={16} value={qty} onChange={(e) => setQty(+e.target.value)} className="mt-1 w-full accent-[#f2b92a]" />
          </label>
          <label className="mt-3 block text-[14px]">
            <span className="flex justify-between">
              <span>{side === 'buy' ? 'Pay at most' : 'Accept at least'}</span>
              <span className="tnum font-semibold">{market ? 'any price' : `$${usd(limit)}`}</span>
            </span>
            <input
              type="range"
              min={0}
              max={PRICES.length - 1}
              value={PRICES.indexOf(limit)}
              disabled={market}
              onChange={(e) => setLimit(PRICES[+e.target.value])}
              className="mt-1 w-full accent-[#f2b92a] disabled:opacity-40"
              aria-label="Limit price"
            />
          </label>
          <label className="mt-2 flex items-center gap-2 text-[13px] text-screen-dim">
            <input type="checkbox" checked={market} onChange={(e) => setMarket(e.target.checked)} className="accent-[#f2b92a]" />
            Market order (take whatever price is there)
          </label>
          <div className="mt-4 flex gap-2">
            <button
              type="button"
              onClick={send}
              disabled={busy}
              className="flex-1 rounded-lg bg-white py-2.5 text-[15px] font-semibold text-[#07090c] hover:bg-white/90 disabled:opacity-60"
            >
              Send the order
            </button>
            <button type="button" onClick={reset} className="rounded-lg border border-screen-line px-3 text-[13px] text-screen-dim hover:text-screen-text">
              Reset
            </button>
          </div>
          <ol className="mt-4 min-h-[112px] space-y-1 text-[13.5px] leading-snug" aria-live="polite">
            {log.map((l, i) => (
              <li key={i} className={/^(Bought|Sold)/.test(l) ? 'text-screen-text' : 'text-screen-dim'}>
                {l}
              </li>
            ))}
          </ol>
        </div>
      </div>
      <figcaption className="border-t border-screen-line px-5 py-3 text-[13px] text-screen-dim">
        tickforge&rsquo;s C++ engine applies the same rule in about 110 nanoseconds per order. This simplified version
        runs in your browser.
      </figcaption>
    </figure>
  )
}
