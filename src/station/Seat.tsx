import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { choices, Sitting, YOU, type Round, type View } from './city/seat'
import type { CardTable } from './city/table'
import * as sound from './sound'
import './seat.css'

const SUIT: Record<string, [string, string]> = { s: ['♠', 'spades'], h: ['♥', 'hearts'], d: ['♦', 'diamonds'], c: ['♣', 'clubs'] }
const RANK: Record<string, string> = { T: '10', J: 'jack', Q: 'queen', K: 'king', A: 'ace' }
const Cards = ({ of, name }: { of: string[]; name: string }) => (
  <span className="hand" role="img" aria-label={`${name}: ${of.map((c) => `${RANK[c[0]] ?? c[0]} of ${SUIT[c[1]][1]}`).join(', ') || 'none yet'}`}>
    {of.map((c) => <i key={c} className={'hd'.includes(c[1]) ? 'red' : ''}>{c[0] === 'T' ? '10' : c[0]}<b>{SUIT[c[1]][0]}</b></i>)}
  </span>
)
const PLACES = [YOU, 'The Rock', 'The Maniac', 'The Fish']
const about = (r: Round, i: number) => {
  if (i < 0) return 'no chips left'
  if (r.out[i]) return 'folded'
  if (r.end && r.who === i) return 'wins'
  if (r.to === i) return i === r.names.indexOf(YOU) ? 'your turn' : 'to act'
  return r.bets[i] ? `bet ${r.bets[i]}` : !r.stacks[i] && !r.end ? 'all in' : ''
}

/** The card table's panel: the recorded hands until the visitor takes a seat, then the hand he plays himself. */
export function Seat({ table, onTap, children }: { table: CardTable | undefined; onTap: () => void; children: (take: () => void) => ReactNode }) {
  const [v, setV] = useState<View | null>(null)
  const sitting = useRef<Sitting | null>(null), box = useRef<HTMLElement>(null)
  useEffect(() => () => sitting.current?.leave(), [])
  const leave = () => { onTap(); sitting.current?.leave(); sitting.current = null; setV(null) }
  const take = () => {
    if (!table) return
    onTap(); sitting.current?.leave(); table.calm = matchMedia('(prefers-reduced-motion: reduce)').matches
    sitting.current = new Sitting(table, setV); void sitting.current.start()
  }
  // the buttons come and go with each turn: whoever plays with the keyboard is taken to the new ones, unless he has gone elsewhere
  const turn = !!v?.r?.turn, ready = !!v?.ready, on = !!v, failed = v?.phase === 'failed' || v?.phase === 'stopped'
  useLayoutEffect(() => {
    const el = box.current, at = document.activeElement
    if (!el || (at && at !== document.body && !el.contains(at))) return
    ;(el.querySelector<HTMLElement>('[data-first]') ?? el).focus({ preventScroll: true })
  }, [on, turn, ready, failed])
  // a hand is over: the chips are swept across, then the table claps or groans. `net` is what he is up or down on it
  const r0 = v?.r, at = r0 ? r0.names.indexOf(YOU) : -1, done = !!r0?.end, net = done && at >= 0 ? r0!.stacks[at] - r0!.start[at] : 0
  useEffect(() => {
    if (!done || !net) return
    sound.chips()
    const t = setTimeout(net > 0 ? sound.applause : sound.groan, 450)
    return () => clearTimeout(t)
  }, [done, net])
  if (!v) return children(take)

  if (v.phase !== 'play' || !v.r) {
    return (
      <section className="st-shop st-seat" aria-label="A seat at the card table" ref={box} tabIndex={-1}>
        <h2 role="status">{failed ? (v.phase === 'stopped' ? 'The engine stopped' : 'The engine did not load') : v.phase === 'python' ? 'Loading Python' : v.phase === 'engine' ? 'Starting PokerSim' : 'Dealing'}</h2>
        <p className="fig">{failed ? `${v.phase === 'stopped' ? 'This hand cannot go on.' : 'It needs an internet connection and a recent browser.'} The recorded hands are still here.` : 'About 6 MB the first time. PokerSim’s own engine and bots will run in this page, for play chips only. The recorded hand goes on until then.'}</p>
        {!failed && <div className="load" aria-hidden />}
        <p className="go">{failed && <button data-first onClick={take}>Try again</button>}<button onClick={leave}>Back to the recorded hands</button></p>
      </section>
    )
  }
  const { r, over } = v, mine = r.names.indexOf(YOU), options = choices(r), seen = Object.keys(r.shown).filter((n) => n !== YOU)
  return (
    <section className={`st-shop st-seat${r.end ? ' end' : ''}`} aria-label="Your hand of poker" ref={box} tabIndex={-1}>
      <h2 role="status">{over === 'lost' ? `${r.say}. You are out of chips.` : over === 'won' ? `${r.say}. You have every chip.` : r.say}</h2>
      <p className="fig pot">{r.end ? (net > 0 ? <>You take it: <b>{net}</b> up on this hand</> : net < 0 ? <>This one costs you <b>{-net}</b></> : 'End of the hand') : <><b>{r.pot + r.bets.reduce((a, b) => a + b, 0)}</b> in the pot</>}</p>
      <div className="lie">
        <div className={r.out[mine] ? 'dim' : ''}><span>You</span><Cards of={r.cards} name="Your cards" /></div>
        <div><span>Table</span>{r.board.length ? <Cards of={r.board} name="On the table" /> : <em>No cards yet</em>}</div>
        {seen.map((n) => <div key={n}><span>{n}</span><Cards of={r.shown[n]} name={n} /></div>)}
      </div>
      <ul className="who">
        {PLACES.map((n) => { const i = r.names.indexOf(n); return <li key={n} className={`${i < 0 || r.out[i] ? 'dim' : ''}${r.to === i && i >= 0 ? ' now' : ''}`}><span>{n}</span><b>{i < 0 ? 0 : r.stacks[i]}</b><em>{about(r, i)}</em></li> })}
      </ul>
      <div className="deal" role="group" aria-label="Your move">
        {options.map((c, k) => <button key={c.name} data-first={(options.length > 1 ? k === (options[0].move.action === 'fold' ? 1 : 0) : true) || undefined} onClick={() => { onTap(); sitting.current?.act(c.move) }}>{c.name}</button>)}
        {v.ready && <button data-first onClick={() => { onTap(); sitting.current?.next() }}>{over ? 'Start again with 200' : 'Next hand'}</button>}
        {!options.length && !v.ready && <p>{r.out[mine] ? 'You are out of this hand' : 'Wait for your turn'}</p>}
      </div>
      <p className="go"><button onClick={leave}>Leave the table</button></p>
    </section>
  )
}
