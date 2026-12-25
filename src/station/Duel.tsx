import { useCallback, useEffect, useRef, useState } from 'react'
import { LOT, MOST } from './data'
import type { SimModule } from './tickforge/sim.js'
import { ORDERS, Round, SEEDS, STEP, STEPS, engine, parse, write, type Order } from './tickforge/duel'
import * as sound from './sound'
import './duel.css'

/** Sixty seconds on the trading floor in a market of its own, and a link with which somebody else can try to do
 * better in the same one. The link holds the orders; what they earned is worked out here, by the engine. */

const YOU = '#ffc35a', THEM = '#8fc4ff', UP = '#5fe0a4', DOWN = '#ff9a78'
const SECONDS = (STEPS * STEP) / 1000
const money = (cents: number) => `$${Math.abs(cents) % 100 ? (Math.abs(cents) / 100).toFixed(2) : Math.abs(cents) / 100}`
const made = (who: string, cents: number) => (cents ? `${who} ${cents < 0 ? 'lost' : 'made'} ${money(cents)}.` : `${who} came out even.`)
const live = (cents: number) => { const d = Math.round(cents / 100); return <b className={d < 0 ? 'down' : 'up'}>{d < 0 ? `down $${-d}` : `up $${d}`}</b> }

/** The price above, with the visitor's own orders on it, and what both have made below. */
function draw(el: HTMLCanvasElement, mine: Round, theirs: Int32Array | null) {
  const c = el.getContext('2d'), W = el.clientWidth, H = el.clientHeight, dpr = Math.min(3, devicePixelRatio || 1)
  if (!c || !W) return
  if (el.width !== Math.round(W * dpr) || el.height !== Math.round(H * dpr)) { el.width = Math.round(W * dpr); el.height = Math.round(H * dpr) }
  c.setTransform(dpr, 0, 0, dpr, 0, 0)
  c.clearRect(0, 0, W, H)
  const n = mine.n, side = 52, x = (i: number) => 3 + ((W - side - 3) * i) / STEPS, half = Math.round(H / 2)
  c.font = "600 13px StationSans, 'Segoe UI', sans-serif"; c.lineJoin = 'round'
  /** A scale for what has been drawn so far, never closer in than `least`. */
  const scale = (rows: ArrayLike<number>[], top: number, low: number, least: number, also?: number) => {
    let a = also ?? Infinity, b = also ?? -Infinity
    for (const r of rows) for (let i = 0; i <= n; i++) { if (r[i] < a) a = r[i]; if (r[i] > b) b = r[i] }
    const more = Math.max(0, least - (b - a)) / 2, lo = a - more, hi = b + more
    return (v: number) => low - ((v - lo) / (hi - lo)) * (low - top)
  }
  const line = (r: ArrayLike<number>, y: (v: number) => number, ink: string, wide: number, dash: number[] = []) => {
    c.beginPath(); for (let i = 0; i <= n; i++) c.lineTo(x(i), y(r[i]))
    c.strokeStyle = ink; c.lineWidth = wide; c.setLineDash(dash); c.stroke(); c.setLineDash([])
    c.beginPath(); c.arc(x(n), y(r[n]), 3.5, 0, 7); c.fillStyle = ink; c.fill()
  }
  const rule = (y: number) => { c.fillStyle = 'rgb(255 255 255 / .22)'; c.fillRect(3, Math.round(y), W - side - 3, 1) }
  const word = (s: string, px: number, y: number, ink = '#cfd6e2') => { c.fillStyle = ink; c.textBaseline = 'middle'; c.fillText(s, px, y) }

  const p = scale([mine.price], 24, half - 9, 0.12)
  word('Price', 3, 8); line(mine.price, p, '#e6e9f0', 1.6)
  word(mine.price[n].toFixed(2), W - side + 9, p(mine.price[n]), '#fff')
  for (const o of mine.orders) { // a buy points up from below the line, a sale down from above it
    const px = x(o.at), k = o.sell ? -1 : 1, y = p(mine.price[o.at]) + 5 * k
    c.beginPath(); c.moveTo(px, y); c.lineTo(px - 4.5, y + 8 * k); c.lineTo(px + 4.5, y + 8 * k); c.closePath(); c.fillStyle = o.sell ? DOWN : UP; c.fill()
  }
  const q = scale(theirs ? [mine.profit, theirs] : [mine.profit], half + 24, H - 7, 4000, 0)
  word('Profit', 3, half + 8); rule(q(0)); word('$0', W - side + 9, q(0))
  if (theirs) line(theirs, q, THEM, 2, [6, 4])
  line(mine.profit, q, YOU, 2.4)
}

type Phase = 'ready' | 'wait' | 'play' | 'end' | 'failed'

/** `link` is the part of the address after the '#', if somebody was sent here with one. */
export function Duel({ link = '', onDeal, onDone }: { link?: string; onDeal?: (sell: boolean) => void; onDone: () => void }) {
  const [sent] = useState(() => (link ? parse(link) : null))
  const theirs = sent && typeof sent === 'object' ? sent : null
  const [rival, setRival] = useState(theirs) // let go of when a market of one's own is asked for
  const [phase, setPhase] = useState<Phase>(link ? 'ready' : 'wait')
  const [now, setNow] = useState({ price: 0, left: SECONDS, held: 0, mine: 0, them: 0, buy: true, sell: true, count: 0 })
  const [copied, setCopied] = useState<'' | 'yes' | 'no'>('')
  const m = useRef<SimModule | null>(null), round = useRef<Round | null>(null), line = useRef<Int32Array | null>(null), seed = useRef(0)
  const pic = useRef<HTMLCanvasElement>(null), buy = useRef<HTMLButtonElement>(null), title = useRef<HTMLHeadingElement>(null)
  const turn = useRef(0), ended = useRef(0)

  const show = useCallback(() => {
    const q = round.current
    if (!q) return
    setNow({ price: q.price[q.n], left: Math.ceil(((STEPS - q.n) * STEP) / 1000), held: q.position, mine: q.profit[q.n], them: line.current?.[q.n] ?? 0, buy: q.may(false), sell: q.may(true), count: q.orders.length })
    if (pic.current) draw(pic.current, q, line.current)
  }, [])

  const start = useCallback(async (against: { seed: number; orders: Order[] } | null) => {
    const mine = ++turn.current
    setPhase('wait'); setCopied(''); setRival(against); round.current = null
    try {
      const e = (m.current ??= await engine())
      if (mine !== turn.current) return
      line.current = null
      if (against) {
        // their round first, a part at a time so that the picture behind does not halt
        const r = new Round(e, against.seed)
        for (let to = 100; to <= STEPS; to += 100) { r.follow(against.orders, to); await new Promise((f) => setTimeout(f)); if (mine !== turn.current) return }
        line.current = r.profit
      }
      seed.current = against?.seed ?? 1 + Math.floor(Math.random() * (SEEDS - 1))
      round.current = new Round(e, seed.current)
      setPhase('play')
    } catch { if (mine === turn.current) setPhase('failed') }
  }, [])

  // asked for with a button, it starts at once; from a link, when the visitor is ready
  useEffect(() => {
    const asked = turn
    if (!link) void start(null)
    return () => { asked.current++; m.current = round.current = null }
  }, [link, start])

  // the clock only says how many steps are due: what happens in one does not depend on it. A hidden page stands still
  useEffect(() => {
    if (phase !== 'play') return
    let id = 0, was = performance.now(), due = 0
    show()
    buy.current?.focus({ preventScroll: true })
    const tick = (t: number) => {
      const q = round.current
      if (!q) return
      due += Math.min(300, Math.max(0, t - was)); was = t
      if (due >= STEP) { while (due >= STEP) { due -= STEP; q.step() } show() }
      if (q.over) { ended.current = performance.now(); setPhase('end') } else id = requestAnimationFrame(tick)
    }
    id = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(id)
  }, [phase, show])
  useEffect(() => { if (phase === 'end') { show(); title.current?.focus({ preventScroll: true }) } }, [phase, show])
  // a tick for each of the last ten seconds, the closing bell, and then the pit: it claps for money made and groans for money lost
  useEffect(() => { if (phase === 'play' && now.left > 0 && now.left <= 10) sound.tick(1) }, [phase, now.left])
  useEffect(() => {
    const q = round.current
    if (phase !== 'end' || !q) return
    sound.closing()
    const made = q.profit[q.n], t = setTimeout(() => { if (made > 0) sound.applause(); else if (made < 0) sound.groan() }, 1300)
    return () => clearTimeout(t)
  }, [phase])
  useEffect(() => {
    const again = () => show()
    addEventListener('resize', again)
    return () => removeEventListener('resize', again)
  }, [show])

  const deal = (sell: boolean) => { if (round.current?.trade(sell)) { onDeal?.(sell); show() } }
  /** A hurried last order must not land on a button that took its place. */
  const calm = (f: () => void) => () => { if (performance.now() - ended.current > 700) f() }
  const address = () => `${location.origin}${location.pathname}#${write({ seed: seed.current, orders: round.current?.orders ?? [] })}`
  const copy = async () => { try { await navigator.clipboard.writeText(address()); setCopied('yes') } catch { setCopied('no') } }

  const chart = <canvas ref={pic} role="img" aria-label={rival ? 'The price, your profit and the sender\u2019s profit over the round' : 'The price and your profit over the round'} />
  const mineOwn = <p className="note">My own C++ matching engine, tickforge, is running in this page and fills your orders. No real money.</p>
  const back = <button onClick={onDone}>Back to the floor</button>

  if (phase === 'ready') return (
    <section className="st-shop st-duel" aria-label="A round of trading">
      <h2>{theirs ? 'Can you beat this trade?' : `Trade for ${SECONDS} seconds`}</h2>
      {!theirs && <p className="warn" role="status">{sent === 'old' ? 'This link was made for an older version of the market, so here is a new round.' : 'This link is not complete, so here is a new round.'}</p>}
      <p>{theirs ? `Whoever sent you this link traded here for ${SECONDS} seconds. You get the same market, and see their profit beside yours.` : 'Buy before the price rises, sell before it falls.'} Each order is {LOT} shares. What you still hold at the end counts at the last price.</p>
      <button className="act" onClick={() => void start(theirs)}>Start</button>
      {mineOwn}
      <p className="go">{back}</p>
    </section>
  )
  if (phase === 'failed') return (
    <section className="st-shop st-duel" aria-label="A round of trading">
      <h2>The market did not start</h2>
      <button className="act" onClick={() => void start(rival)}>Try again</button>
      <p className="go">{back}</p>
    </section>
  )
  const by = now.mine - now.them, end = phase === 'end'
  return (
    <section className="st-shop st-duel st-desk" aria-label="A round of trading">
      <div className="top">
        <h2 ref={title} tabIndex={-1}>{!end ? (now.price ? now.price.toFixed(2) : '\u00a0') : !rival ? (now.mine ? `You ${now.mine < 0 ? 'lost' : 'made'} ${money(now.mine)}` : 'You came out even') : by > 0 ? 'You did better' : by < 0 ? 'They did better' : 'A draw'}</h2>
        {!end && <p className={now.left <= 10 ? 'last' : ''}>{now.left} s left</p>}
      </div>
      {end ? <p role="status">{rival && <>{made('You', now.mine)} {made('The sender', now.them)} </>}{now.count === 0 ? 'You placed no orders.' : rival ? '' : `That took ${now.count} ${now.count === 1 ? 'order' : 'orders'}.`}{now.held ? ` The ${Math.abs(now.held).toLocaleString('en-US')} shares you still ${now.held < 0 ? 'owed' : 'held'} count at the last price.` : ''}</p>
        : <ul className="both"><li>You {live(now.mine)}</li>{rival && <li>Sender {live(now.them)}</li>}</ul>}
      {chart}
      {end ? <>
        <div className="ends">
          {now.count > 0 && <button className="act" onClick={calm(() => void copy())}>{copied === 'yes' ? 'Link copied' : 'Copy a link'}</button>}
          <button className={now.count > 0 ? 'act other' : 'act'} onClick={calm(() => void start(rival))}>Play again</button>
        </div>
        {copied === 'no' && <input readOnly value={address()} aria-label="The link to your round" onFocus={(ev) => ev.currentTarget.select()} />}
        <p className="note" role="status">{copied === 'yes' ? 'Send it to someone: they get the same market and see your profit beside theirs.' : copied === 'no' ? 'Copy this address and send it to someone.' : 'The link gives someone the same market, with your profit beside theirs.'}</p>
        <p className="go">{rival && <button onClick={calm(() => void start(null))}>New market</button>}{back}</p>
      </> : <>
        <p className="deal"><button ref={buy} className="buy" disabled={phase !== 'play' || !now.buy} onClick={() => deal(false)}>Buy {LOT}</button><button className="sell" disabled={phase !== 'play' || !now.sell} onClick={() => deal(true)}>Sell {LOT}</button></p>
        <p className="held" role="status">{now.count >= ORDERS ? `That was order ${ORDERS}, the last one a round can hold.` : now.held === 0 ? 'You hold nothing. Buy before a rise, sell before a fall.' : `You ${now.held < 0 ? 'owe' : 'hold'} ${Math.abs(now.held).toLocaleString('en-US')} shares${Math.abs(now.held) >= MOST ? ', the most allowed' : ''}.`}</p>
        {mineOwn}
        <p className="go">{back}</p>
      </>}
    </section>
  )
}
