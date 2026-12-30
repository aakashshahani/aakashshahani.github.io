import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { LINES, LOT, MOST, type ReelId, type Station } from './data'
import type { Market } from './exchange/market'
import { card, FERRY, SETS, STICKS } from './guide'
import { choices, LESSONS } from './lessons'
import { PLACES } from './places'
import { play, screen } from './reels'
import { COUNTER } from './stands'
import * as sound from './sound'
import './fold.css'

const paint = (color: string) => ({ '--line-c': color }) as CSSProperties

/** The big screen in the train: what is on at this stop, large. */
export function Screen({ id, calm }: { id: ReelId; calm: boolean }) {
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = screen(id); box.current?.replaceChildren(el)
    if (calm) return
    let raf = 0; const go = () => { raf = requestAnimationFrame(go); play(id) }; go()
    return () => cancelAnimationFrame(raf)
  }, [id, calm])
  return <div className="st-screen" ref={box} role="img" aria-label={card(id).text} />
}

/** Under the screen, like a film's caption: which stop this is, what is above it, and where to go from here. */
export function Caption({ s, next, onNext, onMap, onOff, inside }: { s: Station; inside?: { act: string; go: () => void }; next: Station; onNext: () => void; onMap: () => void; onOff: () => void }) {
  const box = useRef<HTMLElement>(null)
  // on a phone the picture has all the height this leaves it
  useLayoutEffect(() => {
    const el = box.current!, page = el.parentElement!
    const watch = new ResizeObserver(() => page.style.setProperty('--cap', `${el.offsetHeight}px`))
    watch.observe(el)
    return () => watch.disconnect()
  }, [])
  return (
    <section ref={box} className="st-cap" style={paint(LINES[s.line].color)} aria-labelledby="st-title">
      <div className="what">
        <h2 id="st-title" tabIndex={-1}><span lang="zh-Hant-HK">{s.zh}</span> {s.name}</h2>
        <p>{card(s.id).text}</p>
      </div>
      <button onClick={onMap}>Map</button>
      {inside ? <button className="off in" onClick={inside.go}>{inside.act}</button> : <button className="off" onClick={onOff}>Get off here</button>}
      <button className="nx" onClick={onNext}>Next stop: {next.name}</button>
    </section>
  )
}

/** How far a typhoon has really pushed up the sea here: Mangkhut, at Quarry Bay, 16 September 2018 (Hong Kong Observatory). */
export const MANGKHUT = 2.35
/** Driving with two thumbs; only shown where there is no keyboard. */
export function Pad({ press, air }: { press: (key: string, on: boolean) => void; air?: boolean }) {
  // the buttons may go away under a thumb that is still down
  useEffect(() => () => { for (const k of ['a', 'd', 'w', 's', 'hand', 'shift']) press(k, false) }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const hold = (key: string) => ({
    onPointerDown: (ev: React.PointerEvent) => { ev.preventDefault(); ev.currentTarget.setPointerCapture(ev.pointerId); press(key, true) },
    onPointerUp: () => press(key, false), onPointerCancel: () => press(key, false), onContextMenu: (ev: React.MouseEvent) => ev.preventDefault(),
  })
  return (
    <div className="st-pad">
      <button aria-label="Steer left" {...hold('a')}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5 7 12l8 7z" /></svg></button>
      <button aria-label="Steer right" {...hold('d')}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 5 8 7-8 7z" /></svg></button>
      {air && <><button className="up" {...hold('hand')}>Up</button><button className="up" {...hold('shift')}>Down</button></>}
      <button className="far" {...hold('s')}>{air ? 'Back' : 'Brake'}</button>
      <button className="go" {...hold('w')}>Go</button>
    </div>
  )
}

export function Flood({ tide, under, onTide, onDone }: { tide: number; under: number; onTide: (m: number) => void; onDone: () => void }) {
  return (
    <section className="st-shop st-flood" aria-label="Raise the harbour">
      <h2>{tide.toFixed(1)} m <small>above today's sea</small></h2>
      <input type="range" min={0} max={8} step={0.1} value={tide} autoFocus aria-label="Height of the sea in meters above today" onChange={(ev) => onTide(Number(ev.target.value))} style={{ '--at': `${(tide / 8) * 100}%` } as CSSProperties} />
      <p className="fig" aria-live="polite"><b>{Math.round(under * 100)}%</b> of this waterfront is under water</p>
      <p className="note">Typhoon Mangkhut pushed the sea up {MANGKHUT} m in this harbour in September 2018, the most since records began in 1954. Here the water only fills to one level.</p>
      <p className="go"><button onClick={() => onTide(MANGKHUT)}>Set to Mangkhut</button><button onClick={onDone}>Back to the street</button></p>
    </section>
  )
}

/** The sea, let loose. `now` reads how far it has come. */
export function Surge({ high, gone, now, onHigh, onGo, onStorm, onDone }: { high: number; gone: boolean; now: () => number; onHigh: (m: number) => void; onGo: () => void; onStorm: () => void; onDone: () => void }) {
  const [so, setSo] = useState(0), ask = useRef(now)
  useEffect(() => { ask.current = now })
  useEffect(() => { if (!gone) return; const t = setInterval(() => setSo(ask.current()), 500); return () => clearInterval(t) }, [gone])
  return (
    <section className="st-shop st-flood" aria-label="Send a wave through the city">
      <h2>{high.toFixed(1)} m <small>wave</small></h2>
      {gone ? <p className="fig"><b>{Math.round(so * 100)}%</b> of this waterfront reached</p>
        : <input type="range" min={1} max={8} step={0.5} value={high} autoFocus aria-label="Height of the wave in meters" onChange={(ev) => onHigh(Number(ev.target.value))} style={{ '--at': `${((high - 1) / 7) * 100}%` } as CSSProperties} />}
      <p className="note">Computed live on your graphics card, over the measured streets of this city. A demonstration, not a forecast: the depth of the harbour is assumed.</p>
      {gone ? <button className="act" onClick={() => { setSo(0); onHigh(high) }}>Pull it up again</button> : <button className="act" onClick={onGo}>Let it go</button>}
      <p className="go"><button onClick={onStorm}>Typhoon: Signal No. 10</button><button onClick={onDone}>Back to the street</button></p>
    </section>
  )
}

/** Asks now and then until there is an answer: for things that finish loading outside React. */
function useOnce<T>(ask: () => T): T {
  const [v, set] = useState(ask), latest = useRef(ask)
  useEffect(() => { latest.current = ask })
  useEffect(() => { if (v) return; const t = setInterval(() => { const q = latest.current(); if (q) set(() => q) }, 250); return () => clearInterval(t) }, [v])
  return v
}

type Quote = { bid: number; ask: number; x: number; top: number; foot: number } | null
export function Skyline({ ready, quote, onTrade, onDone }: { ready: () => boolean; quote: () => Quote; onTrade: (sell: boolean) => void; onDone: () => void }) {
  const off = !useOnce(ready), box = useRef<HTMLDivElement>(null), ask = useRef(quote)
  useEffect(() => { ask.current = quote })
  useEffect(() => {
    let raf = 0, seen = ''
    const go = () => {
      raf = requestAnimationFrame(go); const el = box.current, q = ask.current(); if (!el) return
      el.style.opacity = q ? '1' : '0'; if (!q) return
      el.style.left = `${q.x}%`; el.style.top = `${q.top}%`; el.style.height = `${q.foot - q.top}%`
      const now = `${q.bid.toFixed(2)} ${q.ask.toFixed(2)}`; if (now === seen) return
      seen = now; el.children[0].lastChild!.textContent = q.bid.toFixed(2); el.children[1].lastChild!.textContent = q.ask.toFixed(2)
    }
    go(); return () => cancelAnimationFrame(raf)
  }, [])
  return (<>
    <div className="st-quote" ref={box} style={{ opacity: 0 }} aria-hidden><p>Best buyer<b>0</b></p><p>Best seller<b>0</b></p></div>
    <section className="st-shop st-flood" aria-label="The order book on the skyline">
      <h2>Order book <small>on the skyline</small></h2>
      <p>Buyers in green, sellers in red, the best prices in the middle. The taller the towers, the more shares are waiting there.</p>
      <p className="note">A simulated market, running in this page. Your own orders light up in white.</p>
      <p className="go"><button disabled={off} onClick={() => onTrade(false)}>Buy 100</button><button disabled={off} onClick={() => onTrade(true)}>Sell 100</button><button onClick={onDone}>Back to the street</button></p>
    </section>
  </>)
}

/** The lorry on the square: every dot of it, drawn smaller or at its full size. */
export function Splats({ size, count: ask, onSize, onDone }: { size: number; count: () => number; onSize: (k: number) => void; onDone: () => void }) {
  const count = useOnce(ask)
  return (
    <section className="st-shop st-flood" aria-label="The old lorry">
      <h2>{count ? count.toLocaleString('en-US') : 'Loading'} <small>dots of colour</small></h2>
      <input type="range" min={2} max={100} step={1} value={Math.round(size * 100)} aria-label="Size of each dot, in percent" onChange={(ev) => onSize(Number(ev.target.value) / 100)} style={{ '--at': `${((size * 100 - 2) / 98) * 100}%` } as CSSProperties} />
      <p className="fig"><b>{Math.round(size * 100)}%</b> of their full size</p>
      <p className="note">An old lorry, worked out from 219 photographs of a real one. Make the dots small to see what it is made of. The photographs are from the Tanks and Temples dataset.</p>
      <p className="go"><button onClick={onDone}>Back to the street</button></p>
    </section>
  )
}

/** A few words of Cantonese: hear a line, and say what it means. */
export function Lesson({ onDone }: { onDone: () => void }) {
  const [n, setN] = useState(() => Math.floor(Math.random() * LESSONS.length)), [mine, setMine] = useState(''), [right, setRight] = useState(0), [asked, setAsked] = useState(0)
  const l = LESSONS[n], next = useRef<HTMLButtonElement>(null)
  const hear = () => void sound.talk(l.id, 0)
  useEffect(() => { const t = setTimeout(() => void sound.talk(LESSONS[n].id, 0), 350); return () => clearTimeout(t) }, [n])
  useEffect(() => { if (mine) next.current?.focus({ preventScroll: true }) }, [mine])
  const pick = (id: string) => { sound.answer(id === l.id); setMine(id); setAsked(asked + 1); if (id === l.id) setRight(right + 1) }
  return (
    <section className="st-shop st-lesson" aria-label="A line of Cantonese">
      <h2 lang="yue-Hant-HK">{l.yue}</h2>
      <p className="jyut">{l.jyut}</p>
      <p className="ask">{mine ? <span role="status">{mine === l.id ? 'Right: ' : 'It means: '}<b>{l.en}</b></span> : 'What does it mean?'}</p>
      {!mine && <p className="pick">{choices(n).map((c) => <button key={c.id} onClick={() => pick(c.id)}>{c.en}</button>)}</p>}
      {asked > 0 && <p className="note">{right} of {asked} right</p>}
      <p className="go">{mine && <button ref={next} onClick={() => { sound.tap(); setMine(''); setN((n + 1) % LESSONS.length) }}>Next line</button>}<button onClick={hear}>Hear it again</button><button onClick={onDone}>Back to the street</button></p>
    </section>
  )
}

/** A card about something: a big wall, a sign over the water, a board, a lantern. */
export function About({ id, act, onAct, onNear, onClose, fold }: { id: string; act?: string; onAct?: () => void; onNear?: () => void; onClose?: () => void; fold?: boolean }) {
  const p = card(id)
  const [open, setOpen] = useState(false) // only a folded card is ever shut: on a phone, over the street
  return (
    <section className={['st-shop', p.pic && 'st-peek', fold && !open && 'st-fold'].filter(Boolean).join(' ')} aria-label={p.name} onClick={fold && !open ? () => setOpen(true) : undefined}>
      {p.pic && <img src={p.pic} alt="" />}
      <h2><span lang="zh-Hant-HK">{p.zh}</span> {p.name}</h2>
      {p.fig && <p className="fig"><b>{p.fig[0]}</b> {p.fig[1]}</p>}
      <p>{p.text}</p>
      {act && <button className="act" onPointerEnter={onNear} onFocus={onNear} onClick={onAct}>{act}</button>}
      {(onClose || fold) && <p className="go">
        {onClose && <button onClick={onClose}>Close</button>}
        {fold && <button className="more" aria-expanded={open} onClick={(ev) => { ev.stopPropagation(); setOpen(!open) }}>{open ? 'Less' : 'More'}</button>}
      </p>}
    </section>
  )
}

/** which stick fell out of the cup, 1 to 99 */
export type Fortune = number
const DIGITS = '〇一二三四五六七八九'
const inWords = (n: number) => (n > 9 ? `${n > 19 ? DIGITS[Math.floor(n / 10)] : ''}十${n % 10 ? DIGITS[n % 10] : ''}` : DIGITS[n])
/** The menu in the tea café: the same five meals as over the counter. With `onOrder`, pressing a set orders it. */
export function Menu({ onOrder }: { onOrder?: (set: number) => void }) {
  const [had, setHad] = useState(-1)
  // where the painted board can be read, the buttons are only the names, so that they do not hide him
  const [wide] = useState(() => matchMedia('(min-width: 820px) and (min-height: 520px)').matches)
  const head = <h2><span lang="zh-Hant">{COUNTER.zh}</span> {COUNTER.en}</h2>
  if (!onOrder) return (
    <section className="st-shop st-menu" aria-label={COUNTER.en}>
      {head}
      <dl>{SETS.map((g, i) => <div key={g.en}><dt>{'ABCDE'[i]} {g.en}</dt><dd>{g.items.join(', ')}</dd></div>)}</dl>
    </section>
  )
  // on a wide screen the sheet hides the written menu, as the board says the same: with something to press it has to be seen
  return (
    <section className="st-shop st-menu" aria-label={COUNTER.en} style={{ clipPath: 'none', width: wide ? 250 : 'min(430px, calc(100vw - 32px))', height: 'auto', maxHeight: 'calc(100dvh - 190px)', overflowY: 'auto', padding: '12px 16px 14px' }}>
      {head}
      <p className="note" role="status">{had < 0 ? 'Press a set to order it.' : `You ordered set ${'ABCDE'[had]}, ${SETS[had].en}${wide ? `: ${SETS[had].items.join(', ')}` : ''}.`}</p>
      <ul style={{ listStyle: 'none', margin: '8px 0 0', padding: 0 }}>{SETS.map((g, i) => (
        <li key={g.en}>
          <button aria-label={`Order set ${'ABCDE'[i]}, ${g.en}: ${g.items.join(', ')}`} onClick={() => { sound.tap(); setHad(i); onOrder(i) }} style={{ display: 'block', width: '100%', marginTop: 4, padding: '5px 10px 6px', border: 0, borderRadius: 4, background: had === i ? '#3a4a70' : '#26314a', color: '#fff', font: 'inherit', fontSize: 14, lineHeight: 1.3, textAlign: 'left', cursor: 'pointer' }}>
            <b style={{ color: '#ffd48a' }}>{'ABCDE'[i]} <span lang="zh-Hant-HK">{g.zh}</span> {g.en}</b>{wide ? '' : ` ${g.items.join(', ')}`}
          </button>
        </li>
      ))}</ul>
    </section>
  )
}
/** A stall in the market; at the temple, the stick that fell out and what it says. */
export function Stall({ s, stick }: { s: { zh: string; en: string; note: string }; stick: Fortune | null }) {
  if (stick === null) return <section className="st-shop" aria-label={s.en}><h2><span lang="zh-Hant">{s.zh}</span> {s.en}</h2><p>{s.note}</p></section>
  const p = STICKS[stick % STICKS.length]
  return (
    <section className="st-shop" aria-live="polite" key={stick}>
      <h2><span lang="zh-Hant">第{inWords(stick)}籤</span> Stick {stick}</h2>
      <p className="fig"><b lang="zh-Hant-HK">{p.zh}</b></p>
      <p>{p.say}</p>
      <p className="note"><span lang="zh-Hant-HK">{p.grade}</span> {p.en}</p>
    </section>
  )
}

/** How long until they go, asked of the track a few times a second. Nothing when no clock is running. */
function Off({ left }: { left: () => number | null }) {
  const [n, setN] = useState<number | null>(null), ask = useRef(left)
  useEffect(() => { ask.current = left })
  useEffect(() => { const look = () => setN(ask.current()); look(); const t = setInterval(look, 250); return () => clearInterval(t) }, [])
  return n === null ? null : <p className="fig">They go in <b>{n}</b> s</p>
}
/** The race card: ten runners. Nothing is staked; it is only for watching. */
export function RaceCard({ stage, mine, order, colors, runners, onPick, onAgain, onLook, left, onCheer }: { stage: 'pick' | 'race' | 'done'; mine: number; order: number[]; colors: string[]; runners: { id: string; name: string }[]; onPick: (i: number) => void; onAgain: () => void; onLook: () => void; left?: () => number | null; onCheer?: () => void }) {
  if (stage === 'pick') return (
    <section className="st-shop st-card" aria-label="Race card" onPointerMove={onLook} onFocus={onLook}>
      <h2>Pick a horse</h2>
      {left && <Off left={left} />}
      <ol>{runners.map((r, i) => <li key={r.id}><button onClick={() => onPick(i)}><i style={{ background: colors[i] }} />{i + 1} {r.name}</button></li>)}</ol>
    </section>
  )
  if (stage === 'race') return (
    <section className="st-shop st-card">
      <p aria-live="polite">{mine < 0 ? 'They are off. You can pick a horse for the next race.' : <><i style={{ background: colors[mine] }} />Your horse is number {mine + 1}, {runners[mine].name}.</>}</p>
      {onCheer && <button className="act" onClick={onCheer}>Cheer</button>}
    </section>
  )
  const first = runners[order[0]], place = order.indexOf(mine)
  return (
    <section className="st-shop st-card" aria-live="polite">
      <h2><i style={{ background: colors[order[0]] }} />{first.name} wins</h2>
      {place === 0 ? <p>You picked the winner.</p> : place > 0 && <p>Not this time: {runners[mine].name} came {['', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'last'][place]}.</p>}
      <button className="act" onClick={onAgain}>Race again</button>
    </section>
  )
}

/** The visitor's desk on the trading floor. */
export function Desk({ market, onDeal, onRound }: { market: () => Market | undefined; onDeal: (sell: boolean) => void; onRound: () => void }) {
  const [now, setNow] = useState({ price: '', position: 0, pnl: 0 })
  useEffect(() => {
    const look = () => { const m = market(); if (m) setNow({ price: ((m.bid + m.ask) / 2).toFixed(2), position: m.position, pnl: Math.round(m.pnl) }) }
    look()
    const t = setInterval(look, 250)
    return () => clearInterval(t)
  }, [market])
  const deal = (sell: boolean) => { market()?.trade(sell); onDeal(sell); const m = market(); if (m) setNow((q) => ({ ...q, position: m.position, pnl: Math.round(m.pnl) })) }
  /** Sell what he holds, or buy back what he owes, a lot at a time. */
  const close = () => {
    const m = market()
    if (!m) return
    const sell = m.position > 0
    for (let i = MOST / LOT; i > 0 && Math.abs(m.position) >= LOT; i--) m.trade(m.position > 0)
    onDeal(sell); setNow((q) => ({ ...q, position: m.position, pnl: Math.round(m.pnl) }))
  }
  const { position: n, pnl } = now
  return (
    <section className="st-shop st-desk" aria-label="Your desk">
      <h2>{now.price}</h2>
      <p>Buyers in green, sellers in red. Your orders meet those of simulated traders, live in this page.</p>
      <p className="deal"><button className="buy" disabled={n >= MOST} onClick={() => deal(false)}>Buy {LOT}</button><button className="sell" disabled={n <= -MOST} onClick={() => deal(true)}>Sell {LOT}</button></p>
      {Math.abs(n) >= MOST && <p className="note" role="status">Limit reached: you can {n > 0 ? 'hold' : 'owe'} {MOST.toLocaleString('en-US')} shares at most.</p>}
      {Math.abs(n) >= LOT && <p className="go"><button onClick={close}>Close position</button></p>}
      <p className="held" role="status">{n === 0 && pnl === 0 ? 'You hold nothing yet.' : <>You {n < 0 ? 'owe' : 'hold'} {Math.abs(n)} shares, <b className={pnl < 0 ? 'down' : 'up'}>{pnl < 0 ? `down $${-pnl}` : `up $${pnl}`}</b></>}</p>
      <button className="act" onClick={onRound}>Trade for 60 seconds</button>
    </section>
  )
}

/** Every big wall in the city seen: what to do next. */
export function Finish({ onWatch, onClose }: { onWatch: () => void; onClose: () => void }) {
  return (
    <section className="st-shop st-done" aria-label="All six walls" role="status">
      <h2>That is all six</h2>
      <p>You have seen every big wall in the city. There are fireworks over the harbour now.</p>
      <button className="act" onClick={onWatch}>Watch the fireworks</button>
      <p className="go"><button onClick={onClose}>Close</button></p>
    </section>
  )
}

/** On the ferry there is time for a few things about it, one after another. */
export function Passage({ n }: { n: number }) {
  const [what, say] = FERRY[n % FERRY.length]
  return <p className="st-tale" key={n}><b>{what}</b>{say}</p>
}

/** Every place on one page: to go somewhere at once, and for browsers that cannot draw the city. */
export function Directory({ onGo, onClose }: { onGo?: (id: string) => void; onClose?: () => void }) {
  const ref = useRef<HTMLDivElement>(null)
  // once, on opening; and the keyboard goes back to where it was
  useEffect(() => {
    const el = ref.current
    if (!el?.matches('[role=dialog]')) return
    const was = document.activeElement as HTMLElement | null
    // what lies under it cannot be reached while it is open
    const behind: HTMLElement[] = []
    const cover = () => { for (const x of el.parentElement?.children ?? []) if (x !== el && x instanceof HTMLElement && !x.inert) { x.inert = true; behind.push(x) } }
    cover()
    const later = new MutationObserver(cover) // nor can what turns up while it is
    if (el.parentElement) later.observe(el.parentElement, { childList: true })
    el.focus()
    return () => { later.disconnect(); for (const x of behind) x.inert = false; was?.focus?.({ preventScroll: true }) }
  }, [])
  return (
    <div className="st-dir" ref={ref} tabIndex={-1} role={onClose ? 'dialog' : undefined} aria-modal={onClose ? true : undefined} aria-label="Places" data-lenis-prevent onKeyDown={(e) => { if (e.key === 'Escape' && onClose) { e.stopPropagation(); onClose() } }}>
      <div className="inner">
        <div className="top">
          <div><p className="name"><span lang="zh-Hant-HK">香港</span> Hong Kong</p><p>{onGo ? 'Pick a place to go to.' : 'The harbour front of Hong Kong in 3D: walk it, drive a taxi through it, fly over it.'}</p></div>
          {onClose && <button onClick={onClose}>Close</button>}
        </div>
        {!onGo && <p className="sorry">This browser cannot show it. It needs WebGL 2: try a current version of Chrome, Edge, Firefox or Safari, or another device.</p>}
        <ul className="places">
          {PLACES.map((p) => {
            const inner = <><img src={`/station/cards/${p.pic}.webp`} alt="" width={360} height={224} loading="lazy" /><b>{p.name}</b><span>{p.what}</span></>
            return <li key={p.id}>{onGo ? <button onClick={() => onGo(p.id)}>{inner}</button> : <div>{inner}</div>}</li>
          })}
        </ul>
        {!onGo && <p className="by"><a href="/">Made by Aakash Shahani</a></p>}
      </div>
    </div>
  )
}
