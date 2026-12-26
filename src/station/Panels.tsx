import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { education, experience, profile, projects, resumes, skills } from '../data/content'
import { LINES, LOT, MOST, SHOPS, STATIONS, type Station } from './data'
import type { Market } from './tickforge/market'
import type { Moment } from './city/hand'
import { COUNTER } from './stands'
import { PAIRS, RUN, VERDICT, type Verdict } from './pairs'
import { PLAIN } from '../data/plain'
import { Show } from './Show'
import * as sound from './sound'
import './fold.css'

const paint = (color: string) => ({ '--line-c': color }) as CSSProperties

const Out = ({ href, children, main }: { href: string; children: ReactNode; main?: boolean }) => (
  <a href={href} target="_blank" rel="noreferrer" className={main ? 'main' : ''}>{children}</a>
)
const Reach = () => (
  <p className="st-links">
    <a className="main" href={`mailto:${profile.email}`}>Email me</a>
    <Out href={resumes[0].file}>Resume</Out>
    <Out href={profile.linkedin}>LinkedIn</Out>
    <Out href={profile.github}>GitHub</Out>
  </p>
)

/** The big screen in the train: the project itself and nothing else. */
export function Screen({ s, live, onLive }: { s: Station; live: boolean; onLive: () => void }) {
  return (
    <div className="st-screen">
      <Show id={s.id} live={live} onLive={onLive} />
    </div>
  )
}

/** Under the screen, like a film's caption: what this is, and where to go from here. */
export function Caption({ s, next, onNext, onMap, onOff, onStop, inside }: { s: Station; inside?: { act: string; go: () => void }; next: Station; onNext: () => void; onMap: () => void; onOff: () => void; onStop?: () => void }) {
  const p = projects.find((x) => x.id === s.id)!
  const box = useRef<HTMLElement>(null)
  // on a phone the film has all the height this leaves it
  useLayoutEffect(() => {
    const el = box.current!, page = el.parentElement!
    const watch = new ResizeObserver(() => page.style.setProperty('--cap', `${el.offsetHeight}px`))
    watch.observe(el)
    return () => watch.disconnect()
  }, [])
  return (
    <section ref={box} className="st-cap" style={paint(LINES[s.line].color)} aria-labelledby="st-title">
      <div className="what">
        <h2 id="st-title" tabIndex={-1}>{p.name} <span className="stop">{s.what}</span></h2>
        <p>
          <span className="tag">{p.tagline}{' '}</span>
          {p.demo && <Out href={p.demo}>Full site</Out>}
          {p.repo && <Out href={p.repo}>Code</Out>}
        </p>
        <p className="with">Built with {p.stack.slice(0, 4).join(', ')}</p>
      </div>
      {onStop && <button className="shut" onClick={onStop}>Close the site</button>}
      <button onClick={onMap}>Map</button>
      {inside ? <button className="off in" onClick={inside.go}>{inside.act}</button> : <button className="off" onClick={onOff}>Get off here</button>}
      <button className="nx" onClick={onNext}>Next stop: {next.project}</button>
    </section>
  )
}

/** Out in the city: the sea, raised by hand. The one mark on the scale is a level highwater was checked against. */
export const HELENE = 1.75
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
      <p className="note">Hurricane Helene pushed the sea up {HELENE} m at St. Petersburg, Florida, in 2024. highwater computed 1.72 m. Here the water only fills to one level; highwater works out how it flows.</p>
      <p className="go"><button onClick={() => onTide(HELENE)}>Set to Helene</button><button onClick={onDone}>Back to the street</button></p>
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
      <p className="note">Computed live on your graphics card with highwater's equations, over the measured streets of this city. A demonstration, not a forecast: the depth of the harbour is assumed.</p>
      {gone ? <button className="act" onClick={() => { setSo(0); onHigh(high) }}>Pull it up again</button> : <button className="act" onClick={onGo}>Let it go</button>}
      <p className="go"><button onClick={onStorm}>Typhoon: Signal No. 10</button><button onClick={onDone}>Back to the street</button></p>
    </section>
  )
}

/** The card table on the waterfront: what is happening in the hand. */
export function Table({ m, n, of, seed, onSeat, onNext, onDone }: { m: Moment | null; n: number; of: number; seed: number; onSeat: () => void; onNext: () => void; onDone: () => void }) {
  return (
    <section className="st-shop" aria-label="A recorded hand of poker">
      <h2 aria-live="polite">{m?.say ?? 'A new hand'}</h2>
      <p className="fig">{m?.end ? <>End of the hand</> : <><b>{m ? m.pot + m.bets.reduce((a, b) => a + b, 0) : 0}</b> in the pot</>}</p>
      <p className="note">Hand {n + 1} of {of}, played by three PokerSim bots and recorded with seed {seed}. The record only shows the winner's cards.</p>
      <button className="act" onClick={onSeat}>Take a seat</button>
      <p className="go"><button onClick={onNext}>Next hand</button><button onClick={onDone}>Back to the street</button></p>
    </section>
  )
}
/** The truck on the square: every splat of it, drawn smaller or at its full size. */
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
      <p className="note">A simulated market, matched by tickforge's engine in your browser. Your own orders light up in white.</p>
      <p className="go"><button disabled={off} onClick={() => onTrade(false)}>Buy 100</button><button disabled={off} onClick={() => onTrade(true)}>Sell 100</button><button onClick={onDone}>Back to the street</button></p>
    </section>
  </>)
}

export function Splats({ size, count: ask, onSize, onDone }: { size: number; count: () => number; onSize: (k: number) => void; onDone: () => void }) {
  const count = useOnce(ask)
  return (
    <section className="st-shop st-flood" aria-label="The truck's splats">
      <h2>{count ? count.toLocaleString('en-US') : 'Loading'} <small>splats</small></h2>
      <input type="range" min={2} max={100} step={1} value={Math.round(size * 100)} aria-label="Size of each splat, in percent" onChange={(ev) => onSize(Number(ev.target.value) / 100)} style={{ '--at': `${((size * 100 - 2) / 98) * 100}%` } as CSSProperties} />
      <p className="fig"><b>{Math.round(size * 100)}%</b> of their trained size</p>
      <p className="note">splatforge learned this truck from 219 photos in 121 minutes on a laptop GPU. The photos are from the Tanks and Temples dataset; here the truck is cut out of its scene.</p>
      <p className="go"><button onClick={onDone}>Back to the street</button></p>
    </section>
  )
}

/** Two findings side by side: the visitor judges them first, then sees what a person and ScholarLens said. */
export function Papers({ onDone }: { onDone: () => void }) {
  const [n, setN] = useState(0), [mine, setMine] = useState<Verdict | ''>(''), p = PAIRS[n]
  const head = useRef<HTMLHeadingElement>(null), moved = useRef(false)
  useEffect(() => { if (moved.current) head.current?.focus({ preventScroll: true }) }, [n])
  return (
    // the card's edge lights green or red with the answer, as the label has it
    <section className="st-shop st-papers" aria-label="Two findings to compare" key={n} style={mine ? { borderLeftColor: mine === p.label ? '#5fe0a4' : '#ff6a4a' } : undefined}>
      <h2 ref={head} tabIndex={-1}>Do these two findings disagree?</h2>
      <blockquote>{p.a}.</blockquote>
      <blockquote>{p.b}.</blockquote>
      {!mine ? <p className="pick">{(Object.keys(VERDICT) as Verdict[]).map((v) => <button key={v} onClick={() => { sound.answer(v === p.label); setMine(v) }}>{VERDICT[v]}</button>)}</p> : (
        <div role="status">
          <p className="fig">You: {VERDICT[mine].toLowerCase()}. Labeled by hand: {VERDICT[p.label].toLowerCase()}.</p>
          <p className="fig">ScholarLens: <b>{VERDICT[p.said].toLowerCase()}</b>{p.said === p.label ? '' : ', which is wrong'}</p>
        </div>
      )}
      <p className="note">Pair {n + 1} of {PAIRS.length} from ScholarLens's test set. In this recorded run it got {RUN.right} of {RUN.of} right, on pairs also used to tune it.</p>
      <p className="go">{mine && <button autoFocus onClick={() => { moved.current = true; setMine(''); setN((n + 1) % PAIRS.length) }}>Next pair</button>}<button onClick={onDone}>Back to the street</button></p>
    </section>
  )
}

/** Beside a shop window on the neon street, or a wall in the city: what the project there is, and there something to do. */
export function Shop({ id, act, onAct, pic, onNear, onClose, fold }: { id: string; act?: string; onAct?: () => void; pic?: boolean; onNear?: () => void; onClose?: () => void; fold?: boolean }) {
  const p = projects.find((x) => x.id === id)!, m = p.metrics[0]
  const [open, setOpen] = useState(false) // only a folded card is ever shut: on a phone, over the shop fronts
  return (
    <section className={['st-shop', pic && 'st-peek', fold && !open && 'st-fold'].filter(Boolean).join(' ')} aria-label={p.name} onClick={fold && !open ? () => setOpen(true) : undefined}>
      {pic && <img src={`/station/live/${p.id}.webp`} alt="" />}
      <h2>{p.name}</h2>
      <p>{p.tagline}</p>
      <p className="fig"><b>{m.value}</b> {PLAIN[m.label] ?? m.label}</p>
      {act && <button className="act" onPointerEnter={onNear} onFocus={onNear} onClick={onAct}>{act}</button>}
      <p className="go">
        {p.demo && <Out href={p.demo}>Open it</Out>}
        {p.repo && <Out href={p.repo}>Code</Out>}
        <Out href={`/work/${p.id}`}>How it works</Out>
        {onClose && <button onClick={onClose}>Close</button>}
        {fold && <button className="more" aria-expanded={open} onClick={(ev) => { ev.stopPropagation(); setOpen(!open) }}>{open ? 'Less' : 'More'}</button>}
      </p>
    </section>
  )
}

export type Fortune = { n: number; id: string }
const DIGITS = '〇一二三四五六七八九'
const inWords = (n: number) => (n > 9 ? `${n > 19 ? DIGITS[Math.floor(n / 10)] : ''}十${n % 10 ? DIGITS[n % 10] : ''}` : DIGITS[n])
/** A stall in the market; at the temple, the stick that fell out, which answers with a number from one of the projects. */
/** The menu in the tea café: the same five sets as over the counter. With `onOrder`, pressing a set orders it. */
export function Menu({ onOrder }: { onOrder?: (set: number) => void }) {
  const [had, setHad] = useState(-1)
  // where the painted board can be read, the buttons are only the names, so that they do not hide him
  const [wide] = useState(() => matchMedia('(min-width: 820px) and (min-height: 520px)').matches)
  const head = <h2><span lang="zh-Hant">{COUNTER.zh}</span> {COUNTER.en}</h2>
  if (!onOrder) return (
    <section className="st-shop st-menu" aria-label={COUNTER.en}>
      {head}
      <dl>{skills.map((g, i) => <div key={g.group}><dt>{'ABCDE'[i]} {g.group}</dt><dd>{g.items.join(', ')}</dd></div>)}</dl>
    </section>
  )
  // on a wide screen the sheet hides the written menu, as the board says the same: with something to press it has to be seen
  return (
    <section className="st-shop st-menu" aria-label={COUNTER.en} style={{ clipPath: 'none', width: wide ? 250 : 'min(430px, calc(100vw - 32px))', height: 'auto', maxHeight: 'calc(100dvh - 190px)', overflowY: 'auto', padding: '12px 16px 14px' }}>
      {head}
      <p className="note" role="status">{had < 0 ? 'Press a set to order it.' : `You ordered set ${'ABCDE'[had]}, ${skills[had].group}${wide ? `: ${skills[had].items.join(', ')}` : ''}.`}</p>
      <ul style={{ listStyle: 'none', margin: '8px 0 0', padding: 0 }}>{skills.map((g, i) => (
        <li key={g.group}>
          <button aria-label={`Order set ${'ABCDE'[i]}, ${g.group}: ${g.items.join(', ')}`} onClick={() => { sound.tap(); setHad(i); onOrder(i) }} style={{ display: 'block', width: '100%', marginTop: 4, padding: '5px 10px 6px', border: 0, borderRadius: 4, background: had === i ? '#3a4a70' : '#26314a', color: '#fff', font: 'inherit', fontSize: 14, lineHeight: 1.3, textAlign: 'left', cursor: 'pointer' }}>
            <b style={{ color: '#ffd48a' }}>{'ABCDE'[i]} {g.group}</b>{wide ? '' : ` ${g.items.join(', ')}`}
          </button>
        </li>
      ))}</ul>
    </section>
  )
}
export function Stall({ s, stick }: { s: { zh: string; en: string; note: string }; stick: Fortune | null }) {
  const p = stick && projects.find((x) => x.id === stick.id)
  if (!p) return <section className="st-shop" aria-label={s.en}><h2><span lang="zh-Hant">{s.zh}</span> {s.en}</h2><p>{s.note}</p></section>
  const m = p.metrics[0]
  return (
    <section className="st-shop" aria-live="polite" key={stick.n}>
      <h2><span lang="zh-Hant">第{inWords(stick.n)}籤</span> Stick {stick.n}</h2>
      <p className="fig"><b>{m.value}</b> {PLAIN[m.label] ?? m.label}</p>
      <p>{p.name}. {p.tagline}</p>
      <p className="go">{p.demo && <Out href={p.demo}>Open it</Out>}<Out href={`/work/${p.id}`}>How it works</Out></p>
    </section>
  )
}

/** On the ferry there is time for where he has worked, one place at a time. */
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
  const { position: n, pnl } = now, p = projects.find((x) => x.id === 'tickforge')!
  return (
    <section className="st-shop st-desk" aria-label="Your desk">
      <h2>{now.price}</h2>
      <p>Buyers in green, sellers in red. The exchange I wrote in C++ matches your orders against trading bots, live in this page.</p>
      <p className="deal"><button className="buy" disabled={n >= MOST} onClick={() => deal(false)}>Buy {LOT}</button><button className="sell" disabled={n <= -MOST} onClick={() => deal(true)}>Sell {LOT}</button></p>
      {Math.abs(n) >= MOST && <p className="note" role="status">Limit reached: you can {n > 0 ? 'hold' : 'owe'} {MOST.toLocaleString('en-US')} shares at most.</p>}
      {Math.abs(n) >= LOT && <p className="go"><button onClick={close}>Close position</button></p>}
      <p className="held" role="status">{n === 0 && pnl === 0 ? 'You hold nothing yet.' : <>You {n < 0 ? 'owe' : 'hold'} {Math.abs(n)} shares, <b className={pnl < 0 ? 'down' : 'up'}>{pnl < 0 ? `down $${-pnl}` : `up $${pnl}`}</b></>}</p>
      <button className="act" onClick={onRound}>Trade for 60 seconds</button>
      <p className="go">{p.demo && <Out href={p.demo}>Open tickforge</Out>}{p.repo && <Out href={p.repo}>Code</Out>}</p>
    </section>
  )
}

/** At the top of the steps. */
export function Hello() {
  return (
    <section className="st-shop st-hello" aria-label="Get in touch">
      <h2>You made it to the top</h2>
      <p>{profile.availability}</p>
      <p className="go"><a href={`mailto:${profile.email}`}>Email</a><Out href={resumes[0].file}>Resume</Out><Out href={profile.linkedin}>LinkedIn</Out><Out href={profile.github}>GitHub</Out></p>
    </section>
  )
}

/** Every wall in the city seen: what to do next. */
export function Finish({ onWatch, onClose }: { onWatch: () => void; onClose: () => void }) {
  return (
    <section className="st-shop st-done" aria-label="Get in touch" role="status">
      <h2>That is all six</h2>
      <p>{profile.availability}</p>
      <p className="go"><a href={`mailto:${profile.email}`}>Email</a><Out href={resumes[0].file}>Resume</Out><Out href={profile.linkedin}>LinkedIn</Out><Out href={profile.github}>GitHub</Out></p>
      <button className="act" onClick={onWatch}>Watch the fireworks</button>
      <p className="go"><button onClick={onClose}>Close</button></p>
    </section>
  )
}

export function Passage({ n }: { n: number }) {
  const [what, where, when] = n < experience.length ? [experience[n].role, experience[n].org, experience[n].period] : [education.degree, education.school, education.period]
  return <p className="st-tale" key={n}><b>{what}</b>{where}<span>{when}</span></p>
}

/** A picture of the project running. The link beside it says the same, so this one is only for the mouse. */
const Glimpse = ({ id, href }: { id: string; href: string }) => (
  <a className="glimpse" href={href} tabIndex={-1} aria-hidden="true" {...(href.startsWith('http') ? { target: '_blank', rel: 'noreferrer' } : {})}><img src={`/station/live/small/${id}.webp`} alt="" width={560} height={315} loading="lazy" /></a>
)

/** Everything on one page, for people in a hurry and for browsers without 3D. */
export function Directory({ onRide, onClose }: { onRide?: (id: string) => void; onClose?: () => void }) {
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
    <div className="st-dir" ref={ref} tabIndex={-1} role={onClose ? 'dialog' : undefined} aria-modal={onClose ? true : undefined} aria-label="All projects" data-lenis-prevent onKeyDown={(e) => { if (e.key === 'Escape' && onClose) { e.stopPropagation(); onClose() } }}>
      <div className="inner">
        <div className="top">
          <div>
            <p className="name">{profile.name}</p>
            <p>{profile.tagline}</p>
          </div>
          {onClose && <button onClick={onClose}>Back to the station</button>}
        </div>
        <Reach />
        <h2 className="built">Projects</h2>
        {Object.values(LINES).map((l) => (
          <section key={l.id} style={paint(l.color)} className="line" aria-label={l.en}>
            <ul>
              {STATIONS.filter((s) => s.line === l.id).map((s) => {
                const p = projects.find((x) => x.id === s.id)!
                return (
                  <li key={s.id}>
                    <h3>{p.name} <span>{s.what}</span></h3>
                    <p>{p.tagline}</p>
                    <p className="fig"><b>{p.metrics[0].value}</b> {PLAIN[p.metrics[0].label] ?? p.metrics[0].label}</p>
                    <p className="st-links">
                      {onRide && <button onClick={() => onRide(s.id)}>See it in the station</button>}
                      {p.demo && <Out href={p.demo}>Open it</Out>}
                      {p.repo && <Out href={p.repo}>Code</Out>}
                      <a href={`/work/${s.id}`}>How it works</a>
                    </p>
                    <Glimpse id={p.id} href={p.demo ?? `/work/${p.id}`} />
                  </li>
                )
              })}
            </ul>
          </section>
        ))}
        <h2>More projects</h2>
        <ul className="more">
          {projects.filter((p) => !STATIONS.some((s) => s.id === p.id)).map((p) => (
            <li key={p.id}>
              <h3>{p.name}</h3>
              <p>{p.tagline}</p>
              {SHOPS.includes(p.id) && <p className="fig"><b>{p.metrics[0].value}</b> {PLAIN[p.metrics[0].label] ?? p.metrics[0].label}</p>}
              <p className="st-links">
                {onRide && SHOPS.includes(p.id) && <button onClick={() => onRide(p.id)}>See it on the street</button>}
                {p.demo && <Out href={p.demo}>Open it</Out>}
                {p.repo && <Out href={p.repo}>Code</Out>}
                <a href={`/work/${p.id}`}>How it works</a>
              </p>
              {SHOPS.includes(p.id) && <Glimpse id={p.id} href={p.demo ?? `/work/${p.id}`} />}
            </li>
          ))}
        </ul>
        <section id="experience" className="cv" aria-labelledby="st-cv">
          <h2 id="st-cv">Experience and education</h2>
          {experience.map((x) => <p key={x.role}><b>{x.role}</b> {x.org} <span>{x.period}</span></p>)}
          <p><b>{education.degree}</b> {education.school} <span>{education.period}</span></p>
        </section>
        <section className="skills" aria-labelledby="st-skills">
          <h2 id="st-skills">Skills</h2>
          <dl>{skills.map((g) => <div key={g.group}><dt>{g.group}</dt><dd>{g.items.join(', ')}</dd></div>)}</dl>
        </section>
      </div>
    </div>
  )
}
