import { useEffect, useRef, useState } from 'react'
import { card } from './guide'
import { match } from './match'
import * as sound from './sound'
import { moon, tide, turns } from './tide'
import './shops.css'

/** The four shops on the neon street that can be used: change money, open a safe, read the paper, drink a bowl of tea. */
type Back = { onBack: () => void }

/** What a hundred of each costs in Hong Kong dollars at this counter: invented, near what they have been in recent years, and moving a little every minute. */
const MONEY: [string, string, string, number][] = [['日圓', 'Japanese yen', '¥', 5.1], ['美元', 'US dollars', '$', 778], ['英鎊', 'British pounds', '£', 1012], ['歐元', 'Euros', '€', 868], ['人民幣', 'Renminbi', '¥', 109], ['新台幣', 'Taiwan dollars', '$', 24.4]]
const rate = (i: number, minute: number) => MONEY[i][3] * (1 + 0.004 * Math.sin(minute * 1.7 + i * 2.3) + 0.003 * Math.sin(minute * 0.61 + i))
function Change({ onBack }: Back) {
  const [much, setMuch] = useState(500), [i, setI] = useState(0), [now, setNow] = useState(() => Math.floor(Date.now() / 6e4)), [got, setGot] = useState('')
  useEffect(() => { const t = setInterval(() => setNow(Math.floor(Date.now() / 6e4)), 1000); return () => clearInterval(t) }, [])
  const [zh, name, mark] = MONEY[i], r = rate(i, now), out = (much / r) * 100 * 0.995, say = `${mark}${out.toLocaleString('en-US', { maximumFractionDigits: out > 1000 ? 0 : 2 })}`
  return (
    <>
      <p className="big"><b>HK${much.toLocaleString('en-US')}</b> buys <b>{say}</b></p>
      <p className="row" role="group" aria-label="How much to change">{[100, 500, 1000, 5000].map((n) => <button key={n} aria-pressed={n === much} onClick={() => { sound.tap(); setMuch(n); setGot('') }}>${n.toLocaleString('en-US')}</button>)}</p>
      <p className="row" role="group" aria-label="Which money">{MONEY.map(([z, n], k) => <button key={n} aria-pressed={k === i} aria-label={n} onClick={() => { sound.tap(); setI(k); setGot('') }}><span lang="zh-Hant-HK">{z}</span></button>)}</p>
      <p className="note" role="status">{got || <>{name}, <span lang="zh-Hant-HK">{zh}</span>: 100 for HK${r.toFixed(2)} this minute, and half a percent for the shop. The rates are made up.</>}</p>
      <p className="go"><button onClick={() => { sound.coins(); setGot(`She counts out ${say}, twice, and pushes it under the glass.`) }}>Change it</button><button onClick={onBack}>Step back</button></p>
    </>
  )
}

const FOUND = ['A jade bangle in red paper.', 'A mahjong set with one tile missing.', 'Forty years of racing tickets. None of them won.', 'A tin of butter cookies, with needles and thread in it.', 'Red packets, still sealed, from 1997.', 'The spare key to this safe.']
const HOLD = 0.65 // seconds he has to rest on a number
/** A safe with three numbers. The needle climbs and the clicks grow louder as the dial comes near the right one; rest there and it drops. */
function Safe({ onBack }: Back) {
  const fresh = () => Array.from({ length: 3 }, () => Math.floor(Math.random() * 40)), [code, setCode] = useState(fresh), [open, setOpen] = useState(0), [at, setAt] = useState(0), [prize, setPrize] = useState('')
  const dial = useRef<SVGSVGElement>(null), grip = useRef<{ a: number; at: number } | null>(null), rest = useRef(0), place = useRef(0)
  const off = open < 3 ? Math.min((((at - code[open]) % 40) + 40) % 40, (((code[open] - at) % 40) + 40) % 40) : 0, warm = open < 3 ? Math.max(0, 1 - off / 9) : 1
  const turn = (to: number) => { const was = Math.round(place.current); place.current = to; const now = Math.round(to); if (now !== was) { const d = Math.min((((now - code[open]) % 40) + 40) % 40, (((code[open] - now) % 40) + 40) % 40); sound.tick(0.12 + Math.max(0, 1 - d / 9) * 0.88); setAt(now) } }
  const by = useRef(turn); useEffect(() => { by.current = turn })
  useEffect(() => { // rested long enough on the right one
    if (open > 2 || off) return
    rest.current = window.setTimeout(() => { sound.thunk(); setOpen(open + 1); if (open === 2) { sound.placed(true); setTimeout(() => sound.chime(), 260); setPrize(FOUND[Math.floor(Math.random() * FOUND.length)]) } }, HOLD * 1000)
    return () => clearTimeout(rest.current)
  }, [at, off, open])
  useEffect(() => {
    const key = (ev: KeyboardEvent) => { const d = { ArrowLeft: -1, ArrowRight: 1, ArrowDown: -1, ArrowUp: 1 }[ev.key]; if (!d) return; ev.preventDefault(); ev.stopPropagation(); by.current(Math.round(place.current) + d) }
    addEventListener('keydown', key, true); return () => removeEventListener('keydown', key, true)
  }, [])
  const angle = (ev: React.PointerEvent) => { const b = dial.current!.getBoundingClientRect(); return (Math.atan2(ev.clientY - b.top - b.height / 2, ev.clientX - b.left - b.width / 2) * 20) / Math.PI }
  return (
    <>
      <p>{open < 3 ? 'Turn the dial. The needle climbs as you get close. Rest on the number until it drops.' : <b>It is open. {prize}</b>}</p>
      <div className={open > 2 ? 'safe open' : 'safe'}>
        <svg ref={dial} viewBox="-60 -60 120 120" role="slider" aria-label="Dial" aria-valuemin={0} aria-valuemax={39} aria-valuenow={((at % 40) + 40) % 40} tabIndex={0}
          onPointerDown={(ev) => { ev.preventDefault(); ev.currentTarget.setPointerCapture(ev.pointerId); grip.current = { a: angle(ev), at: place.current } }}
          onPointerMove={(ev) => { const g = grip.current; if (!g) return; let d = angle(ev) - g.a; d -= Math.round(d / 40) * 40; turn(g.at + d); grip.current = { a: g.a + d, at: g.at + d } }}
          onPointerUp={() => { grip.current = null }} onPointerCancel={() => { grip.current = null }}>
          <circle r="58" fill="#1b2023" /><path d="M0-58l-5-2h10z" fill="#ffc15a" />
          <g transform={`rotate(${at * 9})`}>
            <circle r="51" fill="#0f1214" stroke="#5b6468" />
            {Array.from({ length: 40 }, (_, k) => <path key={k} d={`M0-50v${k % 5 ? 4 : 8}`} stroke="#dfe5e6" strokeWidth={k % 5 ? 0.8 : 1.6} transform={`rotate(${-k * 9})`} />)}
            {Array.from({ length: 8 }, (_, k) => <text key={k} y="-34" textAnchor="middle" fontSize="9" fill="#dfe5e6" transform={`rotate(${-k * 45})`}>{k * 5}</text>)}
            <circle r="24" fill="#aab2b5" stroke="#6b7478" strokeWidth="2" />{Array.from({ length: 18 }, (_, k) => <path key={k} d="M0-24v5" stroke="#6b7478" strokeWidth="1.6" transform={`rotate(${k * 20})`} />)}
          </g>
        </svg>
        <div><i className="needle" aria-hidden><i style={{ width: `${Math.round(warm * 100)}%` }} /></i><p role="status">{open < 3 ? `${open} of 3 numbers` : 'All three'}</p><p className="lamps" aria-hidden>{[0, 1, 2].map((k) => <i key={k} className={k < open ? 'on' : ''} />)}</p></div>
      </div>
      <p className="go">{open > 2 && <button onClick={() => { sound.tap(); setCode(fresh()); setOpen(0) }}>Try another safe</button>}<button onClick={onBack}>Step back</button></p>
    </>
  )
}

const hk = (at: number, o: Intl.DateTimeFormatOptions) => new Date(at).toLocaleString('en-GB', { timeZone: 'Asia/Hong_Kong', ...o })
const PHASE = ['New moon', 'Waxing crescent', 'First quarter', 'Waxing gibbous', 'Full moon', 'Waning gibbous', 'Last quarter', 'Waning crescent']
/** Today's front page. The date, the tide and the moon are the real ones; the chess is the game on the promenade. */
function Paper({ onBack }: Back) {
  const [now] = useState(Date.now), t = turns(now), g = match.game, n = g.moves.length
  const lead = g.over ? (g.over === 'draw' ? 'Rivals part with a draw' : `${g.over === 'red' ? 'Red' : 'Black'} wins on the promenade`) : n < 2 ? 'New game begins by the water' : g.check ? 'General in trouble by the water' : `${n} moves in, nobody gives way`
  return (
    <>
      <div className="front-page">
        <p className="head"><b lang="zh-Hant-HK">早晨日報</b><span>{hk(now, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</span></p>
        <h3>{lead}</h3>
        <p>Two old rivals meet over Chinese chess again. {g.moves.at(-1) ? <>The last move was <span lang="zh-Hant-HK">{g.moves.at(-1)!.text}</span>.</> : 'No piece has moved yet.'} Spectators have plenty of advice.</p>
        <ul><li><b>{t.high ? 'High' : 'Low'} tide</b>{hk(t.at, { hour: '2-digit', minute: '2-digit' })}, {t.level.toFixed(1)} m. It is {tide(now).toFixed(1)} m now.</li><li><b>Moon</b>{PHASE[Math.round(moon(now) * 8) % 8]}</li><li><b>Wanted</b>Dishwasher for a tea café. Must be able to shout.</li></ul>
      </div>
      <p className="go"><button onClick={onBack}>Fold it up</button></p>
    </>
  )
}

const TEAS: [string, string, string, string][] = [
  ['廿四味', 'Twenty-four herbs', 'Very bitter', 'You get it down in one go. Your face does the rest. She laughs and gives you a preserved plum.'],
  ['五花茶', 'Five flowers tea', 'Sweet', 'Light, sweet, a little like honey. This is the one for beginners.'],
  ['夏枯草', 'Selfheal tea', 'Mild', 'Dark and mild, sweetened with rock sugar. Good after fried food, people say.'],
]
/** Pick a bowl and drink it at the counter. */
function Tea({ onBack, onDrink }: Back & { onDrink: () => void }) {
  const [had, setHad] = useState(-1)
  return (
    <>
      <ul className="teas">{TEAS.map(([zh, en, how], i) => <li key={en}><button aria-pressed={had === i} onClick={() => { sound.plate(); setTimeout(() => sound.munch(0.8), 500); setHad(i); onDrink() }}><b lang="zh-Hant-HK">{zh}</b><span>{en}<small>{how}</small></span></button></li>)}</ul>
      <p className="note" role="status">{had < 0 ? 'Which bowl?' : TEAS[had][3]}</p>
      <p className="go"><button onClick={onBack}>Step back</button></p>
    </>
  )
}

const DO: Record<string, string> = { changer: 'Change some money', locksmith: 'Crack a safe', newsstand: 'Read today\u2019s paper', herbal: 'Drink a bowl' }
/** A shop's card on the street, and what one can do there once it is opened. */
export function ShopCard({ id, onDrink }: { id: string; onDrink: () => void }) {
  const p = card(id), [busy, setBusy] = useState(false), [open, setOpen] = useState(false), first = useRef<HTMLButtonElement>(null), was = useRef(false)
  useEffect(() => { if (was.current && !busy) first.current?.focus({ preventScroll: true }); was.current = busy }, [busy])
  const back = () => { sound.tap(); setBusy(false) }
  return (
    <section className={`st-shop st-keeper${busy ? ' busy' : open ? '' : ' st-fold'}`} aria-label={p.name} onClick={busy || open ? undefined : () => setOpen(true)}>
      <h2><span lang="zh-Hant-HK">{p.zh}</span> {p.name}</h2>
      {!busy && <p>{p.text}</p>}
      {!busy && <button ref={first} className="act" onClick={(ev) => { ev.stopPropagation(); sound.tap(); setBusy(true) }}>{DO[id]}</button>}
      {busy && (id === 'changer' ? <Change onBack={back} /> : id === 'locksmith' ? <Safe onBack={back} /> : id === 'newsstand' ? <Paper onBack={back} /> : <Tea onBack={back} onDrink={onDrink} />)}
    </section>
  )
}
